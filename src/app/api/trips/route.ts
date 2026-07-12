import { NextRequest, NextResponse } from "next/server";
import db from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

// GET: Paginated, searchable, sorted trip records OR CSV export
export async function GET(req: NextRequest) {
  try {
    const sessionUser = await getCurrentUser();
    if (!sessionUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const search = searchParams.get("search") || "";
    const status = searchParams.get("status") || "";
    const vehicleId = searchParams.get("vehicleId") || "";
    const driverId = searchParams.get("driverId") || "";
    const dateRange = searchParams.get("dateRange") || "";
    const sort = searchParams.get("sort") || "createdAt";
    const order = searchParams.get("order") || "desc";
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "10");
    const isCsvExport = searchParams.get("export") === "csv";

    // Build filter block
    const where: any = {};
    if (search) {
      where.OR = [
        { tripNumber: { contains: search, mode: "insensitive" } },
        { cargoType: { contains: search, mode: "insensitive" } },
        { originAddress: { contains: search, mode: "insensitive" } },
        { destinationAddress: { contains: search, mode: "insensitive" } },
      ];
    }
    if (status) {
      where.status = status;
    }
    if (vehicleId) {
      where.vehicleId = vehicleId;
    }
    if (driverId) {
      where.driverId = driverId;
    }
    if (dateRange) {
      if (dateRange === "today") {
        const start = new Date();
        start.setHours(0,0,0,0);
        where.scheduledStart = { gte: start };
      } else if (dateRange === "7days") {
        where.scheduledStart = { gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) };
      } else if (dateRange === "30days") {
        where.scheduledStart = { gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) };
      }
    }

    // CSV Export Flow
    if (isCsvExport) {
      const trips = await db.trip.findMany({
        where,
        include: { driver: true, vehicle: true },
        orderBy: { [sort]: order },
      });

      let csvContent = "Trip Number,Origin,Destination,Assigned Vehicle,Assigned Driver,Cargo Type,Cargo Weight (kg),Planned Distance (km),Revenue ($),Status\n";
      trips.forEach((t) => {
        csvContent += `"${t.tripNumber}","${t.originAddress}","${t.destinationAddress}","${t.vehicle?.name} (${t.vehicle?.registrationNumber})","${t.driver?.name}","${t.cargoType}",${t.cargoWeight},${t.estimatedDistanceKm},${t.revenue},"${t.status}"\n`;
      });

      return new Response(csvContent, {
        headers: {
          "Content-Type": "text/csv",
          "Content-Disposition": `attachment; filename="trips_export_${Date.now()}.csv"`,
        },
      });
    }

    // Normal Paginated JSON Flow
    const skip = (page - 1) * limit;

    const [trips, totalCount] = await Promise.all([
      db.trip.findMany({
        where,
        include: { driver: true, vehicle: true },
        orderBy: { [sort]: order },
        skip,
        take: limit,
      }),
      db.trip.count({ where }),
    ]);

    return NextResponse.json({
      trips,
      totalCount,
      page,
      limit,
      totalPages: Math.ceil(totalCount / limit),
    });
  } catch (error) {
    console.error("GET Trips API Error:", error);
    return NextResponse.json({ error: "Failed to retrieve trips directory" }, { status: 500 });
  }
}

// POST: Register a new Trip (checks Odoo business rules)
export async function POST(req: NextRequest) {
  const ipAddress = req.headers.get("x-forwarded-for") || "unknown";
  const userAgent = req.headers.get("user-agent") || "unknown";

  try {
    const sessionUser = await getCurrentUser();
    if (!sessionUser || (sessionUser.role !== "Fleet Manager" && sessionUser.role !== "Dispatcher")) {
      return NextResponse.json({ error: "Access denied. Dispatchers or Fleet Managers only." }, { status: 403 });
    }

    const body = await req.json();
    const { driverId, vehicleId, originAddress, destinationAddress, scheduledStart, scheduledEnd, estimatedDistanceKm, cargoType, cargoWeight, revenue, notes } = body;

    if (!driverId || !vehicleId || !originAddress || !destinationAddress || !scheduledStart || !scheduledEnd || !estimatedDistanceKm || !cargoWeight) {
      return NextResponse.json({ error: "Mandatory trip fields are missing." }, { status: 400 });
    }

    // 1. Fetch relations to enforce business eligibility rules
    const [driver, vehicle] = await Promise.all([
      db.driver.findUnique({ where: { id: driverId } }),
      db.vehicle.findUnique({ where: { id: vehicleId } }),
    ]);

    if (!driver) {
      return NextResponse.json({ error: "Selected driver does not exist in registry." }, { status: 400 });
    }
    if (!vehicle) {
      return NextResponse.json({ error: "Selected vehicle does not exist in registry." }, { status: 400 });
    }

    // Rule: Vehicle cannot be Retired, In Shop, or On Trip
    if (vehicle.status === "Retired") {
      return NextResponse.json({ error: `Selected vehicle is Retired and cannot be dispatched.` }, { status: 400 });
    }
    if (vehicle.status === "In_Shop") {
      return NextResponse.json({ error: `Selected vehicle is In Shop for maintenance repairs.` }, { status: 400 });
    }
    if (vehicle.status === "On_Trip") {
      return NextResponse.json({ error: `Selected vehicle is already active On Trip.` }, { status: 400 });
    }

    // Rule: Driver cannot be Suspended or On Trip
    if (driver.status === "Suspended") {
      return NextResponse.json({ error: `Selected driver is Suspended and cannot be assigned.` }, { status: 400 });
    }
    if (driver.status === "On_Trip") {
      return NextResponse.json({ error: `Selected driver is already On Trip.` }, { status: 400 });
    }

    // Rule: Driver CDL license must not be expired
    const licenseExpiry = new Date(driver.licenseExpiryDate).getTime();
    if (licenseExpiry < Date.now()) {
      return NextResponse.json({ error: `Selected driver's CDL license has expired. Dispatch prohibited.` }, { status: 400 });
    }

    // Rule: Cargo weight must not exceed vehicle capacity
    const weightVal = parseFloat(cargoWeight);
    const capacityVal = Number(vehicle.maxLoadCapacity);
    if (weightVal > capacityVal) {
      return NextResponse.json({ error: `Cargo weight (${weightVal.toLocaleString()} kg) exceeds vehicle max load capacity (${capacityVal.toLocaleString()} kg).` }, { status: 400 });
    }

    // 2. Auto-Generate Unique Trip Number
    const year = new Date().getFullYear();
    const count = await db.trip.count();
    const tripNumber = `TRIP-${year}-${1001 + count}`;

    // 3. Create trip in Draft state
    const newTrip = await db.trip.create({
      data: {
        tripNumber,
        driverId,
        vehicleId,
        status: "Draft",
        originAddress,
        destinationAddress,
        scheduledStart: new Date(scheduledStart),
        scheduledEnd: new Date(scheduledEnd),
        estimatedDistanceKm: parseFloat(estimatedDistanceKm),
        cargoType,
        cargoWeight: parseFloat(cargoWeight),
        revenue: revenue ? parseFloat(revenue) : 0.00,
        notes: notes || null,
      },
      include: { driver: true, vehicle: true },
    });

    // Write audit log
    await db.auditLog.create({
      data: {
        userId: sessionUser.id,
        action: "TRIP_CREATED",
        entityName: "trips",
        entityId: newTrip.id,
        ipAddress,
        userAgent,
        newValues: { tripNumber: newTrip.tripNumber, origin: newTrip.originAddress, destination: newTrip.destinationAddress },
      },
    });

    // Write trip status history
    await db.tripStatusHistory.create({
      data: {
        tripId: newTrip.id,
        status: "Draft",
        changedById: sessionUser.id,
        notes: "Trip registered as Draft."
      }
    });

    return NextResponse.json({ success: true, trip: newTrip });
  } catch (error: any) {
    console.error("POST Create Trip Error:", error);
    return NextResponse.json({ error: error.message || "Failed to create trip dispatch." }, { status: 500 });
  }
}
