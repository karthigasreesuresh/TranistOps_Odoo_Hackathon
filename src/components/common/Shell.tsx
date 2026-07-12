"use client";

import React, { useState, useEffect, useRef } from "react";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import {
  LayoutDashboard,
  Truck,
  Users,
  Route,
  Wrench,
  DollarSign,
  BarChart3,
  Settings,
  Bell,
  Sun,
  Moon,
  ChevronLeft,
  ChevronRight,
  Search,
  LogOut,
  Plus,
  Terminal,
  FileText,
  AlertTriangle,
  FolderOpen,
  Shield
} from "lucide-react";
import { useTheme } from "@/context/ThemeContext";
import { useToast } from "@/context/ToastContext";
import styles from "./Shell.module.css";

interface UserInfo {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: string;
}

interface NotificationItem {
  id: string;
  title: string;
  message: string;
  type: "system" | "reminder" | "alert";
  isRead: boolean;
  createdAt: Date;
}

export default function Shell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { theme, toggleTheme } = useTheme();
  const { showToast } = useToast();

  const [currentUser, setCurrentUser] = useState<UserInfo | null>(null);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isNotificationOpen, setIsNotificationOpen] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [isFabOpen, setIsFabOpen] = useState(false);
  const [paletteQuery, setPaletteQuery] = useState("");
  const [selectedPaletteIndex, setSelectedPaletteIndex] = useState(0);

  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  // Fetch notifications dynamically
  useEffect(() => {
    const loadNotifications = async () => {
      try {
        const res = await fetch("/api/notifications");
        if (res.ok) {
          const data = await res.json();
          const mapped = data.notifications.map((n: any) => ({
            ...n,
            createdAt: new Date(n.createdAt)
          }));
          setNotifications(mapped);
        }
      } catch (err) {
        console.error("Failed to retrieve system notifications:", err);
      }
    };

    loadNotifications();
    const intervalId = setInterval(loadNotifications, 60000);
    return () => clearInterval(intervalId);
  }, []);

  const paletteInputRef = useRef<HTMLInputElement>(null);
  const notificationRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  // Fetch active user session on mount
  useEffect(() => {
    const fetchSession = async () => {
      try {
        const res = await fetch("/api/auth/me");
        if (res.ok) {
          const data = await res.json();
          setCurrentUser(data.user);
        } else {
          // Unauthenticated, redirect
          router.push("/login");
        }
      } catch (err) {
        console.error("Error fetching user session:", err);
        router.push("/login");
      }
    };
    fetchSession();
  }, [router]);

  // Click outside handlers for notification and profile dropdowns
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (notificationRef.current && !notificationRef.current.contains(event.target as Node)) {
        setIsNotificationOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(event.target as Node)) {
        setIsProfileOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Keyboard shortcut Ctrl + K listener for Command Palette
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setIsCommandPaletteOpen((prev) => !prev);
      }
      if (e.key === "Escape") {
        setIsCommandPaletteOpen(false);
        setIsFabOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  // Focus palette input when opened
  useEffect(() => {
    if (isCommandPaletteOpen) {
      setTimeout(() => {
        paletteInputRef.current?.focus();
      }, 50);
      setPaletteQuery("");
      setSelectedPaletteIndex(0);
    }
  }, [isCommandPaletteOpen]);

  const handleLogout = async () => {
    try {
      const res = await fetch("/api/auth/logout", { method: "POST" });
      if (res.ok) {
        showToast("Logged out successfully.", "success");
        router.push("/login");
        router.refresh();
      } else {
        showToast("Logout failed.", "error");
      }
    } catch (err) {
      showToast("Network error during logout.", "error");
    }
  };

  const markAllNotificationsRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    showToast("All notifications marked as read.", "success");
  };

  // Nav menu links definition
  const menuItems = [
    { name: "Dashboard", path: "/dashboard", icon: <LayoutDashboard size={20} /> },
    { name: "Vehicle Registry", path: "/dashboard/fleet", icon: <Truck size={20} />, roles: ["FLEET_MANAGER"] },
    { name: "Driver Registry", path: "/dashboard/drivers", icon: <Users size={20} />, roles: ["FLEET_MANAGER", "SAFETY_OFFICER"] },
    { name: "Trip Management", path: "/dashboard/trips", icon: <Route size={20} />, roles: ["FLEET_MANAGER", "DISPATCHER"] },
    { name: "Maintenance", path: "/dashboard/maintenance", icon: <Wrench size={20} />, roles: ["FLEET_MANAGER"] },
    { name: "Fuel & Expenses", path: "/dashboard/expenses", icon: <DollarSign size={20} />, roles: ["FLEET_MANAGER", "FINANCIAL_ANALYST"] },
    { name: "Reports & Analytics", path: "/dashboard/analytics", icon: <BarChart3 size={20} />, roles: ["FLEET_MANAGER", "FINANCIAL_ANALYST", "SAFETY_OFFICER"] },
    { name: "User Management", path: "/dashboard/users", icon: <Users size={20} />, roles: ["FLEET_MANAGER"] },
    { name: "Roles & Permissions", path: "/dashboard/roles", icon: <Shield size={20} />, roles: ["FLEET_MANAGER"] },
    { name: "Settings", path: "/dashboard/settings", icon: <Settings size={20} />, roles: ["FLEET_MANAGER"] },
  ];

  // Command palette options list
  const paletteCommands = [
    { name: "Go to Dashboard", category: "Navigation", icon: <LayoutDashboard size={18} />, action: () => router.push("/dashboard") },
    { name: "View Vehicle Registry", category: "Navigation", icon: <Truck size={18} />, action: () => router.push("/dashboard/fleet") },
    { name: "Manage Drivers", category: "Navigation", icon: <Users size={18} />, action: () => router.push("/dashboard/drivers") },
    { name: "Schedule New Trip", category: "Operations", icon: <Route size={18} />, action: () => router.push("/dashboard/trips?action=new") },
    { name: "Record Maintenance", category: "Fleet", icon: <Wrench size={18} />, action: () => router.push("/dashboard/maintenance?action=new") },
    { name: "Log Fuel Purchase", category: "Expenses", icon: <DollarSign size={18} />, action: () => router.push("/dashboard/expenses?action=fuel") },
    { name: "View Analytics", category: "Reports", icon: <BarChart3 size={18} />, action: () => router.push("/dashboard/analytics") },
    { name: "Logout operator session", category: "System", icon: <LogOut size={18} />, action: handleLogout },
  ];

  // Filter commands for search and user role permissions
  const filteredCommands = paletteCommands
    .filter((cmd) => {
      if (cmd.name === "View Vehicle Registry" || cmd.name === "Record Maintenance") {
        return currentUser?.role === "FLEET_MANAGER";
      }
      if (cmd.name === "Manage Drivers") {
        return currentUser?.role === "FLEET_MANAGER" || currentUser?.role === "SAFETY_OFFICER";
      }
      if (cmd.name === "Schedule New Trip") {
        return currentUser?.role === "FLEET_MANAGER" || currentUser?.role === "DISPATCHER";
      }
      if (cmd.name === "Log Fuel Purchase") {
        return currentUser?.role === "FLEET_MANAGER" || currentUser?.role === "FINANCIAL_ANALYST";
      }
      if (cmd.name === "View Analytics") {
        return currentUser?.role === "FLEET_MANAGER" || currentUser?.role === "FINANCIAL_ANALYST" || currentUser?.role === "SAFETY_OFFICER";
      }
      return true;
    })
    .filter((cmd) =>
      cmd.name.toLowerCase().includes(paletteQuery.toLowerCase()) ||
      cmd.category.toLowerCase().includes(paletteQuery.toLowerCase())
    );

  // Command Palette execution
  const executePaletteCommand = (cmd: typeof paletteCommands[0]) => {
    cmd.action();
    setIsCommandPaletteOpen(false);
  };

  // Keyboard navigation inside Command Palette
  const handlePaletteKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedPaletteIndex((prev) => (prev + 1) % filteredCommands.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedPaletteIndex((prev) => (prev - 1 + filteredCommands.length) % filteredCommands.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (filteredCommands[selectedPaletteIndex]) {
        executePaletteCommand(filteredCommands[selectedPaletteIndex]);
      }
    }
  };

  // Generate breadcrumbs from URL
  const generateBreadcrumbs = () => {
    const paths = pathname.split("/").filter((x) => x);
    return paths.map((p, index) => {
      const href = "/" + paths.slice(0, index + 1).join("/");
      const label = p.charAt(0).toUpperCase() + p.slice(1).replace("-", " ");
      const isLast = index === paths.length - 1;

      return (
        <React.Fragment key={href}>
          {index > 0 && <span style={{ margin: "0 4px" }}>/</span>}
          {isLast ? (
            <span className={styles.breadcrumbActive}>{label}</span>
          ) : (
            <Link href={href} className={styles.breadcrumbLink}>
              {label}
            </Link>
          )}
        </React.Fragment>
      );
    });
  };

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  if (!currentUser) {
    // Show a loading skeleton or blank while auth state loads
    return (
      <div style={{ height: "100vh", display: "flex", alignItems: "center", justifyItems: "center", justifyContent: "center", background: "var(--bg-app)" }}>
        <div className={styles.spinner} style={{ borderColor: "var(--primary) transparent transparent transparent", width: "40px", height: "40px" }} />
      </div>
    );
  }

  return (
    <div className={styles.shellContainer}>
      {/* 1. COLLAPSIBLE SIDEBAR */}
      <aside className={`${styles.sidebar} ${isSidebarCollapsed ? styles.sidebarCollapsed : ""}`}>
        <div className={styles.sidebarHeader}>
          <div className={styles.sidebarLogo}>
            <FolderOpen size={22} />
          </div>
          {!isSidebarCollapsed && <span className={styles.sidebarTitle}>TransitOps</span>}
        </div>

        <ul className={styles.sidebarMenu}>
          {menuItems
            .filter((item) => !item.roles || item.roles.includes(currentUser.role))
            .map((item) => {
              const isActive = pathname === item.path || pathname.startsWith(item.path + "/");
              return (
                <li key={item.name}>
                  <Link
                    href={item.path}
                    className={`${styles.sidebarItem} ${isActive ? styles.sidebarActive : ""}`}
                    title={isSidebarCollapsed ? item.name : undefined}
                  >
                    {item.icon}
                    {!isSidebarCollapsed && <span>{item.name}</span>}
                  </Link>
                </li>
              );
            })}
        </ul>

        <div className={styles.sidebarFooter}>
          {!isSidebarCollapsed && (
            <div className={styles.userBadge}>
              <div className={styles.avatar}>
                {currentUser.firstName.charAt(0)}
                {currentUser.lastName.charAt(0)}
              </div>
              <div className={styles.userInfo}>
                <span className={styles.userName}>
                  {currentUser.firstName} {currentUser.lastName.charAt(0)}.
                </span>
                <div>
                  <span className={`${styles.roleBadge} ${styles["badge" + currentUser.role.replace(/\s+/g, "")]}`}>
                    {currentUser.role}
                  </span>
                </div>
              </div>
            </div>
          )}
          <button
            className={styles.collapseBtn}
            onClick={() => setIsSidebarCollapsed((prev) => !prev)}
            title={isSidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {isSidebarCollapsed ? <ChevronRight size={20} /> : <ChevronLeft size={20} />}
          </button>
        </div>
      </aside>

      {/* 2. MAIN LAYOUT AND HEADER */}
      <div className={styles.mainLayout}>
        <header className={styles.navbar}>
          <div className={styles.navLeft}>
            <div className={styles.breadcrumbs}>{generateBreadcrumbs()}</div>
          </div>

          <div className={styles.navRight}>
            {/* Global Search trigger for command palette */}
            <div className={styles.searchBar} onClick={() => setIsCommandPaletteOpen(true)}>
              <Search size={16} />
              <span className={styles.searchText}>Quick search commands...</span>
              <kbd className={styles.searchHotkey}>Ctrl + K</kbd>
            </div>

            {/* Light / Dark Mode Toggle */}
            <button className={styles.iconBtn} onClick={toggleTheme} title="Toggle theme mode">
              {theme === "light" ? <Moon size={20} /> : <Sun size={20} />}
            </button>

            {/* Notifications panel trigger */}
            <div style={{ position: "relative" }} ref={notificationRef}>
              <button
                className={styles.iconBtn}
                onClick={() => setIsNotificationOpen((prev) => !prev)}
                title="Notifications Alerts"
              >
                <Bell size={20} />
                {unreadCount > 0 && <span className={styles.badge}>{unreadCount}</span>}
              </button>

              {isNotificationOpen && (
                <div className={styles.notificationPanel}>
                  <div className={styles.panelHeader}>
                    <span className={styles.panelTitle}>Operations Alerts</span>
                    {unreadCount > 0 && (
                      <button className={styles.markAllRead} onClick={markAllNotificationsRead}>
                        Mark all as read
                      </button>
                    )}
                  </div>
                  <div className={styles.panelBody}>
                    {notifications.length === 0 ? (
                      <div className={styles.emptyNotifications}>No active operational logs.</div>
                    ) : (
                      notifications.map((notif) => (
                        <div
                          key={notif.id}
                          className={`${styles.notificationItem} ${!notif.isRead ? styles.unreadItem : ""}`}
                          onClick={() => {
                            setNotifications((prev) =>
                              prev.map((n) => (n.id === notif.id ? { ...n, isRead: true } : n))
                            );
                            showToast(`Inspecting: ${notif.title}`, "info");
                          }}
                        >
                          <div
                            className={`${styles.notificationIcon} ${
                              notif.type === "alert"
                                ? styles.iconAlert
                                : notif.type === "reminder"
                                ? styles.iconReminder
                                : styles.iconSystem
                            }`}
                          >
                            {notif.type === "alert" ? (
                              <AlertTriangle size={16} />
                            ) : notif.type === "reminder" ? (
                              <AlertTriangle size={16} />
                            ) : (
                              <FileText size={16} />
                            )}
                          </div>
                          <div className={styles.notificationContent}>
                            <span className={styles.notificationText}>{notif.message}</span>
                            <span className={styles.notificationTime}>
                              {new Date(notif.createdAt).toLocaleDateString([], { month: "short", day: "numeric" })} at{" "}
                              {new Date(notif.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                            </span>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Profile Dropdown */}
            <div style={{ position: "relative" }} ref={profileRef}>
              <button
                className={styles.iconBtn}
                onClick={() => setIsProfileOpen((prev) => !prev)}
                style={{ border: "1px solid var(--border-muted)" }}
                title="User profile menu"
              >
                <div className={styles.avatar} style={{ width: "32px", height: "32px", fontSize: "0.8rem" }}>
                  {currentUser.firstName.charAt(0)}
                  {currentUser.lastName.charAt(0)}
                </div>
              </button>

              {isProfileOpen && (
                <div className={styles.profileDropdown}>
                  <div className={styles.profileHeader}>
                    <span className={styles.profileName}>
                      {currentUser.firstName} {currentUser.lastName}
                    </span>
                    <span className={styles.profileEmail}>{currentUser.email}</span>
                  </div>
                  <Link href="/dashboard/settings" className={styles.dropdownItem} onClick={() => setIsProfileOpen(false)}>
                    <Settings size={16} />
                    <span>Account Settings</span>
                  </Link>
                  <button className={`${styles.dropdownItem} ${styles.logoutItem}`} onClick={handleLogout}>
                    <LogOut size={16} />
                    <span>Sign Out</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* 3. SCROLLABLE CONTENT AREA */}
        <main className={styles.contentArea}>{children}</main>
      </div>

      {/* 4. COMMAND PALETTE (Ctrl + K) MODAL */}
      {isCommandPaletteOpen && (
        <div className={styles.commandPaletteOverlay} onClick={() => setIsCommandPaletteOpen(false)}>
          <div className={styles.commandPalette} onClick={(e) => e.stopPropagation()}>
            <div className={styles.paletteSearchWrapper}>
              <Search size={18} style={{ color: "var(--text-muted)" }} />
              <input
                ref={paletteInputRef}
                type="text"
                className={styles.paletteInput}
                placeholder="Search commands (e.g. Schedule trip, View vehicles)..."
                value={paletteQuery}
                onChange={(e) => {
                  setPaletteQuery(e.target.value);
                  setSelectedPaletteIndex(0);
                }}
                onKeyDown={handlePaletteKeyDown}
              />
            </div>
            <ul className={styles.paletteList}>
              {filteredCommands.length === 0 ? (
                <li className={styles.emptyNotifications}>No commands found matching "{paletteQuery}"</li>
              ) : (
                filteredCommands.map((cmd, idx) => (
                  <li
                    key={cmd.name}
                    className={`${styles.paletteItem} ${idx === selectedPaletteIndex ? styles.paletteItemSelected : ""}`}
                    onClick={() => executePaletteCommand(cmd)}
                    onMouseEnter={() => setSelectedPaletteIndex(idx)}
                  >
                    <div className={styles.paletteItemLeft}>
                      {cmd.icon}
                      <span>{cmd.name}</span>
                    </div>
                    <span className={styles.paletteCategory}>{cmd.category}</span>
                  </li>
                ))
              )}
            </ul>
            <div className={styles.paletteFooter}>
              <div className={styles.paletteKeys}>
                <span>Navigate</span>
                <kbd className={styles.paletteKey}>↑</kbd>
                <kbd className={styles.paletteKey}>↓</kbd>
                <span>Select</span>
                <kbd className={styles.paletteKey}>Enter</kbd>
              </div>
              <div>ESC to close</div>
            </div>
          </div>
        </div>
      )}

      {/* 5. FLOATING QUICK ACTIONS MENU (FAB) */}
      <div className={styles.floatingContainer}>
        {isFabOpen && (
          <div className={styles.fabMenu}>
            <div
              className={styles.fabMenuItem}
              onClick={() => {
                setIsFabOpen(false);
                router.push("/dashboard/trips?action=new");
              }}
            >
              <Route size={16} />
              <span>Create Dispatch Trip</span>
            </div>
            <div
              className={styles.fabMenuItem}
              onClick={() => {
                setIsFabOpen(false);
                router.push("/dashboard/expenses?action=fuel");
              }}
            >
              <DollarSign size={16} />
              <span>Log Fuel Receipt</span>
            </div>
            <div
              className={styles.fabMenuItem}
              onClick={() => {
                setIsFabOpen(false);
                router.push("/dashboard/maintenance?action=new");
              }}
            >
              <Wrench size={16} />
              <span>Log Servicing Ticket</span>
            </div>
          </div>
        )}
        <button
          className={`${styles.fab} ${isFabOpen ? styles.fabActive : ""}`}
          onClick={() => setIsFabOpen((prev) => !prev)}
          title="Quick Actions Menu"
        >
          <Plus size={26} />
        </button>
      </div>
    </div>
  );
}
