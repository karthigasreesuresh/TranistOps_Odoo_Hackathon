import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { cookies, headers } from "next/headers";
import db from "./db";

const JWT_SECRET = process.env.JWT_SECRET || "transitops-super-secure-jwt-secret";
const COOKIE_NAME = "transitops_session";

export interface SessionPayload {
  userId: string;
  email: string;
  role: string;
  firstName: string;
  lastName: string;
}

/**
 * Hash a plain-text password using bcrypt
 */
export async function hashPassword(password: string): Promise<string> {
  const saltRounds = 10;
  return bcrypt.hash(password, saltRounds);
}

/**
 * Compare plain-text password with hashed password
 */
export async function comparePassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

/**
 * Generate a JWT token containing session payload
 */
export function generateToken(payload: SessionPayload): string {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: "7d" });
}

/**
 * Verify a JWT token
 */
export function verifyToken(token: string): SessionPayload | null {
  try {
    return jwt.verify(token, JWT_SECRET) as SessionPayload;
  } catch (error) {
    return null;
  }
}

/**
 * Create a session by setting a secure cookie
 */
export async function createSession(payload: SessionPayload) {
  const token = generateToken(payload);
  const cookieStore = await cookies();
  cookieStore.set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7, // 7 days
  });
}

/**
 * Clear the session cookie
 */
export async function deleteSession() {
  const cookieStore = await cookies();
  cookieStore.delete(COOKIE_NAME);
}

/**
 * Get and verify the current session
 */
export async function getSession(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get(COOKIE_NAME);
  if (!sessionCookie || !sessionCookie.value) {
    return null;
  }
  
  try {
    return jwt.verify(sessionCookie.value, JWT_SECRET) as SessionPayload;
  } catch (error: any) {
    if (error.name === "TokenExpiredError") {
      const decoded = jwt.decode(sessionCookie.value) as SessionPayload | null;
      if (decoded) {
        try {
          const reqHeaders = await headers();
          const ipAddress = reqHeaders.get("x-forwarded-for") || "unknown";
          const userAgent = reqHeaders.get("user-agent") || "unknown";
          
          db.auditLog.create({
            data: {
              userId: decoded.userId,
              action: "SESSION_EXPIRY",
              entityName: "users",
              entityId: decoded.userId,
              ipAddress,
              userAgent,
              newValues: { expiredEmail: decoded.email }
            }
          }).catch(err => console.error("Error logging session expiry:", err));
        } catch (_) {}
      }
    }
    return null;
  }
}

/**
 * Get full user info including role permissions based on session
 */
export async function getCurrentUser() {
  const session = await getSession();
  if (!session) return null;

  try {
    const user = await db.user.findUnique({
      where: { id: session.userId },
      include: {
        role: {
          include: {
            permissions: {
              include: {
                permission: true,
              },
            },
          },
        },
      },
    });

    if (!user || user.status !== "active") {
      return null;
    }

    return {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      role: user.role.name,
      permissions: user.role.permissions.map((rp) => rp.permission.name),
    };
  } catch (error) {
    console.error("Error retrieving current user:", error);
    return null;
  }
}
