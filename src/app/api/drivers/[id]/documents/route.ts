import { NextRequest, NextResponse } from "next/server";
import db from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

interface RouteParams {
  params: Promise<{
    id: string;
  }>;
}

// POST: Add compliance certificate documents for driver profiles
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

    const { documentType, documentNumber, expiryDate, fileUrl } = await req.json();

    if (!documentType || !expiryDate) {
      return NextResponse.json({ error: "Document type and expiry date are required." }, { status: 400 });
    }

    const doc = await db.document.create({
      data: {
        entityType: "driver",
        entityId: id,
        documentType,
        documentNumber: documentNumber || null,
        expiryDate: new Date(expiryDate),
        fileUrl: fileUrl || "/docs/driver_medical_fitness.pdf",
        status: "active",
      },
    });

    // Write audit log
    await db.auditLog.create({
      data: {
        userId: sessionUser.id,
        action: "EXPENSE_ADDED", // general log mapping
        entityName: "drivers",
        entityId: id,
        ipAddress,
        userAgent,
        newValues: { documentType, docId: doc.id, expiry: expiryDate },
      },
    });

    return NextResponse.json({ success: true, document: doc });
  } catch (error) {
    console.error("POST Driver Document Error:", error);
    return NextResponse.json({ error: "Failed to upload certificate document." }, { status: 500 });
  }
}
