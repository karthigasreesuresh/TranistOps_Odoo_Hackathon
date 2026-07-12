import { NextRequest, NextResponse } from "next/server";
import { deleteSession, getSession } from "@/lib/auth";
import db from "@/lib/db";

export async function POST(req: NextRequest) {
  const ipAddress = req.headers.get("x-forwarded-for") || "unknown";
  const userAgent = req.headers.get("user-agent") || "unknown";

  try {
    const session = await getSession();
    if (session) {
      // Record logout audit log
      await db.auditLog.create({
        data: {
          userId: session.userId,
          action: "USER_LOGOUT",
          entityName: "users",
          entityId: session.userId,
          ipAddress,
          userAgent,
        },
      });
    }

    await deleteSession();
    return NextResponse.json({ success: true, message: "Logged out successfully." });
  } catch (error) {
    console.error("Logout API Error:", error);
    return NextResponse.json(
      { error: "An unexpected error occurred during logout." },
      { status: 500 }
    );
  }
}
