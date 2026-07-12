"use client";

import React, { useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Search, Calendar, MapPin, Truck, ShieldAlert, Users, Navigation } from "lucide-react";
import styles from "./DashboardFilters.module.css";

export default function DashboardFilters() {
  const router = useRouter();
  const searchParams = useSearchParams();

  // Local state initialized from URL params
  const [search, setSearch] = useState(searchParams.get("search") || "");
  const [region, setRegion] = useState(searchParams.get("region") || "");
  const [type, setType] = useState(searchParams.get("type") || "");
  const [status, setStatus] = useState(searchParams.get("status") || "");
  const [driverStatus, setDriverStatus] = useState(searchParams.get("driverStatus") || "");
  const [tripStatus, setTripStatus] = useState(searchParams.get("tripStatus") || "");
  const [dateRange, setDateRange] = useState(searchParams.get("dateRange") || "30days");

  // Apply filters by pushing to URL
  const applyFilters = () => {
    const params = new URLSearchParams();
    if (search) params.set("search", search);
    if (region) params.set("region", region);
    if (type) params.set("type", type);
    if (status) params.set("status", status);
    if (driverStatus) params.set("driverStatus", driverStatus);
    if (tripStatus) params.set("tripStatus", tripStatus);
    if (dateRange) params.set("dateRange", dateRange);

    router.push(`/dashboard?${params.toString()}`);
  };

  // Debounced search trigger
  useEffect(() => {
    const timer = setTimeout(() => {
      applyFilters();
    }, 450);

    return () => clearTimeout(timer);
  }, [search]);

  // Direct trigger on select changes
  useEffect(() => {
    applyFilters();
  }, [region, type, status, driverStatus, tripStatus, dateRange]);

  return (
    <div className={`glass-panel ${styles.filtersContainer}`}>
      {/* Search Filter */}
      <div className={styles.filterGroup} style={{ flex: 1.5 }}>
        <label className={styles.filterLabel}>Search Logs / Trips</label>
        <div className={styles.inputWrapper}>
          <Search size={16} className={styles.inputIcon} />
          <input
            type="text"
            className={styles.filterInput}
            placeholder="Search by keywords..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {/* Region Filter */}
      <div className={styles.filterGroup}>
        <label className={styles.filterLabel}>Region</label>
        <div className={styles.inputWrapper}>
          <MapPin size={16} className={styles.inputIcon} />
          <select
            className={styles.filterSelect}
            value={region}
            onChange={(e) => setRegion(e.target.value)}
          >
            <option value="">All Regions</option>
            <option value="TX">Texas (TX)</option>
            <option value="CA">California (CA)</option>
            <option value="FL">Florida (FL)</option>
          </select>
        </div>
      </div>

      {/* Vehicle Type Filter */}
      <div className={styles.filterGroup}>
        <label className={styles.filterLabel}>Vehicle Type</label>
        <div className={styles.inputWrapper}>
          <Truck size={16} className={styles.inputIcon} />
          <select
            className={styles.filterSelect}
            value={type}
            onChange={(e) => setType(e.target.value)}
          >
            <option value="">All Types</option>
            <option value="Semi Truck">Semi Truck</option>
            <option value="Flatbed">Flatbed</option>
            <option value="Cargo Van">Cargo Van</option>
          </select>
        </div>
      </div>

      {/* Vehicle Status Filter */}
      <div className={styles.filterGroup}>
        <label className={styles.filterLabel}>Vehicle Status</label>
        <div className={styles.inputWrapper}>
          <ShieldAlert size={16} className={styles.inputIcon} />
          <select
            className={styles.filterSelect}
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="">All Statuses</option>
            <option value="Available">Available</option>
            <option value="On Trip">On Trip</option>
            <option value="In Shop">In Shop</option>
            <option value="Retired">Retired</option>
          </select>
        </div>
      </div>

      {/* Driver Status Filter */}
      <div className={styles.filterGroup}>
        <label className={styles.filterLabel}>Driver Status</label>
        <div className={styles.inputWrapper}>
          <Users size={16} className={styles.inputIcon} />
          <select
            className={styles.filterSelect}
            value={driverStatus}
            onChange={(e) => setDriverStatus(e.target.value)}
          >
            <option value="">All Statuses</option>
            <option value="Available">Available</option>
            <option value="On Trip">On Trip</option>
            <option value="Suspended">Suspended</option>
          </select>
        </div>
      </div>

      {/* Trip Status Filter */}
      <div className={styles.filterGroup}>
        <label className={styles.filterLabel}>Trip Status</label>
        <div className={styles.inputWrapper}>
          <Navigation size={16} className={styles.inputIcon} />
          <select
            className={styles.filterSelect}
            value={tripStatus}
            onChange={(e) => setTripStatus(e.target.value)}
          >
            <option value="">All Statuses</option>
            <option value="Draft">Draft</option>
            <option value="Dispatched">Dispatched</option>
            <option value="Completed">Completed</option>
            <option value="Cancelled">Cancelled</option>
          </select>
        </div>
      </div>

      {/* Date Range Filter */}
      <div className={styles.filterGroup}>
        <label className={styles.filterLabel}>Date Range</label>
        <div className={styles.inputWrapper}>
          <Calendar size={16} className={styles.inputIcon} />
          <select
            className={styles.filterSelect}
            value={dateRange}
            onChange={(e) => setDateRange(e.target.value)}
          >
            <option value="today">Today</option>
            <option value="7days">Last 7 Days</option>
            <option value="30days">Last 30 Days</option>
            <option value="12months">Last 12 Months</option>
          </select>
        </div>
      </div>
    </div>
  );
}
