import { NextRequest, NextResponse } from "next/server";
import db from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

export async function GET(req: NextRequest) {
  try {
    const requester = await getCurrentUser();
    if (!requester || requester.role !== "FLEET_MANAGER") {
      return NextResponse.json(
        { error: "Access denied. Only Fleet Managers can view audit logs." },
        { status: 403 }
      );
    }

    const auditLogs = await db.auditLog.findMany({
      include: {
        user: {
          select: {
            id: true,
            email: true,
            firstName: true,
            lastName: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 50,
    });

    return NextResponse.json({ auditLogs });
  } catch (error) {
    console.error("Fetch Audit Logs API Error:", error);
    return NextResponse.json(
      { error: "An unexpected error occurred retrieving audit logs." },
      { status: 500 }
    );
  }
}
