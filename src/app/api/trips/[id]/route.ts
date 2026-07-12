import { NextRequest, NextResponse } from "next/server";
import db from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

interface RouteParams {
  params: Promise<{
    id: string;
  }>;
}

// GET: Fetch individual trip details with status history and asset links
export async function GET(req: NextRequest, { params }: RouteParams) {
  try {
    const sessionUser = await getCurrentUser();
    if (!sessionUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;

    const trip = await db.trip.findUnique({
      where: { id },
      include: {
        driver: true,
        vehicle: true,
        statusHistory: {
          include: { changedBy: true },
          orderBy: { changedAt: "desc" },
        },
      },
    });

    if (!trip) {
      return NextResponse.json({ error: "Trip not found." }, { status: 404 });
    }

    return NextResponse.json({ trip });
  } catch (error) {
    console.error("GET Trip ID API Error:", error);
    return NextResponse.json({ error: "Failed to load trip dispatch profile." }, { status: 500 });
  }
}

// PUT: Execute lifecycle transitions (Draft -> Dispatched -> Completed / Cancelled)
export async function PUT(req: NextRequest, { params }: RouteParams) {
  const ipAddress = req.headers.get("x-forwarded-for") || "unknown";
  const userAgent = req.headers.get("user-agent") || "unknown";

  try {
    const sessionUser = await getCurrentUser();
    if (!sessionUser || (sessionUser.role !== "Fleet Manager" && sessionUser.role !== "Dispatcher")) {
      return NextResponse.json({ error: "Access denied. Dispatchers or Fleet Managers only." }, { status: 403 });
    }

    const { id } = await params;
    const body = await req.json();
    const { status: targetStatus, actualDistanceKm, finalOdometer, fuelConsumed, revenue, notes } = body;

    // Fetch current trip state
    const currentTrip = await db.trip.findUnique({
      where: { id },
      include: { driver: true, vehicle: true },
    });

    if (!currentTrip) {
      return NextResponse.json({ error: "Trip not found." }, { status: 404 });
    }

    const { driverId, vehicleId, status: oldStatus } = currentTrip;

    // Validate lifecycle progression
    if (oldStatus === targetStatus) {
      return NextResponse.json({ error: `Trip is already in ${targetStatus} state.` }, { status: 400 });
    }

    const updateData: any = {};
    const auditLogs: any[] = [];
    const statusHistoryNotes = notes || `Status changed from ${oldStatus} to ${targetStatus}.`;

    // 1. TRANSITION: DRAFT -> DISPATCHED
    if (oldStatus === "Draft" && targetStatus === "Dispatched") {
      updateData.status = "Dispatched";
      updateData.actualStart = new Date();

      // Automatically set driver & vehicle status to On Trip
      await db.$transaction([
        db.vehicle.update({ where: { id: vehicleId }, data: { status: "On_Trip" } }),
        db.driver.update({ where: { id: driverId }, data: { status: "On_Trip" } }),
      ]);

      // Record dispatch audit logs
      auditLogs.push({
        userId: sessionUser.id,
        action: "TRIP_DISPATCHED",
        entityName: "trips",
        entityId: id,
        oldValues: { status: "Draft" },
        newValues: { status: "Dispatched", driver: currentTrip.driver.name, vehicle: currentTrip.vehicle.registrationNumber },
        ipAddress,
        userAgent,
      });
    }

    // 2. TRANSITION: DISPATCHED -> COMPLETED
    else if (oldStatus === "Dispatched" && targetStatus === "Completed") {
      if (!actualDistanceKm || !finalOdometer || !fuelConsumed) {
        return NextResponse.json({ error: "Completing metrics (Actual Distance, Final Odometer, Fuel Consumed) are required." }, { status: 400 });
      }

      const parsedOdometer = parseInt(finalOdometer);
      const vehicleOdometer = currentTrip.vehicle.odometer;

      if (parsedOdometer <= vehicleOdometer) {
        return NextResponse.json({ error: `Final odometer (${parsedOdometer.toLocaleString()} km) must exceed starting odometer (${vehicleOdometer.toLocaleString()} km).` }, { status: 400 });
      }

      updateData.status = "Completed";
      updateData.actualDistanceKm = parseFloat(actualDistanceKm);
      updateData.actualEnd = new Date();
      updateData.fuelConsumed = parseFloat(fuelConsumed);
      if (revenue) updateData.revenue = parseFloat(revenue);

      // Perform Completed transactional updates:
      // - Restore vehicle status to Available, update vehicle Odometer reading
      // - Restore driver status to Available
      // - Insert FuelLog record matching the fuelConsumed
      const mockFuelCost = parseFloat(fuelConsumed) * 1.35; // Simulate $1.35/L cost
      
      await db.$transaction([
        db.vehicle.update({
          where: { id: vehicleId },
          data: { status: "Available", odometer: parsedOdometer },
        }),
        db.driver.update({
          where: { id: driverId },
          data: { status: "Available" },
        }),
        db.fuelLog.create({
          data: {
            vehicleId,
            driverId,
            refuelDate: new Date(),
            fuelQtyLiters: parseFloat(fuelConsumed),
            cost: mockFuelCost,
            odometerReading: parsedOdometer,
            fuelStation: "Hub Depot pump",
          },
        }),
      ]);

      // Record Completed audits
      auditLogs.push(
        {
          userId: sessionUser.id,
          action: "TRIP_COMPLETED",
          entityName: "trips",
          entityId: id,
          oldValues: { status: "Dispatched" },
          newValues: { status: "Completed", distance: actualDistanceKm, revenue: revenue || currentTrip.revenue },
          ipAddress,
          userAgent,
        },
        {
          userId: sessionUser.id,
          action: "UPDATE_VEHICLE", // log odometer update
          entityName: "vehicles",
          entityId: vehicleId,
          oldValues: { odometer: vehicleOdometer },
          newValues: { odometer: parsedOdometer, trigger: `Trip ${currentTrip.tripNumber} completion` },
          ipAddress,
          userAgent,
        },
        {
          userId: sessionUser.id,
          action: "FUEL_LOG_ADDED", // log fuel commit
          entityName: "vehicles",
          entityId: vehicleId,
          newValues: { liters: fuelConsumed, amount: mockFuelCost },
          ipAddress,
          userAgent,
        }
      );
    }

    // 3. TRANSITION: DISPATCHED -> CANCELLED
    else if (oldStatus === "Dispatched" && targetStatus === "Cancelled") {
      updateData.status = "Cancelled";
      updateData.actualEnd = new Date();

      // Restore driver & vehicle status back to Available
      await db.$transaction([
        db.vehicle.update({ where: { id: vehicleId }, data: { status: "Available" } }),
        db.driver.update({ where: { id: driverId }, data: { status: "Available" } }),
      ]);

      auditLogs.push({
        userId: sessionUser.id,
        action: "TRIP_COMPLETED", // General transition completion log
        entityName: "trips",
        entityId: id,
        oldValues: { status: "Dispatched" },
        newValues: { status: "Cancelled" },
        ipAddress,
        userAgent,
      });
    }

    // Fallback error for invalid progressions
    else {
      return NextResponse.json({ error: `Invalid transition request from ${oldStatus} to ${targetStatus}.` }, { status: 400 });
    }

    // Save Trip Updates
    const updatedTrip = await db.trip.update({
      where: { id },
      data: updateData,
    });

    // Write audit logs
    for (const log of auditLogs) {
      await db.auditLog.create({ data: log });
    }

    // Create status change history
    await db.tripStatusHistory.create({
      data: {
        tripId: id,
        status: targetStatus,
        changedById: sessionUser.id,
        notes: statusHistoryNotes,
      },
    });

    return NextResponse.json({ success: true, trip: updatedTrip });
  } catch (error: any) {
    console.error("PUT Trip ID API Error:", error);
    return NextResponse.json({ error: error.message || "Failed to update trip lifecycle status." }, { status: 500 });
  }
}

// DELETE: Safely remove dispatches in Draft state only
export async function DELETE(req: NextRequest, { params }: RouteParams) {
  try {
    const sessionUser = await getCurrentUser();
    if (!sessionUser || (sessionUser.role !== "Fleet Manager" && sessionUser.role !== "Dispatcher")) {
      return NextResponse.json({ error: "Access denied. Dispatchers or Fleet Managers only." }, { status: 403 });
    }

    const { id } = await params;

    const targetTrip = await db.trip.findUnique({ where: { id } });
    if (!targetTrip) {
      return NextResponse.json({ error: "Trip not found." }, { status: 404 });
    }

    // Odoo safety rule: Dispatched, Completed, or Cancelled trips are archived and cannot be deleted
    if (targetTrip.status !== "Draft") {
      return NextResponse.json({ error: `Only Draft dispatches can be permanently deleted. Active dispatches must be Cancelled.` }, { status: 400 });
    }

    await db.trip.delete({ where: { id } });

    return NextResponse.json({ success: true, message: "Draft dispatch deleted successfully." });
  } catch (error: any) {
    console.error("DELETE Trip Error:", error);
    return NextResponse.json({ error: error.message || "Failed to remove dispatch record." }, { status: 500 });
  }
}
