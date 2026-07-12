import { NextRequest, NextResponse } from "next/server";
import db from "@/lib/db";

export async function POST(req: NextRequest) {
  try {
    const { email } = await req.json();

    if (!email) {
      return NextResponse.json(
        { error: "Email is required." },
        { status: 400 }
      );
    }

    const user = await db.user.findUnique({
      where: { email },
    });

    if (!user) {
      // In a real system, we might return a success message anyway for security.
      // But for a hackathon validation, return 404 so they know email doesn't exist.
      return NextResponse.json(
        { error: "No account found with this email address." },
        { status: 404 }
      );
    }

    // Record password reset audit log entry
    await db.auditLog.create({
      data: {
        userId: user.id,
        action: "PASSWORD_RESET",
        entityName: "users",
        entityId: user.id,
        ipAddress: req.headers.get("x-forwarded-for") || "unknown",
      },
    });

    return NextResponse.json({
      success: true,
      message: "A mock password reset request was logged successfully. (No email transport is configured).",
    });
  } catch (error) {
    console.error("Forgot Password API Error:", error);
    return NextResponse.json(
      { error: "An unexpected error occurred processing password reset." },
      { status: 500 }
    );
  }
}
