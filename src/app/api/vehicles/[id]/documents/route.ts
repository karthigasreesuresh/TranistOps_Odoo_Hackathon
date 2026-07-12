import { NextRequest, NextResponse } from "next/server";
import db from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

interface RouteParams {
  params: Promise<{
    id: string;
  }>;
}

// POST: Register or upload a vehicle compliance document
export async function POST(req: NextRequest, { params }: RouteParams) {
  const ipAddress = req.headers.get("x-forwarded-for") || "unknown";
  const userAgent = req.headers.get("user-agent") || "unknown";

  try {
    const sessionUser = await getCurrentUser();
    if (!sessionUser || sessionUser.role !== "Fleet Manager") {
      return NextResponse.json({ error: "Access denied. Fleet Managers only." }, { status: 403 });
    }

    const { id } = await params;
    
    // Check vehicle existence
    const vehicle = await db.vehicle.findUnique({ where: { id } });
    if (!vehicle) {
      return NextResponse.json({ error: "Vehicle not found." }, { status: 404 });
    }

    const { documentType, documentNumber, expiryDate, fileUrl } = await req.json();

    if (!documentType || !expiryDate) {
      return NextResponse.json({ error: "Document type and expiry date are required." }, { status: 400 });
    }

    const doc = await db.document.create({
      data: {
        entityType: "vehicle",
        entityId: id,
        documentType,
        documentNumber: documentNumber || null,
        expiryDate: new Date(expiryDate),
        fileUrl: fileUrl || "/docs/compliance_report.pdf",
        status: "active",
      },
    });

    // Write audit log
    await db.auditLog.create({
      data: {
        userId: sessionUser.id,
        action: "EXPENSE_ADDED", // We can use general activity or record as upload
        entityName: "vehicles",
        entityId: id,
        ipAddress,
        userAgent,
        newValues: { documentType, docId: doc.id, expiry: expiryDate },
      },
    });

    return NextResponse.json({ success: true, document: doc });
  } catch (error) {
    console.error("POST Vehicle Document Error:", error);
    return NextResponse.json({ error: "Failed to upload compliance document." }, { status: 500 });
  }
}
