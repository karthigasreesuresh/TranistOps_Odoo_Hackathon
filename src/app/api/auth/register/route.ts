import { NextRequest, NextResponse } from "next/server";
import db from "@/lib/db";
import { hashPassword, createSession, SessionPayload } from "@/lib/auth";

export async function POST(req: NextRequest) {
  const ipAddress = req.headers.get("x-forwarded-for") || "unknown";
  const userAgent = req.headers.get("user-agent") || "unknown";

  try {
    const { email, password, firstName, lastName, roleName } = await req.json();

    // 1. Strict input validation
    if (!email || !password || !firstName || !lastName) {
      return NextResponse.json(
        { error: "All profile fields are required." },
        { status: 400 }
      );
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return NextResponse.json(
        { error: "Please provide a valid email format." },
        { status: 400 }
      );
    }

    if (password.length < 8) {
      return NextResponse.json(
        { error: "Password must be at least 8 characters long." },
        { status: 400 }
      );
    }

    // Check email availability
    const existingUser = await db.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      return NextResponse.json(
        { error: "This email address is already registered." },
        { status: 400 }
      );
    }

    // Default to 'Dispatcher' if not specified or invalid
    const targetRoleName = roleName || "Dispatcher";
    const role = await db.role.findUnique({
      where: { name: targetRoleName },
    });

    if (!role) {
      return NextResponse.json(
        { error: `The requested role '${targetRoleName}' does not exist in the RBAC configuration.` },
        { status: 400 }
      );
    }

    // Hash the password
    const hashedPassword = await hashPassword(password);

    // Create user record in transaction
    const newUser = await db.user.create({
      data: {
        email,
        passwordHash: hashedPassword,
        firstName,
        lastName,
        roleId: role.id,
        status: "active",
      },
    });

    // Create session
    const sessionPayload: SessionPayload = {
      userId: newUser.id,
      email: newUser.email,
      role: role.name,
      firstName: newUser.firstName,
      lastName: newUser.lastName,
    };

    await createSession(sessionPayload);

    // Record user creation audit log
    await db.auditLog.create({
      data: {
        userId: newUser.id,
        action: "USER_CREATION",
        entityName: "users",
        entityId: newUser.id,
        ipAddress,
        userAgent,
        newValues: { email: newUser.email, assignedRole: role.name },
      },
    });

    return NextResponse.json({
      success: true,
      user: {
        id: newUser.id,
        email: newUser.email,
        firstName: newUser.firstName,
        lastName: newUser.lastName,
        role: role.name,
      },
    });
  } catch (error) {
    console.error("Register API Error:", error);
    return NextResponse.json(
      { error: "An unexpected error occurred during account creation." },
      { status: 500 }
    );
  }
}
