import Link from "next/link";
import { ShieldAlert, ArrowLeft } from "lucide-react";
import { headers } from "next/headers";
import { getSession } from "@/lib/auth";
import db from "@/lib/db";

export default async function UnauthorizedPage() {
  const reqHeaders = await headers();
  const ipAddress = reqHeaders.get("x-forwarded-for") || "unknown";
  const userAgent = reqHeaders.get("user-agent") || "unknown";

  const session = await getSession();
  const userId = session?.userId || null;
  const userEmail = session?.email || "anonymous";
  const userRole = session?.role || "none";

  // Log the unauthorized access attempt in the database
  try {
    await db.auditLog.create({
      data: {
        userId,
        action: "UNAUTHORIZED_ACCESS_ATTEMPT",
        entityName: "users",
        entityId: userId || "anonymous",
        ipAddress,
        userAgent,
        newValues: { email: userEmail, role: userRole },
      },
    });
  } catch (error) {
    console.error("Failed to log unauthorized access attempt:", error);
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", minHeight: "60vh", gap: "1.5rem", animation: "fadeIn 0.4s ease" }}>
      <div className="glass-panel" style={{ padding: "4rem 3rem", textAlign: "center", display: "flex", flexDirection: "column", alignItems: "center", gap: "1.5rem", maxWidth: "550px", width: "100%" }}>
        <div style={{ width: "72px", height: "72px", borderRadius: "50%", background: "var(--color-danger-bg)", color: "var(--color-danger)", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <ShieldAlert size={40} />
        </div>
        
        <div>
          <h1 style={{ fontSize: "1.75rem", fontWeight: 800, color: "var(--text-main)", marginBottom: "0.5rem" }}>Access Denied</h1>
          <h2 style={{ fontSize: "1rem", fontWeight: 600, color: "var(--color-danger)", marginBottom: "1rem", textTransform: "uppercase", letterSpacing: "0.05em" }}>Insufficient Permissions</h2>
          <p style={{ color: "var(--text-muted)", fontSize: "0.925rem", lineHeight: "1.6" }}>
            Your operational role does not possess the granular permissions required to access this resource or execute this operation. If you believe this is an error, please request a role reassignment from your supervisor.
          </p>
        </div>

        <div style={{ width: "100%", height: "1px", background: "var(--border-muted)", margin: "0.5rem 0" }} />

        <Link href="/dashboard" style={{ display: "inline-flex", alignItems: "center", gap: "0.5rem", color: "var(--primary)", textDecoration: "none", fontWeight: 600, fontSize: "0.9rem" }}>
          <ArrowLeft size={16} />
          <span>Return to Command Center</span>
        </Link>
      </div>
    </div>
  );
}
