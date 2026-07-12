"use client";

import React, { useState, useEffect } from "react";
import { Users, Shield, ShieldAlert, Clock, UserCheck, Key, RefreshCw, Search, Calendar, ChevronLeft, ChevronRight, X, UserX, AlertTriangle } from "lucide-react";
import { useToast } from "@/context/ToastContext";

interface Role {
  id: number;
  name: string;
  description: string;
}

interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  status: string;
  roleId: number;
  createdAt: string;
  role: Role;
}

interface AuditLog {
  id: string;
  userId: string | null;
  action: string;
  entityName: string;
  entityId: string;
  oldValues: any;
  newValues: any;
  ipAddress: string | null;
  createdAt: string;
  user: {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
  } | null;
}

interface PendingChange {
  userId: string;
  roleId: string;
  userName: string;
  oldRole: string;
  newRole: string;
}

export default function UserManagementPage() {
  const { showToast } = useToast();
  
  // State variables
  const [users, setUsers] = useState<User[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isUpdating, setIsUpdating] = useState<string | null>(null);

  // Filter & Pagination state
  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const itemsPerPage = 6;

  // Custom Modal state
  const [pendingChange, setPendingChange] = useState<PendingChange | null>(null);

  const fetchData = async () => {
    setIsLoading(true);
    try {
      // Build fetch URL with params
      const queryParams = new URLSearchParams({
        search: searchQuery,
        roleId: roleFilter,
        status: statusFilter,
        page: currentPage.toString(),
        limit: itemsPerPage.toString(),
      });

      const usersRes = await fetch(`/api/users?${queryParams.toString()}`);
      if (!usersRes.ok) {
        throw new Error("Failed to load users data");
      }
      const usersData = await usersRes.json();
      setUsers(usersData.users);
      setRoles(usersData.roles);
      setTotalPages(usersData.totalPages || 1);
      setTotalCount(usersData.totalCount || 0);

      // Fetch audit logs
      const logsRes = await fetch("/api/audit-logs");
      if (logsRes.ok) {
        const logsData = await logsRes.json();
        setAuditLogs(logsData.auditLogs);
      }
    } catch (error: any) {
      showToast(error.message || "Error loading administration records", "error");
    } finally {
      setIsLoading(false);
    }
  };

  // Trigger fetch when parameters or page changes
  useEffect(() => {
    fetchData();
  }, [searchQuery, roleFilter, statusFilter, currentPage]);

  // Reset page when filters change to avoid empty pages
  const handleSearchChange = (val: string) => {
    setSearchQuery(val);
    setCurrentPage(1);
  };

  const handleRoleFilterChange = (val: string) => {
    setRoleFilter(val);
    setCurrentPage(1);
  };

  const handleStatusFilterChange = (val: string) => {
    setStatusFilter(val);
    setCurrentPage(1);
  };

  // Prepares the role change confirmation modal
  const initiateRoleChange = (userId: string, targetRoleId: string) => {
    const user = users.find((u) => u.id === userId);
    const targetRole = roles.find((r) => r.id === parseInt(targetRoleId));
    
    if (user && targetRole) {
      setPendingChange({
        userId,
        roleId: targetRoleId,
        userName: `${user.firstName} ${user.lastName}`,
        oldRole: user.role.name,
        newRole: targetRole.name,
      });
    }
  };

  // Executes the role update after confirmation
  const confirmRoleChange = async () => {
    if (!pendingChange) return;

    setIsUpdating(pendingChange.userId);
    const { userId, roleId } = pendingChange;
    setPendingChange(null); // Close modal

    try {
      const response = await fetch("/api/users", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, roleId }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Failed to update role");
      }

      showToast("User role reassigned successfully.", "success");
      fetchData();
    } catch (error: any) {
      showToast(error.message || "Failed to update user role", "error");
    } finally {
      setIsUpdating(null);
    }
  };

  // Updates user status directly
  const handleStatusChange = async (userId: string, currentStatus: string) => {
    const targetStatus = currentStatus === "active" ? "inactive" : "active";
    setIsUpdating(userId);

    try {
      const response = await fetch("/api/users", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, status: targetStatus }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Failed to toggle account status");
      }

      showToast(`User account status marked as ${targetStatus}.`, "success");
      fetchData();
    } catch (error: any) {
      showToast(error.message || "Failed to update account status", "error");
    } finally {
      setIsUpdating(null);
    }
  };

  // Helper to format timestamps
  const formatDateTime = (dateStr: string) => {
    const d = new Date(dateStr);
    return d.toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const loginLogs = auditLogs.filter((log) => log.action === "USER_LOGIN");

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "2rem", animation: "fadeIn 0.4s ease" }}>
      {/* HEADER SECTION */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "1rem" }}>
        <div>
          <h1 style={{ fontSize: "2rem", fontWeight: 800 }}>User Management</h1>
          <p style={{ color: "var(--text-muted)", fontSize: "0.95rem" }}>
            Assign roles, manage operator statuses, and inspect security access logs
          </p>
        </div>
        <button
          onClick={fetchData}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "0.5rem",
            padding: "0.6rem 1.2rem",
            background: "var(--bg-card)",
            border: "1px solid var(--border-muted)",
            borderRadius: "8px",
            fontSize: "0.85rem",
            fontWeight: 600,
            cursor: "pointer",
            color: "var(--text-main)",
            transition: "all 0.2s"
          }}
          onMouseEnter={(e) => (e.currentTarget.style.borderColor = "var(--primary)")}
          onMouseLeave={(e) => (e.currentTarget.style.borderColor = "var(--border-muted)")}
        >
          <RefreshCw size={14} />
          <span>Refresh Data</span>
        </button>
      </div>

      {/* CORE WORKSPACE GRID */}
      <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: "1.5rem" }}>
        
        {/* LEFT COLUMN: USERS LIST & FILTERS */}
        <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
          
          {/* Filters Panel */}
          <div className="glass-panel" style={{ padding: "1.25rem", display: "flex", gap: "1rem", flexWrap: "wrap", alignItems: "center" }}>
            {/* Search Input */}
            <div style={{ display: "flex", alignItems: "center", background: "var(--bg-app)", border: "1px solid var(--border-muted)", padding: "0.5rem 0.875rem", borderRadius: "8px", gap: "0.5rem", flex: 1, minWidth: "200px" }}>
              <Search size={16} style={{ color: "var(--text-muted)" }} />
              <input
                type="text"
                placeholder="Search by name or email..."
                value={searchQuery}
                onChange={(e) => handleSearchChange(e.target.value)}
                style={{ background: "transparent", border: "none", outline: "none", fontSize: "0.85rem", color: "var(--text-main)", width: "100%" }}
              />
            </div>

            {/* Role Filter Selector */}
            <select
              value={roleFilter}
              onChange={(e) => handleRoleFilterChange(e.target.value)}
              style={{
                padding: "0.5rem 1rem",
                borderRadius: "8px",
                border: "1px solid var(--border-muted)",
                background: "var(--bg-app)",
                color: "var(--text-main)",
                fontSize: "0.85rem",
                fontWeight: 500,
                outline: "none",
                cursor: "pointer",
                minWidth: "150px"
              }}
            >
              <option value="">All Roles</option>
              {roles.map((r) => (
                <option key={r.id} value={r.id}>{r.name}</option>
              ))}
            </select>

            {/* Status Filter Selector */}
            <select
              value={statusFilter}
              onChange={(e) => handleStatusFilterChange(e.target.value)}
              style={{
                padding: "0.5rem 1rem",
                borderRadius: "8px",
                border: "1px solid var(--border-muted)",
                background: "var(--bg-app)",
                color: "var(--text-main)",
                fontSize: "0.85rem",
                fontWeight: 500,
                outline: "none",
                cursor: "pointer",
                minWidth: "130px"
              }}
            >
              <option value="">All Statuses</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
              <option value="suspended">Suspended</option>
            </select>
          </div>

          {/* Users List Table */}
          <div className="glass-panel" style={{ padding: "1.5rem", display: "flex", flexDirection: "column", gap: "1.25rem" }}>
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left", fontSize: "0.875rem" }}>
                <thead>
                  <tr style={{ borderBottom: "1px solid var(--border-muted)" }}>
                    <th style={{ padding: "0.75rem 1rem", color: "var(--text-muted)", fontWeight: 600 }}>Operator Details</th>
                    <th style={{ padding: "0.75rem 1rem", color: "var(--text-muted)", fontWeight: 600 }}>Status</th>
                    <th style={{ padding: "0.75rem 1rem", color: "var(--text-muted)", fontWeight: 600 }}>Assigned Role</th>
                    <th style={{ padding: "0.75rem 1rem", color: "var(--text-muted)", fontWeight: 600, textAlign: "right" }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((user) => (
                    <tr key={user.id} style={{ borderBottom: "1px solid var(--border-muted)", transition: "background 0.2s" }}>
                      <td style={{ padding: "1rem" }}>
                        <div style={{ display: "flex", flexDirection: "column", gap: "0.2rem" }}>
                          <strong style={{ color: "var(--text-main)" }}>{user.firstName} {user.lastName}</strong>
                          <span style={{ fontSize: "0.775rem", color: "var(--text-muted)" }}>{user.email}</span>
                        </div>
                      </td>
                      <td style={{ padding: "1rem" }}>
                        <button
                          onClick={() => handleStatusChange(user.id, user.status)}
                          disabled={isUpdating === user.id}
                          title="Click to toggle status"
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "0.35rem",
                            padding: "0.25rem 0.5rem",
                            borderRadius: "4px",
                            fontSize: "0.725rem",
                            fontWeight: 700,
                            textTransform: "uppercase",
                            backgroundColor: user.status === "active" ? "var(--color-success-bg)" : "var(--color-danger-bg)",
                            color: user.status === "active" ? "var(--color-success)" : "var(--color-danger)",
                            border: "none",
                            cursor: "pointer",
                            transition: "all 0.2s"
                          }}
                        >
                          {user.status === "active" ? <UserCheck size={12} /> : <UserX size={12} />}
                          <span>{user.status}</span>
                        </button>
                      </td>
                      <td style={{ padding: "1rem" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                          <Shield size={14} style={{ color: "var(--primary)" }} />
                          <span style={{ fontWeight: 600, fontSize: "0.825rem" }}>{user.role.name}</span>
                        </div>
                      </td>
                      <td style={{ padding: "1rem", textAlign: "right" }}>
                        <select
                          value={user.roleId}
                          disabled={isUpdating === user.id}
                          onChange={(e) => initiateRoleChange(user.id, e.target.value)}
                          style={{
                            padding: "0.35rem 0.5rem",
                            borderRadius: "6px",
                            border: "1px solid var(--border-muted)",
                            background: "var(--bg-app)",
                            color: "var(--text-main)",
                            fontSize: "0.8rem",
                            fontWeight: 500,
                            cursor: "pointer",
                            outline: "none"
                          }}
                        >
                          {roles.map((role) => (
                            <option key={role.id} value={role.id}>
                              Assign {role.name}
                            </option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  ))}
                  {users.length === 0 && (
                    <tr>
                      <td colSpan={4} style={{ padding: "3rem 1rem", textAlign: "center", color: "var(--text-muted)" }}>
                        No operators found matching the criteria.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination Controls */}
            {totalPages > 1 && (
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderTop: "1px solid var(--border-muted)", paddingTop: "1rem", marginTop: "0.5rem" }}>
                <span style={{ fontSize: "0.825rem", color: "var(--text-muted)" }}>
                  Showing page <strong>{currentPage}</strong> of <strong>{totalPages}</strong> ({totalCount} total operators)
                </span>
                
                <div style={{ display: "flex", gap: "0.5rem" }}>
                  <button
                    onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))}
                    disabled={currentPage === 1}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      width: "36px",
                      height: "36px",
                      borderRadius: "8px",
                      border: "1px solid var(--border-muted)",
                      background: "var(--bg-card)",
                      color: "var(--text-main)",
                      cursor: currentPage === 1 ? "not-allowed" : "pointer",
                      opacity: currentPage === 1 ? 0.5 : 1,
                    }}
                  >
                    <ChevronLeft size={16} />
                  </button>
                  <button
                    onClick={() => setCurrentPage((prev) => Math.min(prev + 1, totalPages))}
                    disabled={currentPage === totalPages}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      width: "36px",
                      height: "36px",
                      borderRadius: "8px",
                      border: "1px solid var(--border-muted)",
                      background: "var(--bg-card)",
                      color: "var(--text-main)",
                      cursor: currentPage === totalPages ? "not-allowed" : "pointer",
                      opacity: currentPage === totalPages ? 0.5 : 1,
                    }}
                  >
                    <ChevronRight size={16} />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN: LOGIN HISTORY & AUDIT LOGS */}
        <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
          
          {/* Recent Login History */}
          <div className="glass-panel" style={{ padding: "1.5rem", display: "flex", flexDirection: "column", gap: "1rem" }}>
            <h2 style={{ fontSize: "1.05rem", fontWeight: 700, display: "flex", alignItems: "center", gap: "0.5rem" }}>
              <Clock size={16} style={{ color: "var(--primary)" }} />
              <span>Recent Login History</span>
            </h2>
            
            <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
              {loginLogs.slice(0, 5).map((log) => (
                <div key={log.id} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", paddingBottom: "0.5rem", borderBottom: "1px solid var(--border-muted)" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                    <div style={{ width: "28px", height: "28px", borderRadius: "50%", background: "var(--color-success-bg)", color: "var(--color-success)", display: "flex", alignItems: "center", justifyItems: "center", justifyContent: "center" }}>
                      <UserCheck size={14} />
                    </div>
                    <div style={{ display: "flex", flexDirection: "column" }}>
                      <span style={{ fontSize: "0.8rem", fontWeight: 600 }}>{log.user ? `${log.user.firstName} ${log.user.lastName.charAt(0)}.` : "System"}</span>
                      <span style={{ fontSize: "0.7rem", color: "var(--text-muted)" }}>IP: {log.ipAddress || "unknown"}</span>
                    </div>
                  </div>
                  <span style={{ fontSize: "0.725rem", color: "var(--text-muted)" }}>{formatDateTime(log.createdAt)}</span>
                </div>
              ))}
              {loginLogs.length === 0 && (
                <div style={{ fontSize: "0.8rem", color: "var(--text-muted)", textAlign: "center", padding: "1rem 0" }}>No login records logged.</div>
              )}
            </div>
          </div>

          {/* Access & RBAC Audit Trail */}
          <div className="glass-panel" style={{ padding: "1.5rem", display: "flex", flexDirection: "column", gap: "1rem" }}>
            <h2 style={{ fontSize: "1.05rem", fontWeight: 700, display: "flex", alignItems: "center", gap: "0.5rem" }}>
              <Shield size={16} style={{ color: "var(--color-warning)" }} />
              <span>Access & RBAC Audit Trail</span>
            </h2>

            <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem", position: "relative", paddingLeft: "1.25rem", marginTop: "0.5rem" }}>
              <div style={{ position: "absolute", top: "5px", bottom: "5px", left: "4px", width: "2px", backgroundColor: "var(--border-muted)" }} />

              {auditLogs.slice(0, 6).map((log) => {
                let actionText = "";
                let markerColor = "var(--primary)";

                if (log.action === "USER_LOGIN") {
                  actionText = "Logged In";
                  markerColor = "var(--color-success)";
                } else if (log.action === "USER_LOGOUT") {
                  actionText = "Logged Out";
                  markerColor = "var(--text-muted)";
                } else if (log.action === "PASSWORD_RESET") {
                  actionText = "Requested Password Reset";
                  markerColor = "var(--color-warning)";
                } else if (log.action === "ROLE_CHANGE") {
                  const oldR = log.oldValues?.roleName || "none";
                  const newR = log.newValues?.roleName || "none";
                  actionText = `Changed role from ${oldR} to ${newR}`;
                  markerColor = "var(--color-danger)";
                } else if (log.action === "USER_STATUS_CHANGE") {
                  const oldS = log.oldValues?.status || "none";
                  const newS = log.newValues?.status || "none";
                  actionText = `Account status updated from ${oldS} to ${newS}`;
                  markerColor = "var(--color-danger)";
                } else if (log.action === "USER_CREATION") {
                  actionText = `Operator profile created (${log.newValues?.assignedRole})`;
                  markerColor = "var(--color-success)";
                } else if (log.action === "FAILED_LOGIN_ATTEMPT") {
                  actionText = `Failed login attempt: ${log.newValues?.reason || "invalid credentials"}`;
                  markerColor = "var(--color-danger)";
                } else if (log.action === "UNAUTHORIZED_ACCESS_ATTEMPT") {
                  actionText = `Unauthorized access blocked (Role: ${log.newValues?.role || "none"})`;
                  markerColor = "var(--color-danger)";
                } else if (log.action === "SESSION_EXPIRY") {
                  actionText = "Cookie session expired";
                  markerColor = "var(--color-warning)";
                } else {
                  actionText = log.action.replace("_", " ");
                }

                return (
                  <div key={log.id} style={{ position: "relative", display: "flex", flexDirection: "column", gap: "0.15rem" }}>
                    <div style={{
                      position: "absolute",
                      left: "-25px",
                      top: "2px",
                      width: "12px",
                      height: "12px",
                      borderRadius: "50%",
                      backgroundColor: "var(--bg-card)",
                      border: `2px solid ${markerColor}`,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      zIndex: 1
                    }} />

                    <span style={{ fontSize: "0.8rem", fontWeight: 600 }}>
                      {log.user ? `${log.user.firstName} ${log.user.lastName}` : "System / Guest"}
                    </span>
                    <span style={{ fontSize: "0.75rem", color: "var(--text-muted)", lineHeight: 1.3 }}>{actionText}</span>
                    <span style={{ fontSize: "0.675rem", color: "var(--text-muted)", display: "flex", alignItems: "center", gap: "0.25rem", marginTop: "0.15rem" }}>
                      <Calendar size={10} />
                      <span>{formatDateTime(log.createdAt)}</span>
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

        </div>

      </div>

      {/* DYNAMIC CONFIRMATION DIALOG MODAL (Glassmorphism design) */}
      {pendingChange && (
        <div style={{
          position: "fixed",
          top: 0,
          left: 0,
          width: "100vw",
          height: "100vh",
          background: "rgba(8, 12, 20, 0.4)",
          backdropFilter: "blur(8px)",
          WebkitBackdropFilter: "blur(8px)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          zIndex: 9999,
          animation: "fadeIn 0.2s ease"
        }}>
          <div className="glass-panel" style={{
            width: "90%",
            maxWidth: "450px",
            padding: "2rem",
            display: "flex",
            flexDirection: "column",
            gap: "1.5rem",
            boxShadow: "var(--shadow-lg), 0 20px 40px -10px rgba(0,0,0,0.3)"
          }}>
            <div style={{ display: "flex", alignItems: "flex-start", gap: "1rem" }}>
              <div style={{
                width: "42px",
                height: "42px",
                borderRadius: "50%",
                background: "var(--color-danger-bg)",
                color: "var(--color-danger)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0
              }}>
                <AlertTriangle size={22} />
              </div>
              <div>
                <h3 style={{ fontSize: "1.1rem", fontWeight: 700, margin: 0 }}>Confirm Role Change</h3>
                <p style={{ color: "var(--text-muted)", fontSize: "0.875rem", marginTop: "0.5rem", lineHeight: 1.5 }}>
                  Are you sure you want to change <strong>{pendingChange.userName}</strong>'s role from <strong>{pendingChange.oldRole}</strong> to <strong>{pendingChange.newRole}</strong>?
                </p>
                <p style={{ color: "var(--color-danger)", fontSize: "0.75rem", fontWeight: 600, marginTop: "0.5rem" }}>
                  This will change their platform permissions and route access immediately.
                </p>
              </div>
            </div>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.75rem" }}>
              <button
                onClick={() => {
                  setPendingChange(null);
                  fetchData(); // Reset select dropdown visual value
                }}
                style={{
                  padding: "0.6rem 1.2rem",
                  background: "transparent",
                  border: "1px solid var(--border-muted)",
                  color: "var(--text-main)",
                  borderRadius: "8px",
                  fontSize: "0.85rem",
                  fontWeight: 600,
                  cursor: "pointer",
                  transition: "all 0.15s"
                }}
                onMouseEnter={(e) => (e.currentTarget.style.background = "var(--border-muted)")}
                onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
              >
                Cancel
              </button>
              <button
                onClick={confirmRoleChange}
                style={{
                  padding: "0.6rem 1.2rem",
                  background: "linear-gradient(135deg, var(--color-danger) 0%, #dc2626 100%)",
                  border: "none",
                  color: "#ffffff",
                  borderRadius: "8px",
                  fontSize: "0.85rem",
                  fontWeight: 600,
                  cursor: "pointer",
                  boxShadow: "0 4px 12px rgba(220, 38, 38, 0.2)",
                  transition: "all 0.15s"
                }}
                onMouseEnter={(e) => (e.currentTarget.style.transform = "translateY(-1px)")}
                onMouseLeave={(e) => (e.currentTarget.style.transform = "translateY(0)")}
              >
                Reassign Role
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
