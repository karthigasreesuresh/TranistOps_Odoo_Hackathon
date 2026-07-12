import { NextRequest, NextResponse } from "next/server";
import db from "@/lib/db";
import { comparePassword, verifyToken, SessionPayload } from "@/lib/auth";
import jwt from "jsonwebtoken";
import { cookies } from "next/headers";

const COOKIE_NAME = "transitops_session";
const JWT_SECRET = process.env.JWT_SECRET || "transitops-super-secure-jwt-secret";

export async function POST(req: NextRequest) {
  const ipAddress = req.headers.get("x-forwarded-for") || "unknown";
  const userAgent = req.headers.get("user-agent") || "unknown";
  
  try {
    const { email, password, rememberMe } = await req.json();

    if (!email || !password) {
      return NextResponse.json(
        { error: "Email and password are required." },
        { status: 400 }
      );
    }

    // Find user by email
    const user = await db.user.findUnique({
      where: { email },
      include: { role: true },
    });

    // 1. Generic credentials failure check
    if (!user) {
      // Create failed attempt log (user not found)
      await db.auditLog.create({
        data: {
          userId: null,
          action: "FAILED_LOGIN_ATTEMPT",
          entityName: "users",
          entityId: "none",
          ipAddress,
          userAgent,
          newValues: { attemptedEmail: email, reason: "Account not found" },
        },
      });

      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    // Compare password hashes
    const passwordMatch = await comparePassword(password, user.passwordHash);
    if (!passwordMatch) {
      // Create failed attempt log (password incorrect)
      await db.auditLog.create({
        data: {
          userId: user.id,
          action: "FAILED_LOGIN_ATTEMPT",
          entityName: "users",
          entityId: user.id,
          ipAddress,
          userAgent,
          newValues: { attemptedEmail: email, reason: "Password incorrect" },
        },
      });

      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    // Check account status
    if (user.status !== "active") {
      await db.auditLog.create({
        data: {
          userId: user.id,
          action: "FAILED_LOGIN_ATTEMPT",
          entityName: "users",
          entityId: user.id,
          ipAddress,
          userAgent,
          newValues: { attemptedEmail: email, reason: `Account status is ${user.status}` },
        },
      });

      return NextResponse.json(
        { error: `Your account is ${user.status}. Please contact operations support.` },
        { status: 403 }
      );
    }

    // Generate token
    const sessionPayload: SessionPayload = {
      userId: user.id,
      email: user.email,
      role: user.role.name,
      firstName: user.firstName,
      lastName: user.lastName,
    };

    const token = jwt.sign(sessionPayload, JWT_SECRET, { expiresIn: rememberMe ? "30d" : "1d" });

    // Set cookie with dynamic lifespan
    const maxAge = rememberMe ? 60 * 60 * 24 * 30 : 60 * 60 * 24; // 30 days or 1 day
    const cookieStore = await cookies();
    cookieStore.set(COOKIE_NAME, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge,
    });

    // Record login audit log
    await db.auditLog.create({
      data: {
        userId: user.id,
        action: "USER_LOGIN",
        entityName: "users",
        entityId: user.id,
        ipAddress,
        userAgent,
        newValues: { sessionDuration: rememberMe ? "30 days" : "24 hours" },
      },
    });

    return NextResponse.json({
      success: true,
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role.name,
      },
    });
  } catch (error) {
    console.error("Login API Error:", error);
    return NextResponse.json(
      { error: "An unexpected error occurred during login." },
      { status: 500 }
    );
  }
}
