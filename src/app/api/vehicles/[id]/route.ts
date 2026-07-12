import { NextRequest, NextResponse } from "next/server";
import db from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

interface RouteParams {
  params: Promise<{
    id: string;
  }>;
}

// GET: Retrieve a single vehicle with complete maintenance, trip, fuel, and document history
export async function GET(req: NextRequest, { params }: RouteParams) {
  try {
    const sessionUser = await getCurrentUser();
    if (!sessionUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;

    const vehicle = await db.vehicle.findUnique({
      where: { id },
      include: {
        trips: {
          include: { driver: true },
          orderBy: { createdAt: "desc" },
        },
        maintenanceLogs: {
          orderBy: { scheduledDate: "desc" },
        },
        fuelLogs: {
          orderBy: { refuelDate: "desc" },
        },
      },
    });

    if (!vehicle) {
      return NextResponse.json({ error: "Vehicle not found." }, { status: 404 });
    }

    // Since documents are stored poly-morphic, query them manually
    const documents = await db.document.findMany({
      where: {
        entityType: "vehicle",
        entityId: id,
      },
      orderBy: { expiryDate: "asc" },
    });

    // Merge documents array into vehicle response
    return NextResponse.json({
      vehicle: {
        ...vehicle,
        documents,
      },
    });
  } catch (error) {
    console.error("GET Vehicle ID API Error:", error);
    return NextResponse.json({ error: "An unexpected error occurred retrieving vehicle profile." }, { status: 500 });
  }
}

// PUT: Modify details of a vehicle or toggle its status
export async function PUT(req: NextRequest, { params }: RouteParams) {
  const ipAddress = req.headers.get("x-forwarded-for") || "unknown";
  const userAgent = req.headers.get("user-agent") || "unknown";

  try {
    const sessionUser = await getCurrentUser();
    if (!sessionUser || sessionUser.role !== "Fleet Manager") {
      return NextResponse.json({ error: "Access denied. Fleet Managers only." }, { status: 403 });
    }

    const { id } = await params;
    const body = await req.json();

    // Check if target exists
    const targetVehicle = await db.vehicle.findUnique({
      where: { id },
    });

    if (!targetVehicle) {
      return NextResponse.json({ error: "Vehicle not found." }, { status: 404 });
    }

    const { registrationNumber, name, model, type, maxLoadCapacity, odometer, acquisitionCost, purchaseDate, status } = body;

    // Check duplicate registration constraint
    if (registrationNumber && registrationNumber !== targetVehicle.registrationNumber) {
      const duplicate = await db.vehicle.findUnique({
        where: { registrationNumber },
      });
      if (duplicate) {
        return NextResponse.json({ error: `Registration number '${registrationNumber}' is already allocated to another asset.` }, { status: 400 });
      }
    }

    const updateData: any = {};
    const auditLogs: any[] = [];

    if (registrationNumber !== undefined) updateData.registrationNumber = registrationNumber;
    if (name !== undefined) updateData.name = name;
    if (model !== undefined) updateData.model = model;
    if (type !== undefined) updateData.type = type;
    if (maxLoadCapacity !== undefined) updateData.maxLoadCapacity = parseFloat(maxLoadCapacity);
    if (odometer !== undefined) updateData.odometer = parseInt(odometer);
    if (acquisitionCost !== undefined) updateData.acquisitionCost = parseFloat(acquisitionCost);
    if (purchaseDate !== undefined) updateData.purchaseDate = purchaseDate ? new Date(purchaseDate) : null;

    if (status !== undefined && status !== targetVehicle.status) {
      let dbStatus: any = "Available";
      if (status === "On Trip" || status === "On_Trip") dbStatus = "On_Trip";
      else if (status === "In Shop" || status === "In_Shop") dbStatus = "In_Shop";
      else if (status === "Retired") dbStatus = "Retired";

      updateData.status = dbStatus;

      // Log status change audit
      auditLogs.push({
        userId: sessionUser.id,
        action: "USER_STATUS_CHANGE",
        entityName: "vehicles",
        entityId: id,
        oldValues: { status: targetVehicle.status },
        newValues: { status: dbStatus },
        ipAddress,
        userAgent,
      });
    }

    const updated = await db.vehicle.update({
      where: { id },
      data: updateData,
    });

    // Write audit logs
    for (const log of auditLogs) {
      await db.auditLog.create({ data: log });
    }

    // Write general update audit if status was not the only change
    if (Object.keys(updateData).some(k => k !== "status")) {
      await db.auditLog.create({
        data: {
          userId: sessionUser.id,
          action: "UPDATE_VEHICLE",
          entityName: "vehicles",
          entityId: id,
          oldValues: { name: targetVehicle.name, reg: targetVehicle.registrationNumber },
          newValues: { name: updated.name, reg: updated.registrationNumber },
          ipAddress,
          userAgent,
        }
      });
    }

    return NextResponse.json({ success: true, vehicle: updated });
  } catch (error: any) {
    console.error("PUT Vehicle ID API Error:", error);
    return NextResponse.json({ error: error.message || "Failed to update vehicle record." }, { status: 500 });
  }
}

// DELETE: Safe deletion with relational dispatch check
export async function DELETE(req: NextRequest, { params }: RouteParams) {
  const ipAddress = req.headers.get("x-forwarded-for") || "unknown";
  const userAgent = req.headers.get("user-agent") || "unknown";

  try {
    const sessionUser = await getCurrentUser();
    if (!sessionUser || sessionUser.role !== "Fleet Manager") {
      return NextResponse.json({ error: "Access denied. Fleet Managers only." }, { status: 403 });
    }

    const { id } = await params;

    const targetVehicle = await db.vehicle.findUnique({
      where: { id },
      include: {
        _count: {
          select: { trips: true },
        },
      },
    });

    if (!targetVehicle) {
      return NextResponse.json({ error: "Vehicle not found." }, { status: 404 });
    }

    // Business Constraint: If vehicle has trip history, we MUST restrict deleting it to prevent database inconsistencies
    if (targetVehicle._count.trips > 0) {
      // Graceful fallback: set status to 'Retired'
      const retired = await db.vehicle.update({
        where: { id },
        data: { status: "Retired" },
      });

      // Write status change log
      await db.auditLog.create({
        data: {
          userId: sessionUser.id,
          action: "USER_STATUS_CHANGE",
          entityName: "vehicles",
          entityId: id,
          oldValues: { status: targetVehicle.status },
          newValues: { status: "Retired", reason: "Automatic retire due to trip constraints" },
          ipAddress,
          userAgent,
        },
      });

      return NextResponse.json({
        success: true,
        fallback: true,
        message: "Asset has dispatch history and cannot be deleted. Odoo rules applied: status has been set to Retired.",
        vehicle: retired,
      });
    }

    // Safe delete (no dispatch history)
    await db.vehicle.delete({
      where: { id },
    });

    await db.auditLog.create({
      data: {
        userId: sessionUser.id,
        action: "DELETE_VEHICLE",
        entityName: "vehicles",
        entityId: id,
        oldValues: { name: targetVehicle.name, reg: targetVehicle.registrationNumber },
        newValues: { message: "Permanently deleted vehicle asset" },
        ipAddress,
        userAgent,
      },
    });

    return NextResponse.json({ success: true, message: "Vehicle permanently removed from registry." });
  } catch (error: any) {
    console.error("DELETE Vehicle ID API Error:", error);
    return NextResponse.json({ error: error.message || "Failed to remove vehicle registry." }, { status: 500 });
  }
}
