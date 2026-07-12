"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  Route,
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
  ExternalLink,
  ChevronDown,
  LayoutGrid,
  List,
  MapPin,
  Calendar,
  Truck,
  Users,
  Compass
} from "lucide-react";
import { useToast } from "@/context/ToastContext";
import "./trips.css";
import "../fleet/fleet.css";

interface Driver {
  id: string;
  name: string;
  licenseNumber: string;
  licenseCategory: string;
  licenseExpiryDate: string;
  status: string;
}

interface Vehicle {
  id: string;
  registrationNumber: string;
  name: string;
  model: string | null;
  type: string;
  maxLoadCapacity: number;
  status: string;
}

interface Trip {
  id: string;
  tripNumber: string;
  driverId: string;
  driver: Driver;
  vehicleId: string;
  vehicle: Vehicle;
  status: string;
  originAddress: string;
  destinationAddress: string;
  scheduledStart: string;
  scheduledEnd: string;
  estimatedDistanceKm: number;
  cargoType: string;
  cargoWeight: number;
  revenue: number;
  notes: string | null;
  createdAt: string;
}

export default function TripsRegistryPage() {
  const { showToast } = useToast();

  // Data & View mode States
  const [trips, setTrips] = useState<Trip[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [viewMode, setViewMode] = useState<"table" | "card">("table");

  // Selection lists (for filters and creation dropdowns)
  const [driversList, setDriversList] = useState<Driver[]>([]);
  const [vehiclesList, setVehiclesList] = useState<Vehicle[]>([]);

  // Advanced Filters & Page indexing
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [vehicleFilter, setVehicleFilter] = useState("");
  const [driverFilter, setDriverFilter] = useState("");
  const [dateRangeFilter, setDateRangeFilter] = useState("");
  const [sortField, setSortField] = useState("createdAt");
  const [sortOrder, setSortOrder] = useState("desc");
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 8;

  // Grid resizer widths
  const [colWidths, setColWidths] = useState<any>({
    select: 45,
    tripNum: 130,
    origin: 150,
    destination: 150,
    vehicle: 140,
    driver: 140,
    cargo: 130,
    distance: 120,
    revenue: 100,
    status: 110,
    actions: 90
  });

  // Selected Checkboxes
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Modals & Slide-overs
  const [isCreateDrawerOpen, setIsCreateDrawerOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState<string | null>(null);

  // Create Form fields
  const [formDriver, setFormDriver] = useState("");
  const [formVehicle, setFormVehicle] = useState("");
  const [formOrigin, setFormOrigin] = useState("");
  const [formDest, setFormDest] = useState("");
  const [formStart, setFormStart] = useState("");
  const [formEnd, setFormEnd] = useState("");
  const [formDistance, setFormDistance] = useState("");
  const [formCargoType, setFormCargoType] = useState("");
  const [formCargoWeight, setFormCargoWeight] = useState("");
  const [formRevenue, setFormRevenue] = useState("");
  const [formNotes, setFormNotes] = useState("");
  const [formErrors, setFormErrors] = useState<any>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Load Trips
  const fetchTrips = async () => {
    setIsLoading(true);
    try {
      const params = new URLSearchParams({
        search,
        status: statusFilter,
        vehicleId: vehicleFilter,
        driverId: driverFilter,
        dateRange: dateRangeFilter,
        sort: sortField,
        order: sortOrder,
        page: currentPage.toString(),
        limit: itemsPerPage.toString()
      });

      const res = await fetch(`/api/trips?${params.toString()}`);
      if (!res.ok) throw new Error("Failed to query dispatches board");
      const data = await res.json();
      setTrips(data.trips);
      setTotalPages(data.totalPages || 1);
      setTotalCount(data.totalCount || 0);
    } catch (err: any) {
      showToast(err.message || "Error fetching dispatches board", "error");
    } finally {
      setIsLoading(false);
    }
  };

  // Load Drivers and Vehicles lists for filter select options and eligible lists
  const fetchSelectors = async () => {
    try {
      // Query first page of drivers/vehicles directory
      const [resDrivers, resVehicles] = await Promise.all([
        fetch("/api/drivers?limit=100"),
        fetch("/api/vehicles?limit=100")
      ]);
      if (resDrivers.ok) {
        const d = await resDrivers.json();
        setDriversList(d.drivers || []);
      }
      if (resVehicles.ok) {
        const v = await resVehicles.json();
        setVehiclesList(v.vehicles || []);
      }
    } catch (err) {
      console.error("Failed to load selectors lists", err);
    }
  };

  useEffect(() => {
    fetchTrips();
  }, [search, statusFilter, vehicleFilter, driverFilter, dateRangeFilter, sortField, sortOrder, currentPage]);

  useEffect(() => {
    fetchSelectors();
  }, []);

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

  // Checkbox selections
  const toggleSelectRow = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === trips.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(trips.map((t) => t.id));
    }
  };

  // Delete trip (draft state only)
  const triggerDelete = (id: string) => {
    setIsDeleteModalOpen(id);
  };

  const executeDelete = async () => {
    if (!isDeleteModalOpen) return;
    try {
      const res = await fetch(`/api/trips/${isDeleteModalOpen}`, {
        method: "DELETE"
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to remove dispatch record");
      }
      showToast(data.message || "Draft dispatch removed", "success");
      setIsDeleteModalOpen(null);
      setSelectedIds([]);
      fetchTrips();
    } catch (err: any) {
      showToast(err.message || "Delete transaction failed", "error");
    }
  };

  // CSV Export
  const triggerCsvExport = () => {
    const params = new URLSearchParams({
      search,
      status: statusFilter,
      vehicleId: vehicleFilter,
      driverId: driverFilter,
      dateRange: dateRangeFilter,
      sort: sortField,
      order: sortOrder,
      export: "csv"
    });
    window.open(`/api/trips?${params.toString()}`, "_blank");
    showToast("Dispatches board exported successfully.", "success");
  };

  // Bulk Export CSV
  const triggerBulkCsvExport = () => {
    if (selectedIds.length === 0) return;
    const selectedTrips = trips.filter((t) => selectedIds.includes(t.id));
    let csvContent = "Trip Number,OriginAddress,DestinationAddress,Vehicle,Driver,Cargo Type,Cargo Weight (kg),Planned Distance (km),Revenue ($),Status\n";
    selectedTrips.forEach((t) => {
      csvContent += `"${t.tripNumber}","${t.originAddress}","${t.destinationAddress}","${t.vehicle?.name}","${t.driver?.name}","${t.cargoType}",${t.cargoWeight},${t.estimatedDistanceKm},${t.revenue},"${t.status}"\n`;
    });

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `bulk_dispatches_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast(`Exported ${selectedIds.length} dispatches to CSV.`, "success");
  };

  // Submit Draft Dispatch form
  const handleCreateTripSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errors: any = {};

    if (!formDriver) errors.driver = "Select an assigned driver.";
    if (!formVehicle) errors.vehicle = "Select an assigned vehicle.";
    if (!formOrigin) errors.origin = "Origin address is required.";
    if (!formDest) errors.dest = "Destination address is required.";
    if (!formStart) errors.start = "Scheduled start date is required.";
    if (!formEnd) errors.end = "Scheduled end date is required.";
    if (!formDistance || parseFloat(formDistance) <= 0) errors.distance = "Provide positive planned distance.";
    if (!formCargoWeight || parseFloat(formCargoWeight) <= 0) errors.weight = "Provide positive cargo weight.";

    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      showToast("Please resolve validation check warnings.", "error");
      return;
    }

    setFormErrors({});
    setIsSubmitting(true);

    try {
      const res = await fetch("/api/trips", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          driverId: formDriver,
          vehicleId: formVehicle,
          originAddress: formOrigin,
          destinationAddress: formDest,
          scheduledStart: formStart,
          scheduledEnd: formEnd,
          estimatedDistanceKm: formDistance,
          cargoType: formCargoType || "General Cargo",
          cargoWeight: formCargoWeight,
          revenue: formRevenue || "0",
          notes: formNotes
        })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Create trip failed.");

      showToast(`Trip ${data.trip.tripNumber} registered as Draft.`, "success");
      setIsCreateDrawerOpen(false);
      
      // Reset form
      setFormDriver("");
      setFormVehicle("");
      setFormOrigin("");
      setFormDest("");
      setFormStart("");
      setFormEnd("");
      setFormDistance("");
      setFormCargoType("");
      setFormCargoWeight("");
      setFormRevenue("");
      setFormNotes("");
      
      fetchTrips();
    } catch (err: any) {
      showToast(err.message || "Failed to create trip", "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Dynamic filter for eligible selection dropdowns (Odoo constraints)
  // Eligible Drivers: status = Available, CDL license not expired
  const eligibleDrivers = driversList.filter((d) => {
    const isAvailable = d.status === "Available";
    const isNotExpired = new Date(d.licenseExpiryDate).getTime() > Date.now();
    return isAvailable && isNotExpired;
  });

  // Eligible Vehicles: status = Available (neither Retired, In_Shop, or On_Trip)
  const eligibleVehicles = vehiclesList.filter((v) => {
    return v.status === "Available";
  });

  // Check real-time cargo capacity warning
  const selectedVehicleObj = vehiclesList.find((v) => v.id === formVehicle);
  const isCargoOverload = !!(
    selectedVehicleObj &&
    formCargoWeight &&
    parseFloat(formCargoWeight) > Number(selectedVehicleObj.maxLoadCapacity)
  );

  const getStatusColor = (s: string) => {
    if (s === "Draft") return "var(--text-muted)";
    if (s === "Dispatched") return "var(--primary)";
    if (s === "Completed") return "var(--color-success)";
    return "var(--color-danger)";
  };

  return (
    <div className="tripsContainer">
      {/* 1. TITLE HEADER & BUTTONS */}
      <div className="driversHeader">
        <div className="driversTitleSection">
          <h1>Dispatches Board</h1>
          <p>Schedule dispatches, review vehicle cargo limits, audit operator CDL expiries, and track shipments</p>
        </div>
        <div className="headerActions">
          <div className="toggleViewWrapper">
            <button className={`toggleBtn ${viewMode === "table" ? "toggleBtnActive" : ""}`} onClick={() => setViewMode("table")} title="Table list grid">
              <List size={14} />
            </button>
            <button className={`toggleBtn ${viewMode === "card" ? "toggleBtnActive" : ""}`} onClick={() => setViewMode("card")} title="Dispatches card board">
              <LayoutGrid size={14} />
            </button>
          </div>
          <button className="actionBtn actionBtnSecondary" onClick={triggerCsvExport}>
            <Download size={14} />
            <span>Export CSV</span>
          </button>
          <button className="actionBtn actionBtnPrimary" onClick={() => setIsCreateDrawerOpen(true)}>
            <Plus size={14} />
            <span>Add Dispatch</span>
          </button>
        </div>
      </div>

      {/* 2. ADVANCED FILTERS ROW */}
      <div className="glass-panel searchFilterCard">
        <div className="searchFiltersRow">
          {/* Dispatch search */}
          <div style={{ display: "flex", alignItems: "center", background: "var(--bg-app)", border: "1px solid var(--border-card)", padding: "0.5rem 0.875rem", borderRadius: "8px", gap: "0.5rem", flex: 1.2, minWidth: "200px" }}>
            <Search size={16} style={{ color: "var(--text-muted)" }} />
            <input
              type="text"
              placeholder="Search by trip serial, cargo, address..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setCurrentPage(1);
              }}
              style={{ background: "transparent", border: "none", outline: "none", fontSize: "0.85rem", color: "var(--text-main)", width: "100%" }}
            />
          </div>

          {/* Status filter */}
          <select
            value={statusFilter}
            onChange={(e) => { setStatusFilter(e.target.value); setCurrentPage(1); }}
            style={{ padding: "0.5rem 1rem", borderRadius: "8px", border: "1px solid var(--border-card)", background: "var(--bg-app)", color: "var(--text-main)", fontSize: "0.85rem", cursor: "pointer", minWidth: "130px" }}
          >
            <option value="">All Statuses</option>
            <option value="Draft">Draft</option>
            <option value="Dispatched">Dispatched</option>
            <option value="Completed">Completed</option>
            <option value="Cancelled">Cancelled</option>
          </select>

          {/* Vehicle filter */}
          <select
            value={vehicleFilter}
            onChange={(e) => { setVehicleFilter(e.target.value); setCurrentPage(1); }}
            style={{ padding: "0.5rem 1rem", borderRadius: "8px", border: "1px solid var(--border-card)", background: "var(--bg-app)", color: "var(--text-main)", fontSize: "0.85rem", cursor: "pointer", minWidth: "150px" }}
          >
            <option value="">All Vehicles</option>
            {vehiclesList.map(v => (
              <option key={v.id} value={v.id}>{v.name} ({v.registrationNumber})</option>
            ))}
          </select>

          {/* Driver filter */}
          <select
            value={driverFilter}
            onChange={(e) => { setDriverFilter(e.target.value); setCurrentPage(1); }}
            style={{ padding: "0.5rem 1rem", borderRadius: "8px", border: "1px solid var(--border-card)", background: "var(--bg-app)", color: "var(--text-main)", fontSize: "0.85rem", cursor: "pointer", minWidth: "150px" }}
          >
            <option value="">All Drivers</option>
            {driversList.map(d => (
              <option key={d.id} value={d.id}>{d.name}</option>
            ))}
          </select>

          {/* Date range filter */}
          <select
            value={dateRangeFilter}
            onChange={(e) => { setDateRangeFilter(e.target.value); setCurrentPage(1); }}
            style={{ padding: "0.5rem 1rem", borderRadius: "8px", border: "1px solid var(--border-card)", background: "var(--bg-app)", color: "var(--text-main)", fontSize: "0.85rem", cursor: "pointer", minWidth: "130px" }}
          >
            <option value="">All Dates</option>
            <option value="today">Scheduled Today</option>
            <option value="7days">Next 7 Days</option>
            <option value="30days">Next 30 Days</option>
          </select>

          <button onClick={fetchTrips} style={{ display: "inline-flex", alignItems: "center", justifyItems: "center", padding: "0.5rem", borderRadius: "8px", border: "1px solid var(--border-card)", background: "var(--bg-card)", color: "var(--text-main)", cursor: "pointer" }}>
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
        
        /* 3.1 TABLE DISPATCH LIST */
        <div className="glass-panel gridCard">
          <div className="gridScrollContainer">
            <table className="enterpriseTable">
              <colgroup>
                <col style={{ width: `${colWidths.select}px` }} />
                <col style={{ width: `${colWidths.tripNum}px` }} />
                <col style={{ width: `${colWidths.origin}px` }} />
                <col style={{ width: `${colWidths.destination}px` }} />
                <col style={{ width: `${colWidths.vehicle}px` }} />
                <col style={{ width: `${colWidths.driver}px` }} />
                <col style={{ width: `${colWidths.cargo}px` }} />
                <col style={{ width: `${colWidths.distance}px` }} />
                <col style={{ width: `${colWidths.revenue}px` }} />
                <col style={{ width: `${colWidths.status}px` }} />
                <col style={{ width: `${colWidths.actions}px` }} />
              </colgroup>
              <thead>
                <tr>
                  <th>
                    <input
                      type="checkbox"
                      checked={selectedIds.length > 0 && selectedIds.length === trips.length}
                      onChange={toggleSelectAll}
                      style={{ cursor: "pointer" }}
                    />
                  </th>
                  <th>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                      <span onClick={() => handleSort("tripNumber")} style={{ cursor: "pointer", display: "flex", alignItems: "center", gap: "0.25rem" }}>
                        Trip # {sortField === "tripNumber" && <ChevronDown size={12} style={{ transform: sortOrder === "asc" ? "rotate(180deg)" : "none" }} />}
                      </span>
                      <div className="columnResizer" onMouseDown={(e) => startResize(e, "tripNum")} />
                    </div>
                  </th>
                  <th>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                      <span onClick={() => handleSort("originAddress")} style={{ cursor: "pointer", display: "flex", alignItems: "center", gap: "0.25rem" }}>
                        Origin Address {sortField === "originAddress" && <ChevronDown size={12} style={{ transform: sortOrder === "asc" ? "rotate(180deg)" : "none" }} />}
                      </span>
                      <div className="columnResizer" onMouseDown={(e) => startResize(e, "origin")} />
                    </div>
                  </th>
                  <th>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                      <span onClick={() => handleSort("destinationAddress")} style={{ cursor: "pointer", display: "flex", alignItems: "center", gap: "0.25rem" }}>
                        Destination {sortField === "destinationAddress" && <ChevronDown size={12} style={{ transform: sortOrder === "asc" ? "rotate(180deg)" : "none" }} />}
                      </span>
                      <div className="columnResizer" onMouseDown={(e) => startResize(e, "destination")} />
                    </div>
                  </th>
                  <th>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                      <span onClick={() => handleSort("vehicle.name")} style={{ cursor: "pointer", display: "flex", alignItems: "center", gap: "0.25rem" }}>
                        Vehicle {sortField === "vehicle.name" && <ChevronDown size={12} style={{ transform: sortOrder === "asc" ? "rotate(180deg)" : "none" }} />}
                      </span>
                      <div className="columnResizer" onMouseDown={(e) => startResize(e, "vehicle")} />
                    </div>
                  </th>
                  <th>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                      <span onClick={() => handleSort("driver.name")} style={{ cursor: "pointer", display: "flex", alignItems: "center", gap: "0.25rem" }}>
                        Driver {sortField === "driver.name" && <ChevronDown size={12} style={{ transform: sortOrder === "asc" ? "rotate(180deg)" : "none" }} />}
                      </span>
                      <div className="columnResizer" onMouseDown={(e) => startResize(e, "driver")} />
                    </div>
                  </th>
                  <th>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                      <span onClick={() => handleSort("cargoWeight")} style={{ cursor: "pointer", display: "flex", alignItems: "center", gap: "0.25rem" }}>
                        Weight (kg) {sortField === "cargoWeight" && <ChevronDown size={12} style={{ transform: sortOrder === "asc" ? "rotate(180deg)" : "none" }} />}
                      </span>
                      <div className="columnResizer" onMouseDown={(e) => startResize(e, "cargo")} />
                    </div>
                  </th>
                  <th>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                      <span onClick={() => handleSort("estimatedDistanceKm")} style={{ cursor: "pointer", display: "flex", alignItems: "center", gap: "0.25rem" }}>
                        Distance {sortField === "estimatedDistanceKm" && <ChevronDown size={12} style={{ transform: sortOrder === "asc" ? "rotate(180deg)" : "none" }} />}
                      </span>
                      <div className="columnResizer" onMouseDown={(e) => startResize(e, "distance")} />
                    </div>
                  </th>
                  <th>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                      <span onClick={() => handleSort("revenue")} style={{ cursor: "pointer", display: "flex", alignItems: "center", gap: "0.25rem" }}>
                        Revenue {sortField === "revenue" && <ChevronDown size={12} style={{ transform: sortOrder === "asc" ? "rotate(180deg)" : "none" }} />}
                      </span>
                      <div className="columnResizer" onMouseDown={(e) => startResize(e, "revenue")} />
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
                    <span>Track</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {trips.map((t) => (
                  <tr key={t.id} style={{ backgroundColor: selectedIds.includes(t.id) ? "rgba(99, 102, 241, 0.05)" : "transparent" }}>
                    <td>
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(t.id)}
                        onChange={() => toggleSelectRow(t.id)}
                        style={{ cursor: "pointer" }}
                      />
                    </td>
                    <td><strong>{t.tripNumber}</strong></td>
                    <td>{t.originAddress.split(",")[0]}</td>
                    <td>{t.destinationAddress.split(",")[0]}</td>
                    <td>{t.vehicle?.name}</td>
                    <td>{t.driver?.name}</td>
                    <td>{t.cargoType} ({Number(t.cargoWeight).toLocaleString()} kg)</td>
                    <td>{Number(t.estimatedDistanceKm).toFixed(0)} km</td>
                    <td><strong>${Number(t.revenue).toLocaleString()}</strong></td>
                    <td>
                      <span style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem", padding: "0.2rem 0.5rem", borderRadius: "4px", fontSize: "0.725rem", fontWeight: 700, textTransform: "uppercase", backgroundColor: getStatusColor(t.status) + "20", color: getStatusColor(t.status) }}>
                        <span style={{ width: "6px", height: "6px", borderRadius: "50%", backgroundColor: getStatusColor(t.status) }} />
                        <span>{t.status}</span>
                      </span>
                    </td>
                    <td style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
                      <Link href={`/dashboard/trips/${t.id}`} style={{ color: "var(--primary)", display: "inline-flex", alignItems: "center", textDecoration: "none" }} title="Track Details">
                        <Compass size={14} />
                      </Link>
                      {t.status === "Draft" && (
                        <button onClick={() => triggerDelete(t.id)} style={{ background: "transparent", border: "none", color: "var(--color-danger)", cursor: "pointer", display: "inline-flex", padding: 0 }} title="Delete Draft">
                          <Trash2 size={14} />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
                {trips.length === 0 && (
                  <tr>
                    <td colSpan={11} style={{ padding: "4rem 1rem", textAlign: "center" }}>
                      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "1rem", color: "var(--text-muted)" }}>
                        <Route size={48} strokeWidth={1} opacity={0.6} />
                        <strong style={{ fontSize: "1rem", color: "var(--text-main)" }}>No dispatch dispatches logged</strong>
                        <p style={{ fontSize: "0.825rem", maxWidth: "320px", lineHeight: 1.4 }}>
                          Adjust filters or scheduled start dates to browse history logs.
                        </p>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderTop: "1px solid var(--border-muted)", padding: "1rem 1.5rem" }}>
              <span style={{ fontSize: "0.825rem", color: "var(--text-muted)" }}>
                Page <strong>{currentPage}</strong> of <strong>{totalPages}</strong> ({totalCount} total dispatches)
              </span>
              <div style={{ display: "flex", gap: "0.5rem" }}>
                <button onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))} disabled={currentPage === 1} className="actionBtn actionBtnSecondary" style={{ padding: "0.4rem 0.75rem", opacity: currentPage === 1 ? 0.4 : 1 }}><ChevronLeft size={14} /></button>
                <button onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages))} disabled={currentPage === totalPages} className="actionBtn actionBtnSecondary" style={{ padding: "0.4rem 0.75rem", opacity: currentPage === totalPages ? 0.4 : 1 }}><ChevronRight size={14} /></button>
              </div>
            </div>
          )}
        </div>
      ) : (
        
        /* 3.2 CARD DISPATCH GRID */
        <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
          <div className="cardsGrid">
            {trips.map((t) => (
              <div key={t.id} className="glass-panel driverGlassCard" style={{ border: selectedIds.includes(t.id) ? "1.5px solid var(--primary)" : "1px solid var(--border-card)" }}>
                <div style={{ position: "absolute", top: "1rem", right: "1rem" }}>
                  <input
                    type="checkbox"
                    checked={selectedIds.includes(t.id)}
                    onChange={() => toggleSelectRow(t.id)}
                    style={{ cursor: "pointer" }}
                  />
                </div>
                
                <div style={{ display: "flex", flexDirection: "column", gap: "0.25rem" }}>
                  <span style={{ fontSize: "0.7rem", color: "var(--text-muted)", fontWeight: 700 }}>Serial ID</span>
                  <h3 style={{ fontSize: "1.1rem", fontWeight: 850 }}>{t.tripNumber}</h3>
                </div>

                <div className="cardMetricsRow" style={{ gridTemplateColumns: "1fr" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                    <MapPin size={12} style={{ color: "var(--primary)" }} />
                    <span style={{ fontSize: "0.8rem", fontWeight: 650 }}>{t.originAddress.split(",")[0]} &rarr; {t.destinationAddress.split(",")[0]}</span>
                  </div>
                </div>

                <div className="cardMetricsRow">
                  <div>
                    <span className="cardMetricLabel">Cargo Type</span>
                    <p className="cardMetricVal">{t.cargoType} ({Number(t.cargoWeight).toLocaleString()} kg)</p>
                  </div>
                  <div>
                    <span className="cardMetricLabel">Planned Distance</span>
                    <p className="cardMetricVal">{Number(t.estimatedDistanceKm).toFixed(0)} km</p>
                  </div>
                  <div>
                    <span className="cardMetricLabel">Revenue</span>
                    <p className="cardMetricVal" style={{ color: "var(--color-success)", fontWeight: 700 }}>
                      ${Number(t.revenue).toLocaleString()}
                    </p>
                  </div>
                  <div>
                    <span className="cardMetricLabel">Lifecycle status</span>
                    <p className="cardMetricVal" style={{ color: getStatusColor(t.status), fontWeight: 700 }}>
                      {t.status}
                    </p>
                  </div>
                </div>

                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "0.5rem" }}>
                  <div style={{ display: "flex", gap: "0.5rem", fontSize: "0.75rem", color: "var(--text-muted)" }}>
                    <Calendar size={12} />
                    <span>{new Date(t.scheduledStart).toLocaleDateString([], { month: "short", day: "numeric" })}</span>
                  </div>
                  <Link href={`/dashboard/trips/${t.id}`} className="actionBtn actionBtnSecondary" style={{ padding: "0.4rem 0.85rem", fontSize: "0.75rem" }}>
                    Track Dispatch
                  </Link>
                </div>
              </div>
            ))}
          </div>

          {totalPages > 1 && (
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ fontSize: "0.825rem", color: "var(--text-muted)" }}>
                Showing page <strong>{currentPage}</strong> of <strong>{totalPages}</strong> ({totalCount} dispatches)
              </span>
              <div style={{ display: "flex", gap: "0.5rem" }}>
                <button onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))} disabled={currentPage === 1} className="actionBtn actionBtnSecondary" style={{ padding: "0.4rem 0.75rem", opacity: currentPage === 1 ? 0.4 : 1 }}><ChevronLeft size={14} /></button>
                <button onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages))} disabled={currentPage === totalPages} className="actionBtn actionBtnSecondary" style={{ padding: "0.4rem 0.75rem", opacity: currentPage === totalPages ? 0.4 : 1 }}><ChevronRight size={14} /></button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 4. BULK OPERATIONS FLOAT BAR */}
      {selectedIds.length > 0 && (
        <div className="bulkActionBar">
          <span className="bulkInfoText">
            <strong>{selectedIds.length}</strong> dispatches selected
          </span>
          <div className="bulkActionsList">
            <button className="actionBtn actionBtnSecondary" onClick={triggerBulkCsvExport} style={{ padding: "0.5rem 1rem", border: "1px solid rgba(255,255,255,0.2)", background: "rgba(255,255,255,0.05)" }}>
              <Download size={14} />
              <span>Bulk Export</span>
            </button>
          </div>
        </div>
      )}

      {/* 5. CREATE DRAFT DISPATCH DRAWER SLIDE-OVER */}
      {isCreateDrawerOpen && (
        <div className="drawerOverlay" onClick={() => setIsCreateDrawerOpen(false)}>
          <div className="drawerPanel" onClick={(e) => e.stopPropagation()}>
            <div className="drawerHeader">
              <h2>Schedule Dispatch Trip</h2>
              <button className="drawerCloseBtn" onClick={() => setIsCreateDrawerOpen(false)}><X size={18} /></button>
            </div>

            <form onSubmit={handleCreateTripSubmit} style={{ display: "flex", flexDirection: "column", height: "100%" }}>
              <div className="drawerBody">
                
                {/* Vehicle Selection */}
                <div className="formGroup">
                  <label className="formLabel">Assign Eligible Vehicle *</label>
                  <select className="formSelect" value={formVehicle} onChange={(e) => setFormVehicle(e.target.value)}>
                    <option value="">Select vehicle...</option>
                    {eligibleVehicles.map(v => (
                      <option key={v.id} value={v.id}>{v.name} ({v.registrationNumber}) — Cap: {Number(v.maxLoadCapacity).toLocaleString()} kg</option>
                    ))}
                  </select>
                  {formErrors.vehicle && <span className="formError">{formErrors.vehicle}</span>}
                </div>

                {/* Driver Selection */}
                <div className="formGroup">
                  <label className="formLabel">Assign Eligible Driver *</label>
                  <select className="formSelect" value={formDriver} onChange={(e) => setFormDriver(e.target.value)}>
                    <option value="">Select driver...</option>
                    {eligibleDrivers.map(d => (
                      <option key={d.id} value={d.id}>{d.name} ({d.licenseCategory})</option>
                    ))}
                  </select>
                  {formErrors.driver && <span className="formError">{formErrors.driver}</span>}
                </div>

                {/* Cargo Type */}
                <div className="formGroup">
                  <label className="formLabel">Cargo Description</label>
                  <input type="text" className="formInput" placeholder="e.g. Electronic Materials, Valves" value={formCargoType} onChange={(e) => setFormCargoType(e.target.value)} />
                </div>

                {/* Cargo Weight */}
                <div className="formGroup">
                  <label className="formLabel">Cargo Weight (kg) *</label>
                  <input type="number" className="formInput" placeholder="e.g. 5000" value={formCargoWeight} onChange={(e) => setFormCargoWeight(e.target.value)} />
                  {formErrors.weight && <span className="formError">{formErrors.weight}</span>}
                  
                  {/* Real-time Cargo Capacity Validation Alert */}
                  {isCargoOverload && (
                    <div className="warningBannerRow">
                      <AlertTriangle size={14} />
                      <span>Warning: Weight exceeds selected vehicle maximum load capacity ({Number(selectedVehicleObj.maxLoadCapacity).toLocaleString()} kg).</span>
                    </div>
                  )}
                </div>

                {/* Source Origin Address */}
                <div className="formGroup">
                  <label className="formLabel">Source Origin Address *</label>
                  <input type="text" className="formInput" placeholder="e.g. Austin Warehouse, TX" value={formOrigin} onChange={(e) => setFormOrigin(e.target.value)} />
                  {formErrors.origin && <span className="formError">{formErrors.origin}</span>}
                </div>

                {/* Destination Address */}
                <div className="formGroup">
                  <label className="formLabel">Destination Port Address *</label>
                  <input type="text" className="formInput" placeholder="e.g. Houston Terminal, TX" value={formDest} onChange={(e) => setFormDest(e.target.value)} />
                  {formErrors.dest && <span className="formError">{formErrors.dest}</span>}
                </div>

                {/* Planned Distance */}
                <div className="formGroup">
                  <label className="formLabel">Planned Distance (km) *</label>
                  <input type="number" className="formInput" placeholder="e.g. 380" value={formDistance} onChange={(e) => setFormDistance(e.target.value)} />
                  {formErrors.distance && <span className="formError">{formErrors.distance}</span>}
                </div>

                {/* Planned Start Time */}
                <div className="formGroup">
                  <label className="formLabel">Planned Dispatch Time *</label>
                  <input type="datetime-local" className="formInput" value={formStart} onChange={(e) => setFormStart(e.target.value)} />
                  {formErrors.start && <span className="formError">{formErrors.start}</span>}
                </div>

                {/* Planned End Time */}
                <div className="formGroup">
                  <label className="formLabel">Planned Arrival Time *</label>
                  <input type="datetime-local" className="formInput" value={formEnd} onChange={(e) => setFormEnd(e.target.value)} />
                  {formErrors.end && <span className="formError">{formErrors.end}</span>}
                </div>

                {/* Planned Revenue */}
                <div className="formGroup">
                  <label className="formLabel">Planned Trip Revenue ($)</label>
                  <input type="number" className="formInput" placeholder="e.g. 850" value={formRevenue} onChange={(e) => setFormRevenue(e.target.value)} />
                </div>

                {/* Dispatch Notes */}
                <div className="formGroup">
                  <label className="formLabel">Dispatch Notes</label>
                  <textarea className="formInput" placeholder="Special delivery instructions..." value={formNotes} onChange={(e) => setFormNotes(e.target.value)} style={{ height: "60px", resize: "none" }} />
                </div>
              </div>

              <div className="drawerFooter">
                <button type="button" className="actionBtn actionBtnSecondary" onClick={() => setIsCreateDrawerOpen(false)}>Cancel</button>
                <button type="submit" className="actionBtn actionBtnPrimary" disabled={isSubmitting || isCargoOverload}>
                  {isSubmitting ? "Scheduling..." : "Create Draft Dispatch"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 6. DELETE CONFIRMATION DIALOG MODAL */}
      {isDeleteModalOpen && (
        <div className="modalOverlay" onClick={() => setIsDeleteModalOpen(null)}>
          <div className="glass-panel modalContent" onClick={(e) => e.stopPropagation()} style={{ maxWidth: "400px" }}>
            <div style={{ display: "flex", gap: "1rem", alignItems: "flex-start" }}>
              <div style={{ width: "40px", height: "40px", borderRadius: "50%", background: "var(--color-danger-bg)", color: "var(--color-danger)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                <AlertTriangle size={20} />
              </div>
              <div>
                <h3 style={{ fontSize: "1.05rem", fontWeight: 700, margin: 0 }}>Remove Draft Dispatch</h3>
                <p style={{ color: "var(--text-muted)", fontSize: "0.85rem", marginTop: "0.5rem", lineHeight: 1.4 }}>
                  Are you sure you want to delete this draft dispatch? This action is permanent.
                </p>
              </div>
            </div>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.5rem" }}>
              <button className="actionBtn actionBtnSecondary" onClick={() => setIsDeleteModalOpen(null)}>Cancel</button>
              <button className="actionBtn actionBtnPrimary" onClick={executeDelete} style={{ background: "var(--color-danger)" }}>
                Delete Dispatch
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
