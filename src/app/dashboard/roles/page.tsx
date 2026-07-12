import { Shield, Check, X, Info } from "lucide-react";
import db from "@/lib/db";

export default async function RolesPermissionsPage() {
  // Query all roles with their assigned permissions
  let roles: any[] = [];
  let permissions: any[] = [];

  try {
    roles = await db.role.findMany({
      include: {
        permissions: {
          include: {
            permission: true,
          },
        },
      },
      orderBy: { id: "asc" },
    });

    permissions = await db.permission.findMany({
      orderBy: { id: "asc" },
    });
  } catch (error) {
    console.error("Failed to query roles & permissions for matrix:", error);
  }

  // Check if a role contains a specific permission
  const checkHasPermission = (roleId: number, permissionId: number) => {
    const role = roles.find((r) => r.id === roleId);
    if (!role) return false;
    return role.permissions.some((rp: any) => rp.permissionId === permissionId);
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "2rem", animation: "fadeIn 0.4s ease" }}>
      {/* Page Header */}
      <div>
        <h1 style={{ fontSize: "2rem", fontWeight: 800 }}>Roles & Permissions</h1>
        <p style={{ color: "var(--text-muted)", fontSize: "0.95rem" }}>
          Inspect active privilege policies and the system Permission Matrix generated from database configuration
        </p>
      </div>

      {/* Info Panel */}
      <div
        style={{
          display: "flex",
          alignItems: "flex-start",
          gap: "1rem",
          padding: "1.25rem",
          backgroundColor: "rgba(14, 165, 233, 0.05)",
          border: "1px solid rgba(14, 165, 233, 0.15)",
          borderRadius: "14px",
          lineHeight: 1.5,
          fontSize: "0.9rem",
        }}
      >
        <Info style={{ color: "var(--color-info)", flexShrink: 0, marginTop: "0.1rem" }} size={20} />
        <div>
          <strong>Database-Driven Privilege Mapping</strong>
          <p style={{ marginTop: "0.25rem", fontSize: "0.825rem", color: "var(--text-muted)" }}>
            These boundaries are loaded dynamically from the relational database RBAC schema. Updates to permissions in the seed script or administrative panel will immediately reflect in this matrix and update the Edge middleware route protection thresholds.
          </p>
        </div>
      </div>

      {/* Permission Matrix Grid Card */}
      <div className="glass-panel" style={{ padding: "1.75rem", display: "flex", flexDirection: "column", gap: "1.5rem" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
          <Shield size={18} style={{ color: "var(--primary)" }} />
          <h2 style={{ fontSize: "1.1rem", fontWeight: 700 }}>Active Permission Matrix</h2>
        </div>

        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left", fontSize: "0.875rem" }}>
            <thead>
              <tr style={{ borderBottom: "2px solid var(--border-muted)" }}>
                <th style={{ padding: "1rem", color: "var(--text-muted)", fontWeight: 700, width: "40%" }}>
                  Granular Permission Key
                </th>
                {roles.map((r) => (
                  <th
                    key={r.id}
                    style={{
                      padding: "1rem",
                      color: "var(--text-main)",
                      fontWeight: 700,
                      textAlign: "center",
                    }}
                  >
                    {r.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {permissions.map((perm, idx) => (
                <tr
                  key={perm.id}
                  style={{
                    borderBottom: "1px solid var(--border-muted)",
                    backgroundColor: idx % 2 === 1 ? "rgba(15, 23, 42, 0.01)" : "transparent",
                    transition: "background 0.2s",
                  }}
                >
                  <td style={{ padding: "1rem" }}>
                    <div style={{ display: "flex", flexDirection: "column", gap: "0.2rem" }}>
                      <strong style={{ color: "var(--text-main)" }}>
                        {perm.name.replace("_", " ")}
                      </strong>
                      <span style={{ fontSize: "0.775rem", color: "var(--text-muted)", lineHeight: 1.35 }}>
                        {perm.description || "System permission boundary check."}
                      </span>
                    </div>
                  </td>
                  {roles.map((role) => {
                    const hasAccess = checkHasPermission(role.id, perm.id);
                    return (
                      <td key={role.id} style={{ padding: "1rem", textAlign: "center" }}>
                        <div
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "center",
                            width: "28px",
                            height: "28px",
                            borderRadius: "50%",
                            backgroundColor: hasAccess ? "var(--color-success-bg)" : "var(--color-danger-bg)",
                            color: hasAccess ? "var(--color-success)" : "var(--color-danger)",
                          }}
                        >
                          {hasAccess ? <Check size={16} /> : <X size={16} />}
                        </div>
                      </td>
                    );
                  })}
                </tr>
              ))}
              {permissions.length === 0 && (
                <tr>
                  <td colSpan={roles.length + 1} style={{ padding: "3rem 1rem", textAlign: "center", color: "var(--text-muted)" }}>
                    No permissions loaded in the database.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
