import { NextRequest, NextResponse } from "next/server";
import db from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

interface RouteParams {
  params: Promise<{
    id: string;
  }>;
}

// GET: Retrieve detailed driver info including violations and trips
export async function GET(req: NextRequest, { params }: RouteParams) {
  try {
    const sessionUser = await getCurrentUser();
    if (!sessionUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;

    const driver = await db.driver.findUnique({
      where: { id },
      include: {
        trips: {
          include: { vehicle: true },
          orderBy: { createdAt: "desc" },
        },
        fuelLogs: {
          include: { vehicle: true },
          orderBy: { refuelDate: "desc" },
        },
        violations: {
          orderBy: { date: "desc" },
        },
      },
    });

    if (!driver) {
      return NextResponse.json({ error: "Driver not found." }, { status: 404 });
    }

    // Query driver documents (polymorphic relation)
    const documents = await db.document.findMany({
      where: {
        entityType: "driver",
        entityId: id,
      },
      orderBy: { expiryDate: "asc" },
    });

    return NextResponse.json({
      driver: {
        ...driver,
        documents,
      },
    });
  } catch (error) {
    console.error("GET Driver ID Error:", error);
    return NextResponse.json({ error: "Failed to retrieve driver profile." }, { status: 500 });
  }
}

// PUT: Modify details or status of a driver
export async function PUT(req: NextRequest, { params }: RouteParams) {
  const ipAddress = req.headers.get("x-forwarded-for") || "unknown";
  const userAgent = req.headers.get("user-agent") || "unknown";

  try {
    const sessionUser = await getCurrentUser();
    if (!sessionUser || (sessionUser.role !== "Fleet Manager" && sessionUser.role !== "Safety Officer")) {
      return NextResponse.json({ error: "Access denied. Safety Officers or Fleet Managers only." }, { status: 403 });
    }

    const { id } = await params;
    const body = await req.json();

    const targetDriver = await db.driver.findUnique({ where: { id } });
    if (!targetDriver) {
      return NextResponse.json({ error: "Driver not found." }, { status: 404 });
    }

    const { name, licenseNumber, licenseCategory, licenseExpiryDate, contactNumber, email, address, emergencyContact, yearsOfExperience, safetyScore, status } = body;

    // Check duplicate license constraints
    if (licenseNumber && licenseNumber !== targetDriver.licenseNumber) {
      const duplicate = await db.driver.findUnique({ where: { licenseNumber } });
      if (duplicate) {
        return NextResponse.json({ error: `License number '${licenseNumber}' is already allocated to another driver.` }, { status: 400 });
      }
    }

    const updateData: any = {};
    const auditLogs: any[] = [];

    if (name !== undefined) updateData.name = name;
    if (licenseNumber !== undefined) updateData.licenseNumber = licenseNumber;
    if (licenseCategory !== undefined) updateData.licenseCategory = licenseCategory;
    if (licenseExpiryDate !== undefined) updateData.licenseExpiryDate = new Date(licenseExpiryDate);
    if (contactNumber !== undefined) updateData.contactNumber = contactNumber;
    if (email !== undefined) updateData.email = email;
    if (address !== undefined) updateData.address = address;
    if (emergencyContact !== undefined) updateData.emergencyContact = emergencyContact;
    if (yearsOfExperience !== undefined) updateData.yearsOfExperience = parseInt(yearsOfExperience);
    if (safetyScore !== undefined) updateData.safetyScore = parseFloat(safetyScore);

    if (status !== undefined && status !== targetDriver.status) {
      let dbStatus: any = "Available";
      if (status === "On Trip" || status === "On_Trip") dbStatus = "On_Trip";
      else if (status === "Off Duty" || status === "Off_Duty") dbStatus = "Off_Duty";
      else if (status === "Suspended") dbStatus = "Suspended";

      updateData.status = dbStatus;

      // Status change audit log
      auditLogs.push({
        userId: sessionUser.id,
        action: "USER_STATUS_CHANGE",
        entityName: "drivers",
        entityId: id,
        oldValues: { status: targetDriver.status },
        newValues: { status: dbStatus },
        ipAddress,
        userAgent,
      });
    }

    const updated = await db.driver.update({
      where: { id },
      data: updateData,
    });

    for (const log of auditLogs) {
      await db.auditLog.create({ data: log });
    }

    // Write general edit audit log
    if (Object.keys(updateData).some(k => k !== "status")) {
      await db.auditLog.create({
        data: {
          userId: sessionUser.id,
          action: "UPDATE_USER", // We use dynamic updates log action
          entityName: "drivers",
          entityId: id,
          oldValues: { name: targetDriver.name, license: targetDriver.licenseNumber },
          newValues: { name: updated.name, license: updated.licenseNumber },
          ipAddress,
          userAgent,
        }
      });
    }

    return NextResponse.json({ success: true, driver: updated });
  } catch (error: any) {
    console.error("PUT Driver ID Error:", error);
    return NextResponse.json({ error: error.message || "Failed to update driver details." }, { status: 500 });
  }
}

// DELETE: Safely remove driver record or suspend if dispatch constraints are found
export async function DELETE(req: NextRequest, { params }: RouteParams) {
  const ipAddress = req.headers.get("x-forwarded-for") || "unknown";
  const userAgent = req.headers.get("user-agent") || "unknown";

  try {
    const sessionUser = await getCurrentUser();
    if (!sessionUser || (sessionUser.role !== "Fleet Manager" && sessionUser.role !== "Safety Officer")) {
      return NextResponse.json({ error: "Access denied. Safety Officers or Fleet Managers only." }, { status: 403 });
    }

    const { id } = await params;

    const targetDriver = await db.driver.findUnique({
      where: { id },
      include: {
        _count: {
          select: { trips: true },
        },
      },
    });

    if (!targetDriver) {
      return NextResponse.json({ error: "Driver not found." }, { status: 404 });
    }

    // Business Constraint: If driver has trips, suspend rather than delete
    if (targetDriver._count.trips > 0) {
      const suspended = await db.driver.update({
        where: { id },
        data: { status: "Suspended" },
      });

      await db.auditLog.create({
        data: {
          userId: sessionUser.id,
          action: "USER_STATUS_CHANGE",
          entityName: "drivers",
          entityId: id,
          oldValues: { status: targetDriver.status },
          newValues: { status: "Suspended", reason: "Automatic suspend due to dispatch history" },
          ipAddress,
          userAgent,
        },
      });

      return NextResponse.json({
        success: true,
        fallback: true,
        message: "Driver is linked to dispatches and cannot be deleted. Status set to Suspended.",
        driver: suspended,
      });
    }

    // Delete
    await db.driver.delete({ where: { id } });

    await db.auditLog.create({
      data: {
        userId: sessionUser.id,
        action: "USER_STATUS_CHANGE",
        entityName: "drivers",
        entityId: id,
        oldValues: { name: targetDriver.name, license: targetDriver.licenseNumber },
        newValues: { message: "Permanently deleted driver profile" },
        ipAddress,
        userAgent,
      },
    });

    return NextResponse.json({ success: true, message: "Driver removed from directory." });
  } catch (error: any) {
    console.error("DELETE Driver Error:", error);
    return NextResponse.json({ error: error.message || "Failed to remove driver." }, { status: 500 });
  }
}
