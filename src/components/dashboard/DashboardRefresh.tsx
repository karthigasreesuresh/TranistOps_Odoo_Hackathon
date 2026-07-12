"use client";

import React, { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw, Clock } from "lucide-react";

export default function DashboardRefresh() {
  const router = useRouter();
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<string>("");
  const [intervalOption, setIntervalOption] = useState<string>("off");
  
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  const getTimestamp = () => {
    const now = new Date();
    return now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
  };

  const handleRefresh = () => {
    setIsRefreshing(true);
    router.refresh();
    
    setTimeout(() => {
      setIsRefreshing(false);
      setLastUpdated(getTimestamp());
    }, 850);
  };

  // Initialize timestamp on mount
  useEffect(() => {
    setLastUpdated(getTimestamp());
  }, []);

  // Handle auto-refresh interval configuration
  useEffect(() => {
    // Clear old interval
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }

    if (intervalOption === "off") return;

    let timeMs = 30000; // default 30s
    if (intervalOption === "60s") timeMs = 60000;
    if (intervalOption === "5m") timeMs = 300000;

    timerRef.current = setInterval(() => {
      handleRefresh();
    }, timeMs);

    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    };
  }, [intervalOption]);

  return (
    <div style={{ display: "flex", alignItems: "center", gap: "1rem", flexWrap: "wrap" }}>
      {/* Last Updated Timestamp */}
      {lastUpdated && (
        <div style={{ display: "flex", alignItems: "center", gap: "0.35rem", fontSize: "0.775rem", color: "var(--text-muted)", fontWeight: 500 }}>
          <Clock size={12} />
          <span>Last Updated: {lastUpdated}</span>
        </div>
      )}

      {/* Auto-Refresh Select Dropdown */}
      <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
        <span style={{ fontSize: "0.75rem", fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.02em" }}>Auto Refresh</span>
        <select
          value={intervalOption}
          onChange={(e) => setIntervalOption(e.target.value)}
          style={{
            padding: "0.45rem 0.65rem",
            borderRadius: "6px",
            border: "1px solid var(--border-card)",
            background: "var(--bg-card)",
            color: "var(--text-main)",
            fontSize: "0.8rem",
            fontWeight: 600,
            cursor: "pointer",
            outline: "none",
            backdropFilter: "blur(10px)"
          }}
        >
          <option value="off">Off</option>
          <option value="30s">30 Seconds</option>
          <option value="60s">1 Minute</option>
          <option value="5m">5 Minutes</option>
        </select>
      </div>

      {/* Manual Refresh Trigger */}
      <button
        onClick={handleRefresh}
        className="refreshButton"
        disabled={isRefreshing}
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: "0.5rem",
          padding: "0.5rem 1rem",
          background: "var(--bg-card)",
          border: "1px solid var(--border-card)",
          borderRadius: "8px",
          fontSize: "0.8rem",
          fontWeight: 600,
          cursor: "pointer",
          color: "var(--text-main)",
          transition: "all 0.2s ease",
          opacity: isRefreshing ? 0.7 : 1,
          backdropFilter: "blur(10px)"
        }}
      >
        <RefreshCw
          size={12}
          style={{
            transition: "transform 0.8s ease",
            transform: isRefreshing ? "rotate(360deg)" : "rotate(0deg)",
            animation: isRefreshing ? "spin 0.8s linear infinite" : "none"
          }}
        />
        <span>{isRefreshing ? "Refreshing..." : "Sync"}</span>
      </button>
    </div>
  );
}
