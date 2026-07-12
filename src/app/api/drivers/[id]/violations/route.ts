import { NextRequest, NextResponse } from "next/server";
import db from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

interface RouteParams {
  params: Promise<{
    id: string;
  }>;
}

// POST: Record safety violation ticket for a driver and deduct safety rating points
export async function POST(req: NextRequest, { params }: RouteParams) {
  const ipAddress = req.headers.get("x-forwarded-for") || "unknown";
  const userAgent = req.headers.get("user-agent") || "unknown";

  try {
    const sessionUser = await getCurrentUser();
    if (!sessionUser || (sessionUser.role !== "Fleet Manager" && sessionUser.role !== "Safety Officer")) {
      return NextResponse.json({ error: "Access denied. Safety Officers or Fleet Managers only." }, { status: 403 });
    }

    const { id } = await params;

    const driver = await db.driver.findUnique({ where: { id } });
    if (!driver) {
      return NextResponse.json({ error: "Driver not found." }, { status: 404 });
    }

    const { type, fineAmount, date, status, notes } = await req.json();

    if (!type || !fineAmount || !date) {
      return NextResponse.json({ error: "Violation type, fine amount, and date are required." }, { status: 400 });
    }

    // 1. Calculate new safety score (Deduct 5 points for infraction)
    const oldScore = Number(driver.safetyScore);
    const newScore = Math.max(30, oldScore - 5); // floor at 30

    const [violation, updatedDriver] = await db.$transaction([
      db.violation.create({
        data: {
          driverId: id,
          type,
          fineAmount: parseFloat(fineAmount),
          date: new Date(date),
          status: status || "Pending",
          notes: notes || null,
        },
      }),
      db.driver.update({
        where: { id },
        data: { safetyScore: newScore },
      }),
    ]);

    // 2. Write safety score change audit log
    await db.auditLog.create({
      data: {
        userId: sessionUser.id,
        action: "UPDATE_USER", // We map safety score edits
        entityName: "drivers",
        entityId: id,
        oldValues: { safetyScore: oldScore },
        newValues: { safetyScore: newScore, infraction: type, fine: fineAmount },
        ipAddress,
        userAgent,
      },
    });

    return NextResponse.json({
      success: true,
      violation,
      safetyScore: newScore,
    });
  } catch (error) {
    console.error("POST Driver Violation Error:", error);
    return NextResponse.json({ error: "Failed to log safety violation." }, { status: 500 });
  }
}
