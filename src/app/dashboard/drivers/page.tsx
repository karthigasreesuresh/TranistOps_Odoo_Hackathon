"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  Users,
  Plus,
  Search,
  RefreshCw,
  FileSpreadsheet,
  Download,
  Trash2,
  ChevronLeft,
  ChevronRight,
  X,
  AlertTriangle,
  Upload,
  ExternalLink,
  ChevronDown,
  LayoutGrid,
  List,
  Mail,
  Phone,
  ShieldCheck,
  UserCheck
} from "lucide-react";
import { useToast } from "@/context/ToastContext";
import "./drivers.css";
import "../fleet/fleet.css"; // Reuse general grid resizer and modal styles

interface Driver {
  id: string;
  name: string;
  email: string | null;
  licenseNumber: string;
  licenseCategory: string;
  licenseExpiryDate: string;
  contactNumber: string;
  address: string | null;
  safetyScore: number;
  yearsOfExperience: number;
  status: string;
  createdAt: string;
}

export default function DriversRegistryPage() {
  const { showToast } = useToast();

  // Data & Layout Grid State
  const [drivers, setDrivers] = useState<Driver[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [viewMode, setViewMode] = useState<"table" | "card">("table");

  // Filters & Page Index State
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [sortField, setSortField] = useState("createdAt");
  const [sortOrder, setSortOrder] = useState("desc");
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 8;

  // Resizable Column Widths (in pixels)
  const [colWidths, setColWidths] = useState<any>({
    select: 45,
    name: 150,
    license: 130,
    category: 130,
    expiry: 130,
    phone: 130,
    experience: 100,
    safety: 100,
    status: 110,
    actions: 90
  });

  // Bulk Row Selections
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Drawers and confirmation overlays
  const [isRegisterDrawerOpen, setIsRegisterDrawerOpen] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState<string | null>(null);
  const [isBulkDeleteModalOpen, setIsBulkDeleteModalOpen] = useState(false);

  // CSV Import State
  const [csvString, setCsvString] = useState("");
  const [isImporting, setIsImporting] = useState(false);

  // Single Driver Form Fields
  const [formName, setFormName] = useState("");
  const [formEmail, setFormEmail] = useState("");
  const [formLicense, setFormLicense] = useState("");
  const [formCategory, setFormCategory] = useState("Class A CDL");
  const [formExpiry, setFormExpiry] = useState("");
  const [formPhone, setFormPhone] = useState("");
  const [formAddress, setFormAddress] = useState("");
  const [formExperience, setFormExperience] = useState("0");
  const [formEmergency, setFormEmergency] = useState("");
  const [formStatus, setFormStatus] = useState("Available");
  const [formErrors, setFormErrors] = useState<any>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchDrivers = async () => {
    setIsLoading(true);
    try {
      const params = new URLSearchParams({
        search,
        status: statusFilter,
        category: categoryFilter,
        sort: sortField,
        order: sortOrder,
        page: currentPage.toString(),
        limit: itemsPerPage.toString()
      });

      const res = await fetch(`/api/drivers?${params.toString()}`);
      if (!res.ok) {
        throw new Error("Failed to load driver directory");
      }
      const data = await res.json();
      setDrivers(data.drivers);
      setTotalPages(data.totalPages || 1);
      setTotalCount(data.totalCount || 0);
    } catch (err: any) {
      showToast(err.message || "Error fetching drivers list", "error");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchDrivers();
  }, [search, statusFilter, categoryFilter, sortField, sortOrder, currentPage]);

  // Handle Sort Change
  const handleSort = (field: string) => {
    if (sortField === field) {
      setSortOrder(sortOrder === "asc" ? "desc" : "asc");
    } else {
      setSortField(field);
      setSortOrder("desc");
    }
    setCurrentPage(1);
  };

  // Drag resizer
  const startResize = (e: React.MouseEvent, col: string) => {
    e.preventDefault();
    const startX = e.clientX;
    const startWidth = colWidths[col];

    const handleMouseMove = (moveEvent: MouseEvent) => {
      const newWidth = Math.max(60, startWidth + (moveEvent.clientX - startX));
      setColWidths((prev: any) => ({ ...prev, [col]: newWidth }));
    };

    const handleMouseUp = () => {
      document.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("mouseup", handleMouseUp);
    };

    document.addEventListener("mousemove", handleMouseMove);
    document.addEventListener("mouseup", handleMouseUp);
  };

  // Selections
  const toggleSelectRow = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === drivers.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(drivers.map((d) => d.id));
    }
  };

  // Single Deletion
  const triggerDelete = (id: string) => {
    setIsDeleteModalOpen(id);
  };

  const executeDelete = async () => {
    if (!isDeleteModalOpen) return;
    try {
      const res = await fetch(`/api/drivers/${isDeleteModalOpen}`, {
        method: "DELETE"
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to remove driver profile");
      }
      showToast(data.message || "Driver profile removed successfully", "success");
      setIsDeleteModalOpen(null);
      setSelectedIds([]);
      fetchDrivers();
    } catch (err: any) {
      showToast(err.message || "Failed to delete driver", "error");
    }
  };

  // Bulk Deletion
  const executeBulkDelete = async () => {
    let deletedCount = 0;
    let fallbackHappened = false;
    setIsLoading(true);
    setIsBulkDeleteModalOpen(false);

    try {
      for (const id of selectedIds) {
        const res = await fetch(`/api/drivers/${id}`, { method: "DELETE" });
        const data = await res.json();
        if (res.ok) {
          deletedCount++;
          if (data.fallback) {
            fallbackHappened = true;
          }
        }
      }
      showToast(
        `Processed bulk removal: ${deletedCount} drivers suspended/removed.` +
        (fallbackHappened ? " Some drivers with dispatch logs were suspended rather than deleted." : ""),
        "success"
      );
      setSelectedIds([]);
      fetchDrivers();
    } catch (err) {
      showToast("Error processing bulk deletion", "error");
    } finally {
      setIsLoading(false);
    }
  };

  // CSV Export
  const triggerCsvExport = () => {
    const params = new URLSearchParams({
      search,
      status: statusFilter,
      category: categoryFilter,
      sort: sortField,
      order: sortOrder,
      export: "csv"
    });
    window.open(`/api/drivers?${params.toString()}`, "_blank");
    showToast("Drivers directory exported successfully.", "success");
  };

  // Bulk Export CSV
  const triggerBulkCsvExport = () => {
    if (selectedIds.length === 0) return;
    const selectedDrivers = drivers.filter((d) => selectedIds.includes(d.id));
    let csvContent = "Driver Name,License Number,License Category,Expiry Date,Phone,Email,Experience (years),Address,Safety Score,Status\n";
    selectedDrivers.forEach((d) => {
      const expiryStr = new Date(d.licenseExpiryDate).toISOString().split("T")[0];
      csvContent += `"${d.name}","${d.licenseNumber}","${d.licenseCategory}","${expiryStr}","${d.contactNumber}","${d.email || ""}","${d.yearsOfExperience}","${d.address || ""}",${d.safetyScore},"${d.status}"\n`;
    });

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `bulk_drivers_export_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast(`Exported ${selectedIds.length} selected drivers.`, "success");
  };

  // CSV batch import
  const handleCsvImport = async () => {
    if (!csvString) {
      showToast("Please paste CSV data or select a file.", "error");
      return;
    }
    setIsImporting(true);
    try {
      const res = await fetch("/api/drivers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ csvData: csvString })
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.details) {
          throw new Error(`${data.error}: ${data.details.join(", ")}`);
        }
        throw new Error(data.error || "CSV parsing error");
      }
      showToast(data.message || "CSV batch imported successfully", "success");
      setIsImportModalOpen(false);
      setCsvString("");
      fetchDrivers();
    } catch (err: any) {
      showToast(err.message || "Failed to parse CSV payload", "error");
    } finally {
      setIsImporting(false);
    }
  };

  // Single Driver Form submit
  const handleSingleDriverSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errors: any = {};

    if (!formName) errors.name = "Driver name is required.";
    if (!formLicense) errors.license = "License number is required.";
    else if (!/^[A-Z0-9-]{5,15}$/i.test(formLicense)) errors.license = "Invalid license format.";
    
    if (!formExpiry) errors.expiry = "License expiry date is required.";
    if (!formPhone) errors.phone = "Phone number is required.";

    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      showToast("Please resolve validation check errors.", "error");
      return;
    }

    setFormErrors({});
    setIsSubmitting(true);

    try {
      const res = await fetch("/api/drivers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: formName,
          email: formEmail,
          licenseNumber: formLicense,
          licenseCategory: formCategory,
          licenseExpiryDate: formExpiry,
          contactNumber: formPhone,
          address: formAddress,
          yearsOfExperience: formExperience,
          emergencyContact: formEmergency,
          status: formStatus
        })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Driver registration failed.");

      showToast(`Driver ${formName} registered successfully.`, "success");
      setIsRegisterDrawerOpen(false);

      // Reset
      setFormName("");
      setFormEmail("");
      setFormLicense("");
      setFormExpiry("");
      setFormPhone("");
      setFormAddress("");
      setFormExperience("0");
      setFormEmergency("");
      
      fetchDrivers();
    } catch (err: any) {
      showToast(err.message || "Registration transaction failed", "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  const getStatusColor = (s: string) => {
    if (s === "Available") return "var(--color-success)";
    if (s === "On_Trip" || s === "On Trip") return "var(--primary)";
    if (s === "Off_Duty" || s === "Off Duty") return "var(--text-muted)";
    return "var(--color-danger)";
  };

  return (
    <div className="driversContainer">
      {/* 1. HEADER TITLE OPERATIONS */}
      <div className="driversHeader">
        <div className="driversTitleSection">
          <h1>Driver Directory</h1>
          <p>Manage operator profiles, upload licenses, track safety rankings, and review compliance</p>
        </div>
        <div className="headerActions">
          <div className="toggleViewWrapper">
            <button className={`toggleBtn ${viewMode === "table" ? "toggleBtnActive" : ""}`} onClick={() => setViewMode("table")} title="Table Grid view">
              <List size={14} />
            </button>
            <button className={`toggleBtn ${viewMode === "card" ? "toggleBtnActive" : ""}`} onClick={() => setViewMode("card")} title="Beautiful Cards view">
              <LayoutGrid size={14} />
            </button>
          </div>
          <button className="actionBtn actionBtnSecondary" onClick={() => setIsImportModalOpen(true)}>
            <Upload size={14} />
            <span>Import CSV</span>
          </button>
          <button className="actionBtn actionBtnSecondary" onClick={triggerCsvExport}>
            <Download size={14} />
            <span>Export CSV</span>
          </button>
          <button className="actionBtn actionBtnPrimary" onClick={() => setIsRegisterDrawerOpen(true)}>
            <Plus size={14} />
            <span>Add Driver</span>
          </button>
        </div>
      </div>

      {/* 2. ADVANCED FILTERS PANEL */}
      <div className="glass-panel searchFilterCard">
        <div className="searchFiltersRow">
          <div style={{ display: "flex", alignItems: "center", background: "var(--bg-app)", border: "1px solid var(--border-card)", padding: "0.5rem 0.875rem", borderRadius: "8px", gap: "0.5rem", flex: 1.5, minWidth: "220px" }}>
            <Search size={16} style={{ color: "var(--text-muted)" }} />
            <input
              type="text"
              placeholder="Search by driver name, license, contact details..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setCurrentPage(1);
              }}
              style={{ background: "transparent", border: "none", outline: "none", fontSize: "0.85rem", color: "var(--text-main)", width: "100%" }}
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => { setCategoryFilter(e.target.value); setCurrentPage(1); }}
            style={{ padding: "0.5rem 1rem", borderRadius: "8px", border: "1px solid var(--border-card)", background: "var(--bg-app)", color: "var(--text-main)", fontSize: "0.85rem", cursor: "pointer", minWidth: "160px" }}
          >
            <option value="">All Categories</option>
            <option value="Class A CDL">Class A CDL</option>
            <option value="Class B CDL">Class B CDL</option>
            <option value="Class C CDL">Class C CDL</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => { setStatusFilter(e.target.value); setCurrentPage(1); }}
            style={{ padding: "0.5rem 1rem", borderRadius: "8px", border: "1px solid var(--border-card)", background: "var(--bg-app)", color: "var(--text-main)", fontSize: "0.85rem", cursor: "pointer", minWidth: "160px" }}
          >
            <option value="">All Statuses</option>
            <option value="Available">Available</option>
            <option value="On Trip">On Trip</option>
            <option value="Off Duty">Off Duty</option>
            <option value="Suspended">Suspended</option>
          </select>

          <button onClick={fetchDrivers} style={{ display: "inline-flex", alignItems: "center", justifyItems: "center", padding: "0.5rem", borderRadius: "8px", border: "1px solid var(--border-card)", background: "var(--bg-card)", color: "var(--text-main)", cursor: "pointer" }}>
            <RefreshCw size={14} />
          </button>
        </div>
      </div>

      {/* 3. MULTI-LAYOUT CONTENT */}
      {isLoading ? (
        <div style={{ height: "300px", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <div className="spinner" style={{ borderColor: "var(--primary) transparent transparent transparent" }} />
        </div>
      ) : viewMode === "table" ? (
        
        /* 3.1 TABLE LAYOUT DATA GRID */
        <div className="glass-panel gridCard">
          <div className="gridScrollContainer">
            <table className="enterpriseTable">
              <colgroup>
                <col style={{ width: `${colWidths.select}px` }} />
                <col style={{ width: `${colWidths.name}px` }} />
                <col style={{ width: `${colWidths.license}px` }} />
                <col style={{ width: `${colWidths.category}px` }} />
                <col style={{ width: `${colWidths.expiry}px` }} />
                <col style={{ width: `${colWidths.phone}px` }} />
                <col style={{ width: `${colWidths.experience}px` }} />
                <col style={{ width: `${colWidths.safety}px` }} />
                <col style={{ width: `${colWidths.status}px` }} />
                <col style={{ width: `${colWidths.actions}px` }} />
              </colgroup>
              <thead>
                <tr>
                  <th>
                    <input
                      type="checkbox"
                      checked={selectedIds.length > 0 && selectedIds.length === drivers.length}
                      onChange={toggleSelectAll}
                      style={{ cursor: "pointer" }}
                    />
                  </th>
                  <th>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                      <span onClick={() => handleSort("name")} style={{ cursor: "pointer", display: "flex", alignItems: "center", gap: "0.25rem" }}>
                        Driver Name {sortField === "name" && <ChevronDown size={12} style={{ transform: sortOrder === "asc" ? "rotate(180deg)" : "none" }} />}
                      </span>
                      <div className="columnResizer" onMouseDown={(e) => startResize(e, "name")} />
                    </div>
                  </th>
                  <th>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                      <span onClick={() => handleSort("licenseNumber")} style={{ cursor: "pointer", display: "flex", alignItems: "center", gap: "0.25rem" }}>
                        License # {sortField === "licenseNumber" && <ChevronDown size={12} style={{ transform: sortOrder === "asc" ? "rotate(180deg)" : "none" }} />}
                      </span>
                      <div className="columnResizer" onMouseDown={(e) => startResize(e, "license")} />
                    </div>
                  </th>
                  <th>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                      <span onClick={() => handleSort("licenseCategory")} style={{ cursor: "pointer", display: "flex", alignItems: "center", gap: "0.25rem" }}>
                        Category {sortField === "licenseCategory" && <ChevronDown size={12} style={{ transform: sortOrder === "asc" ? "rotate(180deg)" : "none" }} />}
                      </span>
                      <div className="columnResizer" onMouseDown={(e) => startResize(e, "category")} />
                    </div>
                  </th>
                  <th>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                      <span onClick={() => handleSort("licenseExpiryDate")} style={{ cursor: "pointer", display: "flex", alignItems: "center", gap: "0.25rem" }}>
                        Expiry Date {sortField === "licenseExpiryDate" && <ChevronDown size={12} style={{ transform: sortOrder === "asc" ? "rotate(180deg)" : "none" }} />}
                      </span>
                      <div className="columnResizer" onMouseDown={(e) => startResize(e, "expiry")} />
                    </div>
                  </th>
                  <th>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                      <span onClick={() => handleSort("contactNumber")} style={{ cursor: "pointer", display: "flex", alignItems: "center", gap: "0.25rem" }}>
                        Phone {sortField === "contactNumber" && <ChevronDown size={12} style={{ transform: sortOrder === "asc" ? "rotate(180deg)" : "none" }} />}
                      </span>
                      <div className="columnResizer" onMouseDown={(e) => startResize(e, "phone")} />
                    </div>
                  </th>
                  <th>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                      <span onClick={() => handleSort("yearsOfExperience")} style={{ cursor: "pointer", display: "flex", alignItems: "center", gap: "0.25rem" }}>
                        Exp (yr) {sortField === "yearsOfExperience" && <ChevronDown size={12} style={{ transform: sortOrder === "asc" ? "rotate(180deg)" : "none" }} />}
                      </span>
                      <div className="columnResizer" onMouseDown={(e) => startResize(e, "experience")} />
                    </div>
                  </th>
                  <th>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                      <span onClick={() => handleSort("safetyScore")} style={{ cursor: "pointer", display: "flex", alignItems: "center", gap: "0.25rem" }}>
                        Safety Score {sortField === "safetyScore" && <ChevronDown size={12} style={{ transform: sortOrder === "asc" ? "rotate(180deg)" : "none" }} />}
                      </span>
                      <div className="columnResizer" onMouseDown={(e) => startResize(e, "safety")} />
                    </div>
                  </th>
                  <th>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                      <span onClick={() => handleSort("status")} style={{ cursor: "pointer", display: "flex", alignItems: "center", gap: "0.25rem" }}>
                        Status {sortField === "status" && <ChevronDown size={12} style={{ transform: sortOrder === "asc" ? "rotate(180deg)" : "none" }} />}
                      </span>
                      <div className="columnResizer" onMouseDown={(e) => startResize(e, "status")} />
                    </div>
                  </th>
                  <th>
                    <span>Profile</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {drivers.map((d) => (
                  <tr key={d.id} style={{ backgroundColor: selectedIds.includes(d.id) ? "rgba(99, 102, 241, 0.05)" : "transparent" }}>
                    <td>
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(d.id)}
                        onChange={() => toggleSelectRow(d.id)}
                        style={{ cursor: "pointer" }}
                      />
                    </td>
                    <td>
                      <strong>{d.name}</strong>
                    </td>
                    <td>{d.licenseNumber}</td>
                    <td>{d.licenseCategory}</td>
                    <td>{new Date(d.licenseExpiryDate).toLocaleDateString()}</td>
                    <td>{d.contactNumber}</td>
                    <td>{d.yearsOfExperience} yrs</td>
                    <td>
                      <strong style={{ color: d.safetyScore >= 90 ? "var(--color-success)" : d.safetyScore >= 80 ? "var(--color-warning)" : "var(--color-danger)" }}>
                        {Number(d.safetyScore).toFixed(1)} / 100
                      </strong>
                    </td>
                    <td>
                      <span style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem", padding: "0.2rem 0.5rem", borderRadius: "4px", fontSize: "0.725rem", fontWeight: 700, textTransform: "uppercase", backgroundColor: getStatusColor(d.status) + "20", color: getStatusColor(d.status) }}>
                        <span style={{ width: "6px", height: "6px", borderRadius: "50%", backgroundColor: getStatusColor(d.status) }} />
                        <span>{d.status.replace("_", " ")}</span>
                      </span>
                    </td>
                    <td style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
                      <Link href={`/dashboard/drivers/${d.id}`} style={{ color: "var(--primary)", display: "inline-flex", alignItems: "center", textDecoration: "none" }} title="View Profile">
                        <ExternalLink size={14} />
                      </Link>
                      <button onClick={() => triggerDelete(d.id)} style={{ background: "transparent", border: "none", color: "var(--color-danger)", cursor: "pointer", display: "inline-flex", padding: 0 }} title="Retire/Delete Driver">
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
                {drivers.length === 0 && (
                  <tr>
                    <td colSpan={10} style={{ padding: "4rem 1rem", textAlign: "center" }}>
                      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "1rem", color: "var(--text-muted)" }}>
                        <Users size={48} strokeWidth={1} opacity={0.6} />
                        <strong style={{ fontSize: "1rem", color: "var(--text-main)" }}>No drivers found in registry</strong>
                        <p style={{ fontSize: "0.825rem", maxWidth: "320px", lineHeight: 1.4 }}>
                          Adjust search parameters or upload a CSV file sheet to populate profiles.
                        </p>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Table pagination */}
          {totalPages > 1 && (
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderTop: "1px solid var(--border-muted)", padding: "1rem 1.5rem" }}>
              <span style={{ fontSize: "0.825rem", color: "var(--text-muted)" }}>
                Page <strong>{currentPage}</strong> of <strong>{totalPages}</strong> ({totalCount} total drivers)
              </span>
              <div style={{ display: "flex", gap: "0.5rem" }}>
                <button onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))} disabled={currentPage === 1} className="actionBtn actionBtnSecondary" style={{ padding: "0.4rem 0.75rem", opacity: currentPage === 1 ? 0.4 : 1 }}><ChevronLeft size={14} /></button>
                <button onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages))} disabled={currentPage === totalPages} className="actionBtn actionBtnSecondary" style={{ padding: "0.4rem 0.75rem", opacity: currentPage === totalPages ? 0.4 : 1 }}><ChevronRight size={14} /></button>
              </div>
            </div>
          )}
        </div>
      ) : (
        
        /* 3.2 CARD LAYOUT VIEWS */
        <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
          <div className="cardsGrid">
            {drivers.map((d) => (
              <div key={d.id} className="glass-panel driverGlassCard" style={{ border: selectedIds.includes(d.id) ? "1.5px solid var(--primary)" : "1px solid var(--border-card)" }}>
                <div style={{ position: "absolute", top: "1rem", right: "1rem" }}>
                  <input
                    type="checkbox"
                    checked={selectedIds.includes(d.id)}
                    onChange={() => toggleSelectRow(d.id)}
                    style={{ cursor: "pointer" }}
                  />
                </div>
                <div className="driverCardHeader">
                  <div className="driverAvatar">
                    {d.name.split(" ").map(n => n[0]).join("")}
                  </div>
                  <div className="driverNameInfo">
                    <h3>{d.name}</h3>
                    <span>{d.licenseCategory}</span>
                  </div>
                </div>

                <div className="cardMetricsRow">
                  <div>
                    <span className="cardMetricLabel">License Number</span>
                    <p className="cardMetricVal">{d.licenseNumber}</p>
                  </div>
                  <div>
                    <span className="cardMetricLabel">Experience</span>
                    <p className="cardMetricVal">{d.yearsOfExperience} years</p>
                  </div>
                  <div>
                    <span className="cardMetricLabel">Safety Score</span>
                    <p className="cardMetricVal" style={{ fontWeight: 800, color: d.safetyScore >= 90 ? "var(--color-success)" : d.safetyScore >= 80 ? "var(--color-warning)" : "var(--color-danger)" }}>
                      {Number(d.safetyScore).toFixed(1)} / 100
                    </p>
                  </div>
                  <div>
                    <span className="cardMetricLabel">Status</span>
                    <p className="cardMetricVal" style={{ color: getStatusColor(d.status), fontWeight: 700 }}>
                      {d.status.replace("_", " ")}
                    </p>
                  </div>
                </div>

                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "0.5rem" }}>
                  <div style={{ display: "flex", gap: "0.5rem", fontSize: "0.75rem", color: "var(--text-muted)" }}>
                    <Mail size={12} />
                    <span>{d.email || "No Email"}</span>
                  </div>
                  <Link href={`/dashboard/drivers/${d.id}`} className="actionBtn actionBtnSecondary" style={{ padding: "0.4rem 0.85rem", fontSize: "0.75rem" }}>
                    View Profile
                  </Link>
                </div>
              </div>
            ))}
          </div>

          {/* Cards pagination */}
          {totalPages > 1 && (
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "1rem" }}>
              <span style={{ fontSize: "0.825rem", color: "var(--text-muted)" }}>
                Showing page <strong>{currentPage}</strong> of <strong>{totalPages}</strong> ({totalCount} drivers)
              </span>
              <div style={{ display: "flex", gap: "0.5rem" }}>
                <button onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))} disabled={currentPage === 1} className="actionBtn actionBtnSecondary" style={{ padding: "0.4rem 0.75rem", opacity: currentPage === 1 ? 0.4 : 1 }}><ChevronLeft size={14} /></button>
                <button onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages))} disabled={currentPage === totalPages} className="actionBtn actionBtnSecondary" style={{ padding: "0.4rem 0.75rem", opacity: currentPage === totalPages ? 0.4 : 1 }}><ChevronRight size={14} /></button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 4. FLOATING BULK OPERATIONS ACTION BAR */}
      {selectedIds.length > 0 && (
        <div className="bulkActionBar">
          <span className="bulkInfoText">
            <strong>{selectedIds.length}</strong> drivers selected
          </span>
          <div className="bulkActionsList">
            <button className="actionBtn actionBtnSecondary" onClick={triggerBulkCsvExport} style={{ padding: "0.5rem 1rem", border: "1px solid rgba(255,255,255,0.2)", background: "rgba(255,255,255,0.05)" }}>
              <Download size={14} />
              <span>Bulk Export</span>
            </button>
            <button className="actionBtn actionBtnPrimary" onClick={() => setIsBulkDeleteModalOpen(true)} style={{ padding: "0.5rem 1rem", background: "var(--color-danger)" }}>
              <Trash2 size={14} />
              <span>Bulk Delete / Suspend</span>
            </button>
          </div>
        </div>
      )}

      {/* 5. ADD DRIVER DRAWER SLIDE-OVER */}
      {isRegisterDrawerOpen && (
        <div className="drawerOverlay" onClick={() => setIsRegisterDrawerOpen(false)}>
          <div className="drawerPanel" onClick={(e) => e.stopPropagation()}>
            <div className="drawerHeader">
              <h2>Register Operator Profile</h2>
              <button className="drawerCloseBtn" onClick={() => setIsRegisterDrawerOpen(false)}><X size={18} /></button>
            </div>

            <form onSubmit={handleSingleDriverSubmit} style={{ display: "flex", flexDirection: "column", height: "100%" }}>
              <div className="drawerBody">
                <div className="formGroup">
                  <label className="formLabel">Driver Full Name *</label>
                  <input type="text" className="formInput" placeholder="e.g. John Doe" value={formName} onChange={(e) => setFormName(e.target.value)} />
                  {formErrors.name && <span className="formError">{formErrors.name}</span>}
                </div>

                <div className="formGroup">
                  <label className="formLabel">License Number *</label>
                  <input type="text" className="formInput" placeholder="e.g. DL-TX98412" value={formLicense} onChange={(e) => setFormLicense(e.target.value.toUpperCase())} />
                  {formErrors.license && <span className="formError">{formErrors.license}</span>}
                </div>

                <div className="formGroup">
                  <label className="formLabel">License Category *</label>
                  <select className="formSelect" value={formCategory} onChange={(e) => setFormCategory(e.target.value)}>
                    <option value="Class A CDL">Class A CDL</option>
                    <option value="Class B CDL">Class B CDL</option>
                    <option value="Class C CDL">Class C CDL</option>
                  </select>
                </div>

                <div className="formGroup">
                  <label className="formLabel">License Expiry Date *</label>
                  <input type="date" className="formInput" value={formExpiry} onChange={(e) => setFormExpiry(e.target.value)} />
                  {formErrors.expiry && <span className="formError">{formErrors.expiry}</span>}
                </div>

                <div className="formGroup">
                  <label className="formLabel">Contact Number *</label>
                  <input type="text" className="formInput" placeholder="e.g. +1-555-0199" value={formPhone} onChange={(e) => setFormPhone(e.target.value)} />
                  {formErrors.phone && <span className="formError">{formErrors.phone}</span>}
                </div>

                <div className="formGroup">
                  <label className="formLabel">Email Address</label>
                  <input type="email" className="formInput" placeholder="john.doe@transitops.com" value={formEmail} onChange={(e) => setFormEmail(e.target.value)} />
                </div>

                <div className="formGroup">
                  <label className="formLabel">Years of Experience</label>
                  <input type="number" className="formInput" value={formExperience} onChange={(e) => setFormExperience(e.target.value)} />
                </div>

                <div className="formGroup">
                  <label className="formLabel">Address details</label>
                  <input type="text" className="formInput" placeholder="102 Industrial Blvd, Austin, TX" value={formAddress} onChange={(e) => setFormAddress(e.target.value)} />
                </div>

                <div className="formGroup">
                  <label className="formLabel">Emergency Contact Info</label>
                  <input type="text" className="formInput" placeholder="Jane Doe (+1-555-0100)" value={formEmergency} onChange={(e) => setFormEmergency(e.target.value)} />
                </div>

                <div className="formGroup">
                  <label className="formLabel">Initial Status</label>
                  <select className="formSelect" value={formStatus} onChange={(e) => setFormStatus(e.target.value)}>
                    <option value="Available">Available</option>
                    <option value="On_Trip">On Trip</option>
                    <option value="Off_Duty">Off Duty</option>
                    <option value="Suspended">Suspended</option>
                  </select>
                </div>
              </div>

              <div className="drawerFooter">
                <button type="button" className="actionBtn actionBtnSecondary" onClick={() => setIsRegisterDrawerOpen(false)}>Cancel</button>
                <button type="submit" className="actionBtn actionBtnPrimary" disabled={isSubmitting}>
                  {isSubmitting ? "Registering..." : "Add Driver"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 6. CSV BATCH IMPORT MODAL */}
      {isImportModalOpen && (
        <div className="modalOverlay" onClick={() => setIsImportModalOpen(false)}>
          <div className="glass-panel modalContent" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h3 style={{ fontSize: "1.1rem", fontWeight: 700, margin: 0 }}>Import Drivers from CSV</h3>
              <button className="drawerCloseBtn" onClick={() => setIsImportModalOpen(false)}><X size={16} /></button>
            </div>

            <div className="csvDropzone">
              <FileSpreadsheet size={32} style={{ color: "var(--primary)" }} />
              <span className="dropzoneTitle">Drag & Drop CSV template or paste data below</span>
              <span className="dropzoneDesc">
                CSV headers: Driver Name,License Number,License Category,Expiry Date,Phone,Email,Experience (years),Address,Safety Score,Status
              </span>
            </div>

            <textarea
              placeholder="Paste raw CSV string data here...&#10;John Doe,DL-TX98412,Class A CDL,2026-12-15,+1-555-0199,john@email.com,6,Austin TX,98.5,Available"
              value={csvString}
              onChange={(e) => setCsvString(e.target.value)}
              style={{ width: "100%", height: "110px", background: "var(--bg-app)", border: "1px solid var(--border-muted)", color: "var(--text-main)", borderRadius: "8px", padding: "0.5rem", outline: "none", fontSize: "0.8rem", resize: "none" }}
            />

            <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.5rem" }}>
              <button className="actionBtn actionBtnSecondary" onClick={() => setIsImportModalOpen(false)}>Cancel</button>
              <button className="actionBtn actionBtnPrimary" onClick={handleCsvImport} disabled={isImporting}>
                {isImporting ? "Importing..." : "Parse & Import"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 7. SINGLE DELETE CONFIRMATION MODAL */}
      {isDeleteModalOpen && (
        <div className="modalOverlay" onClick={() => setIsDeleteModalOpen(null)}>
          <div className="glass-panel modalContent" onClick={(e) => e.stopPropagation()} style={{ maxWidth: "420px" }}>
            <div style={{ display: "flex", gap: "1rem", alignItems: "flex-start" }}>
              <div style={{ width: "40px", height: "40px", borderRadius: "50%", background: "var(--color-danger-bg)", color: "var(--color-danger)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                <AlertTriangle size={20} />
              </div>
              <div>
                <h3 style={{ fontSize: "1.05rem", fontWeight: 700, margin: 0 }}>Remove Operator Profile</h3>
                <p style={{ color: "var(--text-muted)", fontSize: "0.85rem", marginTop: "0.5rem", lineHeight: 1.4 }}>
                  Are you sure you want to delete this driver?
                </p>
                <p style={{ color: "var(--color-warning)", fontSize: "0.725rem", fontWeight: 600, marginTop: "0.5rem", lineHeight: 1.3 }}>
                  Note: If this driver is linked to trip dispatches, Odoo safety policies require suspension. Status will be automatically updated to <strong>Suspended</strong>.
                </p>
              </div>
            </div>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.5rem" }}>
              <button className="actionBtn actionBtnSecondary" onClick={() => setIsDeleteModalOpen(null)}>Cancel</button>
              <button className="actionBtn actionBtnPrimary" onClick={executeDelete} style={{ background: "var(--color-danger)" }}>
                Confirm Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 8. BULK DELETE CONFIRMATION MODAL */}
      {isBulkDeleteModalOpen && (
        <div className="modalOverlay" onClick={() => setIsBulkDeleteModalOpen(false)}>
          <div className="glass-panel modalContent" onClick={(e) => e.stopPropagation()} style={{ maxWidth: "420px" }}>
            <div style={{ display: "flex", gap: "1rem", alignItems: "flex-start" }}>
              <div style={{ width: "40px", height: "40px", borderRadius: "50%", background: "var(--color-danger-bg)", color: "var(--color-danger)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                <AlertTriangle size={20} />
              </div>
              <div>
                <h3 style={{ fontSize: "1.05rem", fontWeight: 700, margin: 0 }}>Bulk Remove Operators</h3>
                <p style={{ color: "var(--text-muted)", fontSize: "0.85rem", marginTop: "0.5rem", lineHeight: 1.4 }}>
                  Are you sure you want to remove the <strong>{selectedIds.length}</strong> selected drivers?
                </p>
              </div>
            </div>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.5rem" }}>
              <button className="actionBtn actionBtnSecondary" onClick={() => setIsBulkDeleteModalOpen(false)}>Cancel</button>
              <button className="actionBtn actionBtnPrimary" onClick={executeBulkDelete} style={{ background: "var(--color-danger)" }}>
                Suspend/Delete Drivers
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
