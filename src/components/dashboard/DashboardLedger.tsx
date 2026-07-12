"use client";

import React, { useState } from "react";
import { Route, Wrench, ShieldAlert, DollarSign, Search, ChevronLeft, ChevronRight, ArrowUpDown } from "lucide-react";

interface Driver {
  id: string;
  name: string;
  licenseNumber: string;
  licenseCategory: string;
  licenseExpiryDate: string;
}

interface Vehicle {
  id: string;
  name: string;
  registrationNumber: string;
  type: string;
  status: string;
}

interface Trip {
  id: string;
  tripNumber: string;
  originAddress: string;
  destinationAddress: string;
  status: string;
  estimatedDistanceKm: number;
  cargoType: string;
  cargoWeight: number;
  createdAt: string;
  driver: Driver;
  vehicle: Vehicle;
}

interface Expense {
  id: string;
  category: string;
  amount: number;
  date: string;
  description: string;
  status: string;
  driver: Driver;
}

interface LedgerProps {
  trips: any[];
  vehiclesInShop: any[];
  expiringDrivers: any[];
  expenses: any[];
}

type TabType = "trips" | "maintenance" | "licenses" | "expenses";

export default function DashboardLedger({
  trips = [],
  vehiclesInShop = [],
  expiringDrivers = [],
  expenses = []
}: LedgerProps) {
  const [activeTab, setActiveTab] = useState<TabType>("trips");
  
  // Filtering & Pagination State
  const [search, setSearch] = useState("");
  const [sortField, setSortField] = useState<string>("");
  const [sortAsc, setSortAsc] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const [colFilter, setColFilter] = useState("");

  const rowsPerPage = 5;

  const handleTabChange = (tab: TabType) => {
    setActiveTab(tab);
    setSearch("");
    setSortField("");
    setColFilter("");
    setCurrentPage(1);
  };

  const handleSort = (field: string) => {
    if (sortField === field) {
      setSortAsc(!sortAsc);
    } else {
      setSortField(field);
      setSortAsc(true);
    }
    setCurrentPage(1);
  };

  // Helper to safely extract nested values for sorting
  const getNestedValue = (obj: any, path: string): any => {
    return path.split(".").reduce((acc, part) => acc && acc[part], obj);
  };

  // 1. FILTER & SORT: TRIPS
  const getFilteredTrips = () => {
    let result = [...trips];
    if (search) {
      const q = search.toLowerCase();
      result = result.filter(
        (t) =>
          t.tripNumber.toLowerCase().includes(q) ||
          t.cargoType.toLowerCase().includes(q) ||
          t.driver?.name.toLowerCase().includes(q) ||
          t.vehicle?.name.toLowerCase().includes(q)
      );
    }
    if (colFilter) {
      result = result.filter((t) => t.status === colFilter);
    }
    if (sortField) {
      result.sort((a, b) => {
        const valA = getNestedValue(a, sortField);
        const valB = getNestedValue(b, sortField);
        if (valA < valB) return sortAsc ? -1 : 1;
        if (valA > valB) return sortAsc ? 1 : -1;
        return 0;
      });
    }
    return result;
  };

  // 2. FILTER & SORT: MAINTENANCE
  const getFilteredMaintenance = () => {
    let result = [...vehiclesInShop];
    if (search) {
      const q = search.toLowerCase();
      result = result.filter(
        (v) =>
          v.name.toLowerCase().includes(q) ||
          v.registrationNumber.toLowerCase().includes(q) ||
          v.type.toLowerCase().includes(q)
      );
    }
    if (colFilter) {
      result = result.filter((v) => v.type === colFilter);
    }
    if (sortField) {
      result.sort((a, b) => {
        const valA = a[sortField];
        const valB = b[sortField];
        if (valA < valB) return sortAsc ? -1 : 1;
        if (valA > valB) return sortAsc ? 1 : -1;
        return 0;
      });
    }
    return result;
  };

  // 3. FILTER & SORT: LICENSES
  const getFilteredLicenses = () => {
    let result = [...expiringDrivers];
    if (search) {
      const q = search.toLowerCase();
      result = result.filter(
        (d) =>
          d.name.toLowerCase().includes(q) ||
          d.licenseNumber.toLowerCase().includes(q) ||
          d.licenseCategory.toLowerCase().includes(q)
      );
    }
    if (colFilter) {
      result = result.filter((d) => d.licenseCategory === colFilter);
    }
    if (sortField) {
      result.sort((a, b) => {
        const valA = sortField.includes("Date") ? new Date(a[sortField]).getTime() : a[sortField];
        const valB = sortField.includes("Date") ? new Date(b[sortField]).getTime() : b[sortField];
        if (valA < valB) return sortAsc ? -1 : 1;
        if (valA > valB) return sortAsc ? 1 : -1;
        return 0;
      });
    }
    return result;
  };

  // 4. FILTER & SORT: EXPENSES
  const getFilteredExpenses = () => {
    let result = [...expenses];
    if (search) {
      const q = search.toLowerCase();
      result = result.filter(
        (e) =>
          e.description.toLowerCase().includes(q) ||
          e.category.toLowerCase().includes(q) ||
          e.driver?.name.toLowerCase().includes(q)
      );
    }
    if (colFilter) {
      result = result.filter((e) => e.category === colFilter);
    }
    if (sortField) {
      result.sort((a, b) => {
        const valA = a[sortField];
        const valB = b[sortField];
        if (valA < valB) return sortAsc ? -1 : 1;
        if (valA > valB) return sortAsc ? 1 : -1;
        return 0;
      });
    }
    return result;
  };

  // Determine active rows
  let activeRows: any[] = [];
  if (activeTab === "trips") activeRows = getFilteredTrips();
  if (activeTab === "maintenance") activeRows = getFilteredMaintenance();
  if (activeTab === "licenses") activeRows = getFilteredLicenses();
  if (activeTab === "expenses") activeRows = getFilteredExpenses();

  const totalRowsCount = activeRows.length;
  const totalPagesCount = Math.ceil(totalRowsCount / rowsPerPage) || 1;
  const paginatedRows = activeRows.slice((currentPage - 1) * rowsPerPage, currentPage * rowsPerPage);

  return (
    <div className="glass-panel listCard" style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
      {/* Ledger Header & Tabs */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "1rem", borderBottom: "1px solid var(--border-muted)", paddingBottom: "1rem" }}>
        <div style={{ display: "flex", gap: "0.25rem", flexWrap: "wrap" }}>
          <button
            onClick={() => handleTabChange("trips")}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "0.5rem",
              padding: "0.5rem 1rem",
              borderRadius: "8px",
              border: "none",
              background: activeTab === "trips" ? "rgba(99, 102, 241, 0.15)" : "transparent",
              color: activeTab === "trips" ? "var(--primary)" : "var(--text-muted)",
              fontSize: "0.85rem",
              fontWeight: 600,
              cursor: "pointer",
              transition: "all 0.2s"
            }}
          >
            <Route size={14} />
            <span>Trips Ledger</span>
          </button>
          <button
            onClick={() => handleTabChange("maintenance")}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "0.5rem",
              padding: "0.5rem 1rem",
              borderRadius: "8px",
              border: "none",
              background: activeTab === "maintenance" ? "rgba(245, 158, 11, 0.15)" : "transparent",
              color: activeTab === "maintenance" ? "var(--color-warning)" : "var(--text-muted)",
              fontSize: "0.85rem",
              fontWeight: 600,
              cursor: "pointer",
              transition: "all 0.2s"
            }}
          >
            <Wrench size={14} />
            <span>Vehicles in Shop</span>
          </button>
          <button
            onClick={() => handleTabChange("licenses")}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "0.5rem",
              padding: "0.5rem 1rem",
              borderRadius: "8px",
              border: "none",
              background: activeTab === "licenses" ? "rgba(239, 68, 68, 0.15)" : "transparent",
              color: activeTab === "licenses" ? "var(--color-danger)" : "var(--text-muted)",
              fontSize: "0.85rem",
              fontWeight: 600,
              cursor: "pointer",
              transition: "all 0.2s"
            }}
          >
            <ShieldAlert size={14} />
            <span>Compliances Check</span>
          </button>
          <button
            onClick={() => handleTabChange("expenses")}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "0.5rem",
              padding: "0.5rem 1rem",
              borderRadius: "8px",
              border: "none",
              background: activeTab === "expenses" ? "rgba(14, 165, 233, 0.15)" : "transparent",
              color: activeTab === "expenses" ? "var(--color-info)" : "var(--text-muted)",
              fontSize: "0.85rem",
              fontWeight: 600,
              cursor: "pointer",
              transition: "all 0.2s"
            }}
          >
            <DollarSign size={14} />
            <span>Recent Expenses</span>
          </button>
        </div>

        {/* Tab-local Controls */}
        <div style={{ display: "flex", gap: "0.5rem", alignItems: "center", width: "100%", maxWidth: "360px" }}>
          {/* Ledger Local Search */}
          <div style={{ display: "flex", alignItems: "center", background: "var(--bg-app)", border: "1px solid var(--border-card)", borderRadius: "8px", padding: "0.4rem 0.75rem", gap: "0.5rem", flex: 1 }}>
            <Search size={14} style={{ color: "var(--text-muted)" }} />
            <input
              type="text"
              placeholder="Search table rows..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setCurrentPage(1);
              }}
              style={{ background: "transparent", border: "none", outline: "none", fontSize: "0.8rem", color: "var(--text-main)", width: "100%" }}
            />
          </div>

          {/* Ledger Column Filters */}
          {activeTab === "trips" && (
            <select
              value={colFilter}
              onChange={(e) => { setColFilter(e.target.value); setCurrentPage(1); }}
              style={{ padding: "0.4rem 0.5rem", border: "1px solid var(--border-card)", background: "var(--bg-app)", color: "var(--text-main)", borderRadius: "8px", fontSize: "0.775rem", cursor: "pointer" }}
            >
              <option value="">All Statuses</option>
              <option value="Draft">Draft</option>
              <option value="Dispatched">Dispatched</option>
              <option value="Completed">Completed</option>
            </select>
          )}

          {activeTab === "expenses" && (
            <select
              value={colFilter}
              onChange={(e) => { setColFilter(e.target.value); setCurrentPage(1); }}
              style={{ padding: "0.4rem 0.5rem", border: "1px solid var(--border-card)", background: "var(--bg-app)", color: "var(--text-main)", borderRadius: "8px", fontSize: "0.775rem", cursor: "pointer" }}
            >
              <option value="">All Categories</option>
              <option value="toll">Tolls</option>
              <option value="lodging">Lodging</option>
              <option value="meal">Meals</option>
              <option value="fuel">Fuel</option>
            </select>
          )}
        </div>
      </div>

      {/* RENDER TABLE ELEMENT */}
      <div style={{ overflowX: "auto" }}>
        
        {/* TAB 1: TRIPS */}
        {activeTab === "trips" && (
          <table className="dashboardTable">
            <thead>
              <tr>
                <th style={{ cursor: "pointer" }} onClick={() => handleSort("tripNumber")}>
                  Trip # <ArrowUpDown size={10} style={{ marginLeft: "4px" }} />
                </th>
                <th style={{ cursor: "pointer" }} onClick={() => handleSort("vehicle.name")}>
                  Vehicle <ArrowUpDown size={10} style={{ marginLeft: "4px" }} />
                </th>
                <th style={{ cursor: "pointer" }} onClick={() => handleSort("driver.name")}>
                  Driver <ArrowUpDown size={10} style={{ marginLeft: "4px" }} />
                </th>
                <th style={{ cursor: "pointer" }} onClick={() => handleSort("estimatedDistanceKm")}>
                  Distance <ArrowUpDown size={10} style={{ marginLeft: "4px" }} />
                </th>
                <th style={{ cursor: "pointer" }} onClick={() => handleSort("cargoWeight")}>
                  Weight <ArrowUpDown size={10} style={{ marginLeft: "4px" }} />
                </th>
                <th style={{ cursor: "pointer" }} onClick={() => handleSort("status")}>
                  Status <ArrowUpDown size={10} style={{ marginLeft: "4px" }} />
                </th>
              </tr>
            </thead>
            <tbody>
              {paginatedRows.map((t) => (
                <tr key={t.id}>
                  <td><strong>{t.tripNumber}</strong></td>
                  <td>{t.vehicle?.name}</td>
                  <td>{t.driver?.name}</td>
                  <td>{Number(t.estimatedDistanceKm).toFixed(0)} km</td>
                  <td>{Number(t.cargoWeight).toLocaleString()} kg</td>
                  <td>
                    <span className="statusIndicator">
                      <span className={`dot ${t.status === "Completed" ? "dotActive" : t.status === "Dispatched" ? "dotOnTrip" : "dotDraft"}`} />
                      <span>{t.status}</span>
                    </span>
                  </td>
                </tr>
              ))}
              {paginatedRows.length === 0 && (
                <tr>
                  <td colSpan={6} style={{ textAlign: "center", padding: "2rem", color: "var(--text-muted)" }}>
                    No trips recorded.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}

        {/* TAB 2: VEHICLES IN MAINTENANCE */}
        {activeTab === "maintenance" && (
          <table className="dashboardTable">
            <thead>
              <tr>
                <th style={{ cursor: "pointer" }} onClick={() => handleSort("name")}>
                  Vehicle <ArrowUpDown size={10} style={{ marginLeft: "4px" }} />
                </th>
                <th style={{ cursor: "pointer" }} onClick={() => handleSort("registrationNumber")}>
                  Registration <ArrowUpDown size={10} style={{ marginLeft: "4px" }} />
                </th>
                <th style={{ cursor: "pointer" }} onClick={() => handleSort("type")}>
                  Category Type <ArrowUpDown size={10} style={{ marginLeft: "4px" }} />
                </th>
                <th style={{ cursor: "pointer" }} onClick={() => handleSort("status")}>
                  State <ArrowUpDown size={10} style={{ marginLeft: "4px" }} />
                </th>
              </tr>
            </thead>
            <tbody>
              {paginatedRows.map((v) => (
                <tr key={v.id}>
                  <td><strong>{v.name}</strong></td>
                  <td>{v.registrationNumber}</td>
                  <td>{v.type}</td>
                  <td>
                    <span className="statusIndicator" style={{ backgroundColor: "var(--color-warning-bg)", color: "var(--color-warning)", padding: "0.2rem 0.4rem", borderRadius: "4px", fontSize: "0.725rem", fontWeight: 700 }}>
                      In Shop
                    </span>
                  </td>
                </tr>
              ))}
              {paginatedRows.length === 0 && (
                <tr>
                  <td colSpan={4} style={{ textAlign: "center", padding: "2rem", color: "var(--text-muted)" }}>
                    No vehicles currently in maintenance shop.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}

        {/* TAB 3: EXPIRING LICENSES */}
        {activeTab === "licenses" && (
          <table className="dashboardTable">
            <thead>
              <tr>
                <th style={{ cursor: "pointer" }} onClick={() => handleSort("name")}>
                  Driver <ArrowUpDown size={10} style={{ marginLeft: "4px" }} />
                </th>
                <th style={{ cursor: "pointer" }} onClick={() => handleSort("licenseNumber")}>
                  License # <ArrowUpDown size={10} style={{ marginLeft: "4px" }} />
                </th>
                <th style={{ cursor: "pointer" }} onClick={() => handleSort("licenseCategory")}>
                  Category Type <ArrowUpDown size={10} style={{ marginLeft: "4px" }} />
                </th>
                <th style={{ cursor: "pointer" }} onClick={() => handleSort("licenseExpiryDate")}>
                  Days Remaining <ArrowUpDown size={10} style={{ marginLeft: "4px" }} />
                </th>
              </tr>
            </thead>
            <tbody>
              {paginatedRows.map((d) => {
                const days = Math.ceil((new Date(d.licenseExpiryDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
                return (
                  <tr key={d.id}>
                    <td><strong>{d.name}</strong></td>
                    <td>{d.licenseNumber}</td>
                    <td>{d.licenseCategory}</td>
                    <td>
                      <span style={{ fontWeight: 700, color: days < 30 ? "var(--color-danger)" : "var(--color-warning)" }}>
                        {days} days left ({new Date(d.licenseExpiryDate).toLocaleDateString([], { month: "short", day: "numeric" })})
                      </span>
                    </td>
                  </tr>
                );
              })}
              {paginatedRows.length === 0 && (
                <tr>
                  <td colSpan={4} style={{ textAlign: "center", padding: "2rem", color: "var(--text-muted)" }}>
                    All drivers comply with active license standards.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}

        {/* TAB 4: RECENT EXPENSES */}
        {activeTab === "expenses" && (
          <table className="dashboardTable">
            <thead>
              <tr>
                <th style={{ cursor: "pointer" }} onClick={() => handleSort("driver.name")}>
                  Driver <ArrowUpDown size={10} style={{ marginLeft: "4px" }} />
                </th>
                <th style={{ cursor: "pointer" }} onClick={() => handleSort("category")}>
                  Category <ArrowUpDown size={10} style={{ marginLeft: "4px" }} />
                </th>
                <th style={{ cursor: "pointer" }} onClick={() => handleSort("description")}>
                  Description <ArrowUpDown size={10} style={{ marginLeft: "4px" }} />
                </th>
                <th style={{ cursor: "pointer" }} onClick={() => handleSort("amount")}>
                  Amount <ArrowUpDown size={10} style={{ marginLeft: "4px" }} />
                </th>
                <th style={{ cursor: "pointer" }} onClick={() => handleSort("status")}>
                  Status <ArrowUpDown size={10} style={{ marginLeft: "4px" }} />
                </th>
              </tr>
            </thead>
            <tbody>
              {paginatedRows.map((e) => (
                <tr key={e.id}>
                  <td><strong>{e.driver?.name}</strong></td>
                  <td style={{ textTransform: "capitalize" }}>{e.category}</td>
                  <td>{e.description}</td>
                  <td><strong>${Number(e.amount).toLocaleString(undefined, { minimumFractionDigits: 2 })}</strong></td>
                  <td>
                    <span
                      style={{
                        padding: "0.2rem 0.4rem",
                        borderRadius: "4px",
                        fontSize: "0.725rem",
                        fontWeight: 700,
                        backgroundColor: e.status === "approved" ? "var(--color-success-bg)" : "var(--color-warning-bg)",
                        color: e.status === "approved" ? "var(--color-success)" : "var(--color-warning)",
                        textTransform: "uppercase"
                      }}
                    >
                      {e.status}
                    </span>
                  </td>
                </tr>
              ))}
              {paginatedRows.length === 0 && (
                <tr>
                  <td colSpan={5} style={{ textAlign: "center", padding: "2rem", color: "var(--text-muted)" }}>
                    No expense entries log.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}

      </div>

      {/* Pagination control footer */}
      {totalPagesCount > 1 && (
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderTop: "1px solid var(--border-muted)", paddingTop: "1rem", marginTop: "0.5rem" }}>
          <span style={{ fontSize: "0.8rem", color: "var(--text-muted)" }}>
            Showing page <strong>{currentPage}</strong> of <strong>{totalPagesCount}</strong> ({totalRowsCount} total records)
          </span>
          <div style={{ display: "flex", gap: "0.5rem" }}>
            <button
              onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))}
              disabled={currentPage === 1}
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                width: "32px",
                height: "32px",
                borderRadius: "6px",
                border: "1px solid var(--border-card)",
                background: "var(--bg-card)",
                color: "var(--text-main)",
                cursor: currentPage === 1 ? "not-allowed" : "pointer",
                opacity: currentPage === 1 ? 0.4 : 1
              }}
            >
              <ChevronLeft size={14} />
            </button>
            <button
              onClick={() => setCurrentPage((prev) => Math.min(prev + 1, totalPagesCount))}
              disabled={currentPage === totalPagesCount}
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                width: "32px",
                height: "32px",
                borderRadius: "6px",
                border: "1px solid var(--border-card)",
                background: "var(--bg-card)",
                color: "var(--text-main)",
                cursor: currentPage === totalPagesCount ? "not-allowed" : "pointer",
                opacity: currentPage === totalPagesCount ? 0.4 : 1
              }}
            >
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
