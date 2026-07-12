"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  Truck,
  Plus,
  Search,
  Filter,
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
  ChevronDown
} from "lucide-react";
import { useToast } from "@/context/ToastContext";
import "./fleet.css";

interface Vehicle {
  id: string;
  registrationNumber: string;
  name: string;
  model: string | null;
  type: string;
  maxLoadCapacity: number;
  odometer: number;
  acquisitionCost: number;
  purchaseDate: string | null;
  status: string;
  createdAt: string;
}

export default function FleetRegistryPage() {
  const { showToast } = useToast();

  // Data State
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  // Filters & Pagination State
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [sortField, setSortField] = useState("createdAt");
  const [sortOrder, setSortOrder] = useState("desc");
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 8;

  // Resizable Columns Width State (in pixels)
  const [colWidths, setColWidths] = useState<any>({
    select: 45,
    reg: 130,
    name: 140,
    model: 130,
    type: 120,
    capacity: 140,
    odometer: 130,
    cost: 130,
    status: 110,
    actions: 90
  });

  // Bulk Selection State
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Drawer / Modal States
  const [isRegisterDrawerOpen, setIsRegisterDrawerOpen] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState<string | null>(null); // contains ID if open
  const [isBulkDeleteModalOpen, setIsBulkDeleteModalOpen] = useState(false);

  // CSV Import State
  const [csvString, setCsvString] = useState("");
  const [isImporting, setIsImporting] = useState(false);

  // Single Vehicle Form State
  const [formReg, setFormReg] = useState("");
  const [formName, setFormName] = useState("");
  const [formModel, setFormModel] = useState("");
  const [formType, setFormType] = useState("Semi Truck");
  const [formCapacity, setFormCapacity] = useState("");
  const [formOdometer, setFormOdometer] = useState("0");
  const [formCost, setFormCost] = useState("");
  const [formPurchaseDate, setFormPurchaseDate] = useState("");
  const [formStatus, setFormStatus] = useState("Available");
  const [formErrors, setFormErrors] = useState<any>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Fetch Vehicles
  const fetchVehicles = async () => {
    setIsLoading(true);
    try {
      const params = new URLSearchParams({
        search,
        type: typeFilter,
        status: statusFilter,
        sort: sortField,
        order: sortOrder,
        page: currentPage.toString(),
        limit: itemsPerPage.toString()
      });

      const res = await fetch(`/api/vehicles?${params.toString()}`);
      if (!res.ok) {
        throw new Error("Failed to query vehicles registry");
      }
      const data = await res.json();
      setVehicles(data.vehicles);
      setTotalPages(data.totalPages || 1);
      setTotalCount(data.totalCount || 0);
    } catch (err: any) {
      showToast(err.message || "Error fetching vehicles list", "error");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchVehicles();
  }, [search, typeFilter, statusFilter, sortField, sortOrder, currentPage]);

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

  // Resizing event handler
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

  // Bulk selections
  const toggleSelectRow = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === vehicles.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(vehicles.map((v) => v.id));
    }
  };

  // Single Delete trigger
  const triggerDelete = (id: string) => {
    setIsDeleteModalOpen(id);
  };

  const executeDelete = async () => {
    if (!isDeleteModalOpen) return;
    try {
      const res = await fetch(`/api/vehicles/${isDeleteModalOpen}`, {
        method: "DELETE"
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to remove vehicle");
      }
      showToast(data.message || "Vehicle removed successfully", "success");
      setIsDeleteModalOpen(null);
      setSelectedIds([]);
      fetchVehicles();
    } catch (err: any) {
      showToast(err.message || "Failed to delete asset", "error");
    }
  };

  // Bulk Delete Execution
  const executeBulkDelete = async () => {
    let deletedCount = 0;
    let fallbackHappened = false;

    setIsLoading(true);
    setIsBulkDeleteModalOpen(false);

    try {
      for (const id of selectedIds) {
        const res = await fetch(`/api/vehicles/${id}`, { method: "DELETE" });
        const data = await res.json();
        if (res.ok) {
          deletedCount++;
          if (data.fallback) {
            fallbackHappened = true;
          }
        }
      }
      showToast(
        `Processed bulk removal: ${deletedCount} assets retired/deleted.` +
        (fallbackHappened ? " Some assets with dispatch histories were retired rather than deleted." : ""),
        "success"
      );
      setSelectedIds([]);
      fetchVehicles();
    } catch (err) {
      showToast("Error processing bulk deletion removal", "error");
    } finally {
      setIsLoading(false);
    }
  };

  // Export CSV
  const triggerCsvExport = () => {
    const params = new URLSearchParams({
      search,
      type: typeFilter,
      status: statusFilter,
      sort: sortField,
      order: sortOrder,
      export: "csv"
    });
    window.open(`/api/vehicles?${params.toString()}`, "_blank");
    showToast("Vehicles list exported to CSV successfully.", "success");
  };

  // Bulk Export CSV
  const triggerBulkCsvExport = () => {
    if (selectedIds.length === 0) return;
    
    // Construct local CSV of selected items
    const selectedVehicles = vehicles.filter((v) => selectedIds.includes(v.id));
    let csvContent = "Registration Number,Brand,Model,Type,Max Capacity (kg),Odometer (km),Acquisition Cost ($),Purchase Date,Status\n";
    selectedVehicles.forEach((v) => {
      const purchaseStr = v.purchaseDate ? new Date(v.purchaseDate).toISOString().split("T")[0] : "N/A";
      csvContent += `"${v.registrationNumber}","${v.name}","${v.model || ""}","${v.type}",${v.maxLoadCapacity},${v.odometer},${v.acquisitionCost},"${purchaseStr}","${v.status}"\n`;
    });

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `bulk_vehicles_export_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast(`Exported ${selectedIds.length} selected vehicles to CSV.`, "success");
  };

  // Batch CSV Import
  const handleCsvImport = async () => {
    if (!csvString) {
      showToast("Please paste CSV data or select a file.", "error");
      return;
    }
    setIsImporting(true);
    try {
      const res = await fetch("/api/vehicles", {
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
      fetchVehicles();
    } catch (err: any) {
      showToast(err.message || "Failed to parse CSV payload", "error");
    } finally {
      setIsImporting(false);
    }
  };

  // Single Vehicle submit validation
  const handleSingleVehicleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errors: any = {};

    if (!formReg) errors.reg = "Registration number is required.";
    else if (!/^[A-Z0-9-]{3,10}$/i.test(formReg)) errors.reg = "Invalid format. e.g. TX-784-KLP";

    if (!formName) errors.name = "Vehicle name/brand is required.";
    if (!formCapacity || parseFloat(formCapacity) <= 0) errors.capacity = "Provide positive capacity weight.";
    if (!formCost || parseFloat(formCost) <= 0) errors.cost = "Provide positive acquisition cost.";

    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      showToast("Please resolve validation check errors.", "error");
      return;
    }

    setFormErrors({});
    setIsSubmitting(true);

    try {
      const res = await fetch("/api/vehicles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          registrationNumber: formReg,
          name: formName,
          model: formModel,
          type: formType,
          maxLoadCapacity: formCapacity,
          odometer: formOdometer,
          acquisitionCost: formCost,
          purchaseDate: formPurchaseDate || null,
          status: formStatus
        })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Registration failed");
      }

      showToast(`Vehicle ${formReg} registered successfully.`, "success");
      setIsRegisterDrawerOpen(false);
      
      // Reset form fields
      setFormReg("");
      setFormName("");
      setFormModel("");
      setFormCapacity("");
      setFormOdometer("0");
      setFormCost("");
      setFormPurchaseDate("");
      
      fetchVehicles();
    } catch (err: any) {
      showToast(err.message || "Register transaction failed", "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  const getStatusColor = (s: string) => {
    if (s === "Available") return "var(--color-success)";
    if (s === "On_Trip" || s === "On Trip") return "var(--primary)";
    if (s === "In_Shop" || s === "In Shop") return "var(--color-warning)";
    return "var(--color-danger)";
  };

  return (
    <div className="fleetContainer">
      {/* 1. HEADER OPERATIONS DECK */}
      <div className="fleetHeader">
        <div className="fleetTitleSection">
          <h1>Vehicle Registry</h1>
          <p>Register truck assets, upload certificates, review maintenance, and manage operations</p>
        </div>
        <div className="headerActions">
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
            <span>Add Vehicle</span>
          </button>
        </div>
      </div>

      {/* 2. ADVANCED FILTERS PANEL */}
      <div className="glass-panel searchFilterCard">
        <div className="searchFiltersRow">
          {/* Odoo Advanced Search */}
          <div style={{ display: "flex", alignItems: "center", background: "var(--bg-app)", border: "1px solid var(--border-card)", padding: "0.5rem 0.875rem", borderRadius: "8px", gap: "0.5rem", flex: 1.5, minWidth: "220px" }}>
            <Search size={16} style={{ color: "var(--text-muted)" }} />
            <input
              type="text"
              placeholder="Search by registration number, brand, model name..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setCurrentPage(1);
              }}
              style={{ background: "transparent", border: "none", outline: "none", fontSize: "0.85rem", color: "var(--text-main)", width: "100%" }}
            />
          </div>

          {/* Type Filter */}
          <select
            value={typeFilter}
            onChange={(e) => { setTypeFilter(e.target.value); setCurrentPage(1); }}
            style={{ padding: "0.5rem 1rem", borderRadius: "8px", border: "1px solid var(--border-card)", background: "var(--bg-app)", color: "var(--text-main)", fontSize: "0.85rem", cursor: "pointer", minWidth: "150px" }}
          >
            <option value="">All Vehicle Types</option>
            <option value="Semi Truck">Semi Truck</option>
            <option value="Flatbed">Flatbed</option>
            <option value="Cargo Van">Cargo Van</option>
          </select>

          {/* Status Filter */}
          <select
            value={statusFilter}
            onChange={(e) => { setStatusFilter(e.target.value); setCurrentPage(1); }}
            style={{ padding: "0.5rem 1rem", borderRadius: "8px", border: "1px solid var(--border-card)", background: "var(--bg-app)", color: "var(--text-main)", fontSize: "0.85rem", cursor: "pointer", minWidth: "150px" }}
          >
            <option value="">All Statuses</option>
            <option value="Available">Available</option>
            <option value="On Trip">On Trip</option>
            <option value="In Shop">In Shop</option>
            <option value="Retired">Retired</option>
          </select>

          {/* Refresh Action */}
          <button onClick={fetchVehicles} style={{ display: "inline-flex", alignItems: "center", justifyItems: "center", padding: "0.5rem", borderRadius: "8px", border: "1px solid var(--border-card)", background: "var(--bg-card)", color: "var(--text-main)", cursor: "pointer" }}>
            <RefreshCw size={14} />
          </button>
        </div>
      </div>

      {/* 3. ENTERPRISE DATA GRID TABLE */}
      <div className="glass-panel gridCard">
        <div className="gridScrollContainer">
          <table className="enterpriseTable">
            <colgroup>
              <col style={{ width: `${colWidths.select}px` }} />
              <col style={{ width: `${colWidths.reg}px` }} />
              <col style={{ width: `${colWidths.name}px` }} />
              <col style={{ width: `${colWidths.model}px` }} />
              <col style={{ width: `${colWidths.type}px` }} />
              <col style={{ width: `${colWidths.capacity}px` }} />
              <col style={{ width: `${colWidths.odometer}px` }} />
              <col style={{ width: `${colWidths.cost}px` }} />
              <col style={{ width: `${colWidths.status}px` }} />
              <col style={{ width: `${colWidths.actions}px` }} />
            </colgroup>
            <thead>
              <tr>
                <th>
                  <input
                    type="checkbox"
                    checked={selectedIds.length > 0 && selectedIds.length === vehicles.length}
                    onChange={toggleSelectAll}
                    style={{ cursor: "pointer" }}
                  />
                </th>
                <th>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                    <span onClick={() => handleSort("registrationNumber")} style={{ cursor: "pointer", display: "flex", alignItems: "center", gap: "0.25rem" }}>
                      Reg # {sortField === "registrationNumber" && <ChevronDown size={12} style={{ transform: sortOrder === "asc" ? "rotate(180deg)" : "none" }} />}
                    </span>
                    <div className="columnResizer" onMouseDown={(e) => startResize(e, "reg")} />
                  </div>
                </th>
                <th>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                    <span onClick={() => handleSort("name")} style={{ cursor: "pointer", display: "flex", alignItems: "center", gap: "0.25rem" }}>
                      Brand {sortField === "name" && <ChevronDown size={12} style={{ transform: sortOrder === "asc" ? "rotate(180deg)" : "none" }} />}
                    </span>
                    <div className="columnResizer" onMouseDown={(e) => startResize(e, "name")} />
                  </div>
                </th>
                <th>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                    <span onClick={() => handleSort("model")} style={{ cursor: "pointer", display: "flex", alignItems: "center", gap: "0.25rem" }}>
                      Model {sortField === "model" && <ChevronDown size={12} style={{ transform: sortOrder === "asc" ? "rotate(180deg)" : "none" }} />}
                    </span>
                    <div className="columnResizer" onMouseDown={(e) => startResize(e, "model")} />
                  </div>
                </th>
                <th>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                    <span onClick={() => handleSort("type")} style={{ cursor: "pointer", display: "flex", alignItems: "center", gap: "0.25rem" }}>
                      Type {sortField === "type" && <ChevronDown size={12} style={{ transform: sortOrder === "asc" ? "rotate(180deg)" : "none" }} />}
                    </span>
                    <div className="columnResizer" onMouseDown={(e) => startResize(e, "type")} />
                  </div>
                </th>
                <th>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                    <span onClick={() => handleSort("maxLoadCapacity")} style={{ cursor: "pointer", display: "flex", alignItems: "center", gap: "0.25rem" }}>
                      Cap (kg) {sortField === "maxLoadCapacity" && <ChevronDown size={12} style={{ transform: sortOrder === "asc" ? "rotate(180deg)" : "none" }} />}
                    </span>
                    <div className="columnResizer" onMouseDown={(e) => startResize(e, "capacity")} />
                  </div>
                </th>
                <th>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                    <span onClick={() => handleSort("odometer")} style={{ cursor: "pointer", display: "flex", alignItems: "center", gap: "0.25rem" }}>
                      Odometer (km) {sortField === "odometer" && <ChevronDown size={12} style={{ transform: sortOrder === "asc" ? "rotate(180deg)" : "none" }} />}
                    </span>
                    <div className="columnResizer" onMouseDown={(e) => startResize(e, "odometer")} />
                  </div>
                </th>
                <th>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                    <span onClick={() => handleSort("acquisitionCost")} style={{ cursor: "pointer", display: "flex", alignItems: "center", gap: "0.25rem" }}>
                      Cost ($) {sortField === "acquisitionCost" && <ChevronDown size={12} style={{ transform: sortOrder === "asc" ? "rotate(180deg)" : "none" }} />}
                    </span>
                    <div className="columnResizer" onMouseDown={(e) => startResize(e, "cost")} />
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
                  <div style={{ display: "flex", alignItems: "center", justifyItems: "center" }}>
                    <span>Profile</span>
                  </div>
                </th>
              </tr>
            </thead>
            <tbody>
              {vehicles.map((v) => (
                <tr key={v.id} style={{ backgroundColor: selectedIds.includes(v.id) ? "rgba(99, 102, 241, 0.05)" : "transparent" }}>
                  <td>
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(v.id)}
                      onChange={() => toggleSelectRow(v.id)}
                      style={{ cursor: "pointer" }}
                    />
                  </td>
                  <td>
                    <strong>{v.registrationNumber}</strong>
                  </td>
                  <td>{v.name}</td>
                  <td>{v.model || "—"}</td>
                  <td>{v.type}</td>
                  <td>{Number(v.maxLoadCapacity).toLocaleString()} kg</td>
                  <td>{v.odometer.toLocaleString()} km</td>
                  <td>${Number(v.acquisitionCost).toLocaleString()}</td>
                  <td>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem", padding: "0.2rem 0.5rem", borderRadius: "4px", fontSize: "0.725rem", fontWeight: 700, textTransform: "uppercase", backgroundColor: getStatusColor(v.status) + "20", color: getStatusColor(v.status) }}>
                      <span style={{ width: "6px", height: "6px", borderRadius: "50%", backgroundColor: getStatusColor(v.status) }} />
                      <span>{v.status.replace("_", " ")}</span>
                    </span>
                  </td>
                  <td style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
                    <Link href={`/dashboard/fleet/${v.id}`} style={{ color: "var(--primary)", display: "inline-flex", alignItems: "center", textDecoration: "none" }} title="View Profile">
                      <ExternalLink size={14} />
                    </Link>
                    <button onClick={() => triggerDelete(v.id)} style={{ background: "transparent", border: "none", color: "var(--color-danger)", cursor: "pointer", display: "inline-flex", padding: 0 }} title="Retire/Delete Asset">
                      <Trash2 size={14} />
                    </button>
                  </td>
                </tr>
              ))}
              {vehicles.length === 0 && (
                <tr>
                  <td colSpan={10} style={{ padding: "4rem 1rem", textAlign: "center" }}>
                    {/* Empty State Illustration SVG */}
                    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "1rem", color: "var(--text-muted)" }}>
                      <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round" opacity="0.6">
                        <path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2" />
                        <path d="M19 18h2a1 1 0 0 0 1-1v-5.14a1 1 0 0 0-.29-.71l-3.32-3.32a1 1 0 0 0-.71-.29H14" />
                        <circle cx="7.5" cy="18" r="2.5" />
                        <circle cx="16.5" cy="18" r="2.5" />
                      </svg>
                      <strong style={{ fontSize: "1rem", color: "var(--text-main)" }}>No vehicles found in registry</strong>
                      <p style={{ fontSize: "0.825rem", maxWidth: "320px", lineHeight: 1.4 }}>
                        Adjust your advanced search query or type parameters, or upload a CSV sheet to populate.
                      </p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* 3.1 PAGINATION CONTROLS FOOTER */}
        {totalPages > 1 && (
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderTop: "1px solid var(--border-muted)", padding: "1rem 1.5rem" }}>
            <span style={{ fontSize: "0.825rem", color: "var(--text-muted)" }}>
              Page <strong>{currentPage}</strong> of <strong>{totalPages}</strong> ({totalCount} total assets)
            </span>
            <div style={{ display: "flex", gap: "0.5rem" }}>
              <button
                onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))}
                disabled={currentPage === 1}
                className="actionBtn actionBtnSecondary"
                style={{ padding: "0.4rem 0.75rem", opacity: currentPage === 1 ? 0.4 : 1 }}
              >
                <ChevronLeft size={14} />
              </button>
              <button
                onClick={() => setCurrentPage((prev) => Math.min(prev + 1, totalPages))}
                disabled={currentPage === totalPages}
                className="actionBtn actionBtnSecondary"
                style={{ padding: "0.4rem 0.75rem", opacity: currentPage === totalPages ? 0.4 : 1 }}
              >
                <ChevronRight size={14} />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 4. FLOATING BULK OPERATIONS ACTION BAR */}
      {selectedIds.length > 0 && (
        <div className="bulkActionBar">
          <span className="bulkInfoText">
            <strong>{selectedIds.length}</strong> assets selected
          </span>
          <div className="bulkActionsList">
            <button className="actionBtn actionBtnSecondary" onClick={triggerBulkCsvExport} style={{ padding: "0.5rem 1rem", border: "1px solid rgba(255,255,255,0.2)", background: "rgba(255,255,255,0.05)" }}>
              <Download size={14} />
              <span>Bulk Export</span>
            </button>
            <button className="actionBtn actionBtnPrimary" onClick={() => setIsBulkDeleteModalOpen(true)} style={{ padding: "0.5rem 1rem", background: "var(--color-danger)" }}>
              <Trash2 size={14} />
              <span>Bulk Retire/Delete</span>
            </button>
          </div>
        </div>
      )}

      {/* 5. ADD VEHICLE SLIDEOVER DRAWER PANEL */}
      {isRegisterDrawerOpen && (
        <div className="drawerOverlay" onClick={() => setIsRegisterDrawerOpen(false)}>
          <div className="drawerPanel" onClick={(e) => e.stopPropagation()}>
            <div className="drawerHeader">
              <h2>Register Vehicle Asset</h2>
              <button className="drawerCloseBtn" onClick={() => setIsRegisterDrawerOpen(false)}>
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSingleVehicleSubmit} style={{ display: "flex", flexDirection: "column", height: "100%" }}>
              <div className="drawerBody">
                {/* Reg Number */}
                <div className="formGroup">
                  <label className="formLabel">Registration Number *</label>
                  <input
                    type="text"
                    className="formInput"
                    placeholder="e.g. TX-784-KLP"
                    value={formReg}
                    onChange={(e) => setFormReg(e.target.value.toUpperCase())}
                  />
                  {formErrors.reg && <span className="formError">{formErrors.reg}</span>}
                </div>

                {/* Name */}
                <div className="formGroup">
                  <label className="formLabel">Brand / Manufacturer *</label>
                  <input
                    type="text"
                    className="formInput"
                    placeholder="e.g. Freightliner"
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                  />
                  {formErrors.name && <span className="formError">{formErrors.name}</span>}
                </div>

                {/* Model */}
                <div className="formGroup">
                  <label className="formLabel">Model Name</label>
                  <input
                    type="text"
                    className="formInput"
                    placeholder="e.g. Cascadia"
                    value={formModel}
                    onChange={(e) => setFormModel(e.target.value)}
                  />
                </div>

                {/* Type */}
                <div className="formGroup">
                  <label className="formLabel">Vehicle Type *</label>
                  <select
                    className="formSelect"
                    value={formType}
                    onChange={(e) => setFormType(e.target.value)}
                  >
                    <option value="Semi Truck">Semi Truck</option>
                    <option value="Flatbed">Flatbed</option>
                    <option value="Cargo Van">Cargo Van</option>
                  </select>
                </div>

                {/* Max Load Capacity */}
                <div className="formGroup">
                  <label className="formLabel">Max Load Capacity (kg) *</label>
                  <input
                    type="number"
                    className="formInput"
                    placeholder="e.g. 20400"
                    value={formCapacity}
                    onChange={(e) => setFormCapacity(e.target.value)}
                  />
                  {formErrors.capacity && <span className="formError">{formErrors.capacity}</span>}
                </div>

                {/* Odometer */}
                <div className="formGroup">
                  <label className="formLabel">Odometer (km)</label>
                  <input
                    type="number"
                    className="formInput"
                    value={formOdometer}
                    onChange={(e) => setFormOdometer(e.target.value)}
                  />
                </div>

                {/* Acquisition Cost */}
                <div className="formGroup">
                  <label className="formLabel">Acquisition Cost ($) *</label>
                  <input
                    type="number"
                    className="formInput"
                    placeholder="e.g. 145000"
                    value={formCost}
                    onChange={(e) => setFormCost(e.target.value)}
                  />
                  {formErrors.cost && <span className="formError">{formErrors.cost}</span>}
                </div>

                {/* Purchase Date */}
                <div className="formGroup">
                  <label className="formLabel">Purchase Date</label>
                  <input
                    type="date"
                    className="formInput"
                    value={formPurchaseDate}
                    onChange={(e) => setFormPurchaseDate(e.target.value)}
                  />
                </div>

                {/* Status */}
                <div className="formGroup">
                  <label className="formLabel">Status</label>
                  <select
                    className="formSelect"
                    value={formStatus}
                    onChange={(e) => setFormStatus(e.target.value)}
                  >
                    <option value="Available">Available</option>
                    <option value="On_Trip">On Trip</option>
                    <option value="In_Shop">In Shop</option>
                    <option value="Retired">Retired</option>
                  </select>
                </div>
              </div>

              <div className="drawerFooter">
                <button type="button" className="actionBtn actionBtnSecondary" onClick={() => setIsRegisterDrawerOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="actionBtn actionBtnPrimary" disabled={isSubmitting}>
                  {isSubmitting ? "Saving..." : "Register Asset"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 6. IMPORT CSV FORM OVERLAY MODAL */}
      {isImportModalOpen && (
        <div className="modalOverlay" onClick={() => setIsImportModalOpen(false)}>
          <div className="glass-panel modalContent" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h3 style={{ fontSize: "1.1rem", fontWeight: 700, margin: 0 }}>Import Vehicles from CSV</h3>
              <button className="drawerCloseBtn" onClick={() => setIsImportModalOpen(false)}><X size={16} /></button>
            </div>

            <div className="csvDropzone">
              <FileSpreadsheet size={32} style={{ color: "var(--primary)" }} />
              <span className="dropzoneTitle">Drag & Drop CSV template or paste data below</span>
              <span className="dropzoneDesc">
                CSV header: Registration Number,Brand,Model,Type,Max Capacity (kg),Odometer (km),Acquisition Cost ($),Purchase Date,Status
              </span>
            </div>

            <textarea
              placeholder="Paste raw CSV string data here...&#10;TX-123-KLP,Volvo,VNL,Semi Truck,20000,50000,135000,2024-05-10,Available"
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

      {/* 7. CUSTOM CSS SINGLE DELETE CONFIRMATION DIALOG MODAL */}
      {isDeleteModalOpen && (
        <div className="modalOverlay" onClick={() => setIsDeleteModalOpen(null)}>
          <div className="glass-panel modalContent" onClick={(e) => e.stopPropagation()} style={{ maxWidth: "420px" }}>
            <div style={{ display: "flex", gap: "1rem", alignItems: "flex-start" }}>
              <div style={{ width: "40px", height: "40px", borderRadius: "50%", background: "var(--color-danger-bg)", color: "var(--color-danger)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                <AlertTriangle size={20} />
              </div>
              <div>
                <h3 style={{ fontSize: "1.05rem", fontWeight: 700, margin: 0 }}>Remove Vehicle Asset</h3>
                <p style={{ color: "var(--text-muted)", fontSize: "0.85rem", marginTop: "0.5rem", lineHeight: 1.4 }}>
                  Are you sure you want to delete this vehicle asset?
                </p>
                <p style={{ color: "var(--color-warning)", fontSize: "0.725rem", fontWeight: 600, marginTop: "0.5rem", lineHeight: 1.3 }}>
                  Note: If this asset is linked to trip dispatches, Odoo business rules will prevent deletion and automatically set its status to <strong>Retired</strong>.
                </p>
              </div>
            </div>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.5rem" }}>
              <button className="actionBtn actionBtnSecondary" onClick={() => setIsDeleteModalOpen(null)}>Cancel</button>
              <button className="actionBtn actionBtnPrimary" onClick={executeDelete} style={{ background: "var(--color-danger)" }}>
                Confirm Removal
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 8. CUSTOM CSS BULK DELETE CONFIRMATION DIALOG MODAL */}
      {isBulkDeleteModalOpen && (
        <div className="modalOverlay" onClick={() => setIsBulkDeleteModalOpen(false)}>
          <div className="glass-panel modalContent" onClick={(e) => e.stopPropagation()} style={{ maxWidth: "420px" }}>
            <div style={{ display: "flex", gap: "1rem", alignItems: "flex-start" }}>
              <div style={{ width: "40px", height: "40px", borderRadius: "50%", background: "var(--color-danger-bg)", color: "var(--color-danger)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                <AlertTriangle size={20} />
              </div>
              <div>
                <h3 style={{ fontSize: "1.05rem", fontWeight: 700, margin: 0 }}>Bulk Remove Assets</h3>
                <p style={{ color: "var(--text-muted)", fontSize: "0.85rem", marginTop: "0.5rem", lineHeight: 1.4 }}>
                  Are you sure you want to remove the <strong>{selectedIds.length}</strong> selected vehicle assets?
                </p>
              </div>
            </div>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.5rem" }}>
              <button className="actionBtn actionBtnSecondary" onClick={() => setIsBulkDeleteModalOpen(false)}>Cancel</button>
              <button className="actionBtn actionBtnPrimary" onClick={executeBulkDelete} style={{ background: "var(--color-danger)" }}>
                Retire/Delete Assets
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
