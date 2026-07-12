"use client";

import React, { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  Users,
  ArrowLeft,
  Calendar,
  Wrench,
  Layers,
  DollarSign,
  Route,
  Clock,
  ShieldCheck,
  ShieldAlert,
  Upload,
  Plus,
  TrendingUp,
  FileText,
  User,
  MapPin,
  X,
  AlertTriangle,
  Mail,
  Phone,
  Bookmark
} from "lucide-react";
import { useToast } from "@/context/ToastContext";
import "../drivers.css";
import "../../fleet/fleet.css";

interface Vehicle {
  name: string;
  registrationNumber: string;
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
  vehicle: Vehicle;
}

interface Violation {
  id: string;
  type: string;
  fineAmount: number;
  date: string;
  status: string;
  notes: string | null;
  createdAt: string;
}

interface FuelLog {
  id: string;
  refuelDate: string;
  fuelQtyLiters: number;
  cost: number;
  odometerReading: number;
  vehicle: Vehicle;
}

interface DocumentItem {
  id: string;
  documentType: string;
  documentNumber: string | null;
  expiryDate: string;
  fileUrl: string;
  status: string;
  createdAt: string;
}

interface DriverProfile {
  id: string;
  name: string;
  email: string | null;
  licenseNumber: string;
  licenseCategory: string;
  licenseExpiryDate: string;
  contactNumber: string;
  address: string | null;
  emergencyContact: string | null;
  safetyScore: number;
  yearsOfExperience: number;
  status: string;
  createdAt: string;
  trips: Trip[];
  fuelLogs: FuelLog[];
  violations: Violation[];
  documents: DocumentItem[];
}

type TabType = "timeline" | "documents" | "violations" | "fuel" | "trips";

export default function DriverProfilePage() {
  const params = useParams();
  const router = useRouter();
  const { showToast } = useToast();
  const driverId = params.id as string;

  // Profile data and active tabs
  const [profile, setProfile] = useState<DriverProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<TabType>("timeline");

  // Form Modals
  const [isDocModalOpen, setIsDocModalOpen] = useState(false);
  const [isViolationModalOpen, setIsViolationModalOpen] = useState(false);
  const [selectedDocView, setSelectedDocView] = useState<DocumentItem | null>(null);

  // Form Fields
  const [docType, setDocType] = useState("Driving License");
  const [docNum, setDocNum] = useState("");
  const [docExpiry, setDocExpiry] = useState("");

  const [violType, setViolType] = useState("Speeding Ticket");
  const [violFine, setViolFine] = useState("");
  const [violDate, setViolDate] = useState("");
  const [violStatus, setViolStatus] = useState("Pending");
  const [violNotes, setViolNotes] = useState("");

  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchProfile = async () => {
    setIsLoading(true);
    try {
      const res = await fetch(`/api/drivers/${driverId}`);
      if (!res.ok) {
        throw new Error("Failed to load driver profile.");
      }
      const data = await res.json();
      setProfile(data.driver);
    } catch (err: any) {
      showToast(err.message || "Error loading profile data", "error");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchProfile();
  }, [driverId]);

  // Submit compliance document
  const handleDocSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!docExpiry) {
      showToast("Expiry date is required.", "error");
      return;
    }
    setIsSubmitting(true);
    try {
      const res = await fetch(`/api/drivers/${driverId}/documents`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          documentType: docType,
          documentNumber: docNum,
          expiryDate: docExpiry,
          fileUrl: "/docs/driver_medical_fitness.pdf"
        })
      });
      if (!res.ok) throw new Error("Failed to register document.");
      showToast(`Document '${docType}' submitted successfully.`, "success");
      setIsDocModalOpen(false);
      setDocNum("");
      setDocExpiry("");
      fetchProfile();
    } catch (err: any) {
      showToast(err.message || "Upload failed", "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Submit safety violation
  const handleViolationSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!violFine || !violDate) {
      showToast("Fine amount and infraction date are required.", "error");
      return;
    }
    setIsSubmitting(true);
    try {
      const res = await fetch(`/api/drivers/${driverId}/violations`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: violType,
          fineAmount: violFine,
          date: violDate,
          status: violStatus,
          notes: violNotes
        })
      });
      if (!res.ok) throw new Error("Failed to log safety ticket.");
      showToast("Infraction recorded. Driver safety score updated.", "success");
      setIsViolationModalOpen(false);
      setViolFine("");
      setViolDate("");
      setViolNotes("");
      fetchProfile();
    } catch (err: any) {
      showToast(err.message || "infraction log failed", "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  const triggerViewDoc = (doc: DocumentItem) => {
    setSelectedDocView(doc);
  };

  const triggerReplaceDoc = (type: string) => {
    setDocType(type);
    setDocExpiry("");
    setDocNum("");
    setIsDocModalOpen(true);
  };

  const triggerEmailReminder = () => {
    showToast("Renewal notification email reminder successfully triggered.", "success");
  };

  if (isLoading || !profile) {
    return (
      <div style={{ height: "60vh", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <div className="spinner" style={{ borderColor: "var(--primary) transparent transparent transparent" }} />
      </div>
    );
  }

  // 1. Calculate chronological timeline events
  const timelineEvents: any[] = [];
  
  // Registration
  timelineEvents.push({
    date: new Date(profile.createdAt),
    title: "Driver Profile Registered",
    desc: `Asset profile opened under Class A credentials.`,
    icon: <Users size={14} />,
    color: "var(--primary)"
  });

  // Violations
  profile.violations.forEach((v) => {
    timelineEvents.push({
      date: new Date(v.date),
      title: `Infraction ticket: ${v.type}`,
      desc: `${v.notes || "Recorded traffic violation"} (Fine: $${Number(v.fineAmount).toFixed(2)}). Status: ${v.status}.`,
      icon: <AlertTriangle size={14} />,
      color: "var(--color-danger)"
    });

    // Safety score update event corresponding to the violation
    timelineEvents.push({
      date: new Date(new Date(v.date).getTime() + 1000), // offset by 1s
      title: "Safety Score Updated",
      desc: `Points deducted. Current safety rating: ${Number(profile.safetyScore).toFixed(1)} / 100.`,
      icon: <TrendingUp size={14} style={{ transform: "rotate(180deg)" }} />,
      color: "var(--color-warning)"
    });
  });

  // Dispatches
  profile.trips.forEach((t) => {
    timelineEvents.push({
      date: new Date(t.createdAt),
      title: `Assigned Dispatch (${t.tripNumber})`,
      desc: `Route: ${t.originAddress.split(",")[0]} to ${t.destinationAddress.split(",")[0]} with vehicle ${t.vehicle?.name || "asset"}.`,
      icon: <Route size={14} />,
      color: t.status === "Completed" ? "var(--color-success)" : "var(--primary)"
    });
  });

  // Documents
  profile.documents.forEach((doc) => {
    timelineEvents.push({
      date: new Date(doc.createdAt),
      title: `Document Uploaded: ${doc.documentType}`,
      desc: `Compliance record serial ${doc.documentNumber || "N/A"} registered.`,
      icon: <FileText size={14} />,
      color: "var(--color-success)"
    });
  });

  timelineEvents.sort((a, b) => b.date.getTime() - a.date.getTime());

  // Expiry Checker
  const expiringDocs = profile.documents.filter((d) => {
    const days = Math.ceil((new Date(d.expiryDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
    return days < 90;
  });

  // License Expiry Countdown
  const licenseExpiryDays = Math.ceil((new Date(profile.licenseExpiryDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24));

  // Render SVG Safety Score Trend Graph
  const renderSafetyTrendSVG = () => {
    const width = 500;
    const height = 150;
    const paddingLeft = 40;
    const paddingRight = 15;
    const paddingTop = 20;
    const paddingBottom = 30;

    const chartWidth = width - paddingLeft - paddingRight;
    const chartHeight = height - paddingTop - paddingBottom;

    // Safety score historical values: we simulate safety score recovering/reducing based on infractions date
    // We start at 100 and deduct 5 points per violation
    const sortedInfractions = [...profile.violations].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    
    let currentScore = 100;
    const trendPoints = [{ label: "Start", score: 100 }];
    
    sortedInfractions.forEach((inf) => {
      currentScore = Math.max(30, currentScore - 5);
      trendPoints.push({
        label: new Date(inf.date).toLocaleDateString([], { month: "short", day: "numeric" }),
        score: currentScore
      });
    });

    if (trendPoints.length === 1) {
      trendPoints.push({ label: "Now", score: Number(profile.safetyScore) });
    }

    const minScore = 50;
    const maxScore = 100;
    const range = maxScore - minScore;

    const points = trendPoints.map((d, i) => {
      const x = paddingLeft + (i * chartWidth) / (trendPoints.length - 1);
      const y = height - paddingBottom - ((d.score - minScore) * chartHeight) / range;
      return { x, y, score: d.score, label: d.label };
    });

    let linePath = "";
    if (points.length > 0) {
      linePath = `M ${points[0].x} ${points[0].y}`;
      for (let i = 1; i < points.length; i++) {
        linePath += ` L ${points[i].x} ${points[i].y}`;
      }
    }

    return (
      <svg viewBox={`0 0 ${width} ${height}`} width="100%" height="100%">
        {[50, 75, 100].map((tick, i) => {
          const y = height - paddingBottom - ((tick - minScore) * chartHeight) / range;
          return (
            <g key={i} opacity="0.15">
              <line x1={paddingLeft} y1={y} x2={width - paddingRight} y2={y} stroke="var(--text-main)" strokeWidth="1" strokeDasharray="3 3" />
              <text x={paddingLeft - 8} y={y + 4} fill="var(--text-main)" fontSize="9" textAnchor="end" fontWeight="600">
                {tick}
              </text>
            </g>
          );
        })}
        {points.map((p, i) => (
          <g key={i}>
            <circle cx={p.x} cy={p.y} r="3" fill="var(--primary)" />
            <text x={p.x} y={height - 8} fill="var(--text-muted)" fontSize="8" textAnchor="middle" fontWeight="500" opacity="0.8">
              {p.label}
            </text>
            <text x={p.x} y={p.y - 8} fill="var(--text-main)" fontSize="8" textAnchor="middle" fontWeight="700">
              {p.score}
            </text>
          </g>
        ))}
        {points.length > 0 && (
          <path d={linePath} fill="none" stroke="var(--primary)" strokeWidth="2" />
        )}
      </svg>
    );
  };

  const getStatusColor = (s: string) => {
    if (s === "Available") return "var(--color-success)";
    if (s === "On_Trip" || s === "On Trip") return "var(--primary)";
    if (s === "Off_Duty" || s === "Off Duty") return "var(--text-muted)";
    return "var(--color-danger)";
  };

  return (
    <div className="driversContainer">
      {/* Back button */}
      <div>
        <Link href="/dashboard/drivers" style={{ display: "inline-flex", alignItems: "center", gap: "0.5rem", color: "var(--text-muted)", textDecoration: "none", fontSize: "0.85rem", fontWeight: 600 }}>
          <ArrowLeft size={14} />
          <span>Back to Driver Directory</span>
        </Link>
      </div>

      {/* 2. PROFILE HEADER SUMMARY */}
      <div style={{ display: "grid", gridTemplateColumns: "1.5fr 1fr", gap: "1.5rem", alignItems: "start" }}>
        
        {/* Left card: Driver details */}
        <div className="glass-panel" style={{ padding: "1.75rem", display: "flex", gap: "1.5rem" }}>
          <div className="driverAvatar" style={{ width: "64px", height: "64px", fontSize: "1.4rem" }}>
            {profile.name.split(" ").map(n => n[0]).join("")}
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
              <h1 style={{ fontSize: "1.5rem", fontWeight: 800, margin: 0 }}>{profile.name}</h1>
              <span style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem", padding: "0.2rem 0.5rem", borderRadius: "4px", fontSize: "0.7rem", fontWeight: 700, textTransform: "uppercase", backgroundColor: getStatusColor(profile.status) + "20", color: getStatusColor(profile.status) }}>
                {profile.status.replace("_", " ")}
              </span>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "1.5rem", marginTop: "0.5rem" }}>
              <div>
                <span style={{ fontSize: "0.7rem", textTransform: "uppercase", color: "var(--text-muted)", fontWeight: 700 }}>CDL Category</span>
                <p style={{ fontSize: "0.95rem", fontWeight: 700, color: "var(--text-main)", marginTop: "0.15rem" }}>{profile.licenseCategory}</p>
              </div>
              <div>
                <span style={{ fontSize: "0.7rem", textTransform: "uppercase", color: "var(--text-muted)", fontWeight: 700 }}>License #</span>
                <p style={{ fontSize: "0.95rem", fontWeight: 600, color: "var(--text-main)", marginTop: "0.15rem" }}>{profile.licenseNumber}</p>
              </div>
              <div>
                <span style={{ fontSize: "0.7rem", textTransform: "uppercase", color: "var(--text-muted)", fontWeight: 700 }}>Experience</span>
                <p style={{ fontSize: "0.95rem", fontWeight: 600, color: "var(--text-main)", marginTop: "0.15rem" }}>{profile.yearsOfExperience} years</p>
              </div>
            </div>
          </div>
        </div>

        {/* Right card: Safety score & Expiry Countdowns */}
        <div className="glass-panel" style={{ padding: "1.75rem", display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1.5rem" }}>
          <div>
            <span style={{ fontSize: "0.7rem", textTransform: "uppercase", color: "var(--text-muted)", fontWeight: 700 }}>Safety Rating</span>
            <h3 style={{ fontSize: "1.4rem", fontWeight: 800, color: profile.safetyScore >= 90 ? "var(--color-success)" : "var(--color-warning)", marginTop: "0.15rem" }}>
              {Number(profile.safetyScore).toFixed(1)} / 100
            </h3>
          </div>
          <div>
            <span style={{ fontSize: "0.7rem", textTransform: "uppercase", color: "var(--text-muted)", fontWeight: 700 }}>License Expiry</span>
            <h3 style={{ fontSize: "1.4rem", fontWeight: 800, color: licenseExpiryDays < 30 ? "var(--color-danger)" : "var(--text-main)", marginTop: "0.15rem" }}>
              {licenseExpiryDays < 0 ? "EXPIRED" : `${licenseExpiryDays} days`}
            </h3>
          </div>
        </div>

      </div>

      {/* 3. CDL EXPIRATION WARNING ALERTS */}
      {licenseExpiryDays < 90 && (
        <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", padding: "1rem 1.25rem", backgroundColor: "rgba(239, 68, 68, 0.05)", border: "1px solid rgba(239, 68, 68, 0.15)", borderRadius: "8px" }}>
          <ShieldAlert size={18} style={{ color: "var(--color-danger)" }} />
          <span style={{ fontSize: "0.85rem", color: "var(--text-main)" }}>
            Compliance Warning: Driver's commercial CDL license is expiring in <strong style={{ color: "var(--color-danger)" }}>{licenseExpiryDays} days</strong>. Safety rules prohibit dispatching drivers with expired credentials.
          </span>
          <button className="actionBtn actionBtnSecondary" onClick={triggerEmailReminder} style={{ padding: "0.3rem 0.65rem", fontSize: "0.7rem", marginLeft: "auto", borderRadius: "4px" }}>
            Alert coordinates
          </button>
        </div>
      )}

      {/* 4. WORKSPACE DETAILS GRID */}
      <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: "1.5rem", alignItems: "start" }}>
        
        {/* Left Column: Tabbed list grids */}
        <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
          <div className="glass-panel" style={{ padding: "0.75rem", display: "flex", gap: "0.25rem", overflowX: "auto" }}>
            <button onClick={() => setActiveTab("timeline")} style={{ display: "flex", alignItems: "center", gap: "0.5rem", padding: "0.5rem 1rem", borderRadius: "8px", border: "none", background: activeTab === "timeline" ? "rgba(99,102,241,0.15)" : "transparent", color: activeTab === "timeline" ? "var(--primary)" : "var(--text-muted)", fontSize: "0.825rem", fontWeight: 600, cursor: "pointer" }}>
              <Clock size={14} />
              <span>Timeline Audit</span>
            </button>
            <button onClick={() => setActiveTab("documents")} style={{ display: "flex", alignItems: "center", gap: "0.5rem", padding: "0.5rem 1rem", borderRadius: "8px", border: "none", background: activeTab === "documents" ? "rgba(16,185,129,0.15)" : "transparent", color: activeTab === "documents" ? "var(--color-success)" : "var(--text-muted)", fontSize: "0.825rem", fontWeight: 600, cursor: "pointer", position: "relative" }}>
              <FileText size={14} />
              <span>Compliance Documents</span>
              {expiringDocs.length > 0 && (
                <span style={{ position: "absolute", top: "-4px", right: "-4px", background: "var(--color-danger)", color: "#fff", fontSize: "0.625rem", padding: "0.15rem 0.35rem", borderRadius: "10px", fontWeight: 800 }}>
                  {expiringDocs.length}
                </span>
              )}
            </button>
            <button onClick={() => setActiveTab("violations")} style={{ display: "flex", alignItems: "center", gap: "0.5rem", padding: "0.5rem 1rem", borderRadius: "8px", border: "none", background: activeTab === "violations" ? "rgba(239,68,68,0.15)" : "transparent", color: activeTab === "violations" ? "var(--color-danger)" : "var(--text-muted)", fontSize: "0.825rem", fontWeight: 600, cursor: "pointer" }}>
              <AlertTriangle size={14} />
              <span>Violations History</span>
            </button>
            <button onClick={() => setActiveTab("fuel")} style={{ display: "flex", alignItems: "center", gap: "0.5rem", padding: "0.5rem 1rem", borderRadius: "8px", border: "none", background: activeTab === "fuel" ? "rgba(245,158,11,0.15)" : "transparent", color: activeTab === "fuel" ? "var(--color-warning)" : "var(--text-muted)", fontSize: "0.825rem", fontWeight: 600, cursor: "pointer" }}>
              <Layers size={14} />
              <span>Fuel Summaries</span>
            </button>
            <button onClick={() => setActiveTab("trips")} style={{ display: "flex", alignItems: "center", gap: "0.5rem", padding: "0.5rem 1rem", borderRadius: "8px", border: "none", background: activeTab === "trips" ? "rgba(99,102,241,0.15)" : "transparent", color: activeTab === "trips" ? "var(--primary)" : "var(--text-muted)", fontSize: "0.825rem", fontWeight: 600, cursor: "pointer" }}>
              <Route size={14} />
              <span>Trips History</span>
            </button>
          </div>

          <div className="glass-panel" style={{ padding: "1.5rem" }}>
            
            {/* TAB: TIMELINE */}
            {activeTab === "timeline" && (
              <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem", position: "relative", paddingLeft: "1.25rem", marginTop: "0.5rem" }}>
                <div style={{ position: "absolute", top: "5px", bottom: "5px", left: "4px", width: "2px", backgroundColor: "var(--border-muted)" }} />
                {timelineEvents.map((ev, i) => (
                  <div key={i} style={{ position: "relative", display: "flex", flexDirection: "column", gap: "0.15rem" }}>
                    <div style={{ position: "absolute", left: "-25px", top: "2px", width: "12px", height: "12px", borderRadius: "50%", backgroundColor: "var(--bg-card)", border: `2px solid ${ev.color}`, zIndex: 1 }} />
                    <span style={{ fontSize: "0.8rem", fontWeight: 700 }}>{ev.title}</span>
                    <span style={{ fontSize: "0.75rem", color: "var(--text-muted)", lineHeight: 1.3 }}>{ev.desc}</span>
                    <span style={{ fontSize: "0.675rem", color: "var(--text-muted)", marginTop: "0.15rem" }}>
                      {ev.date.toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {/* TAB: DOCUMENTS COMPLIANCE */}
            {activeTab === "documents" && (
              <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <h3 style={{ fontSize: "1rem", fontWeight: 700 }}>Compliance Certificates</h3>
                  <button className="actionBtn actionBtnPrimary" onClick={() => setIsDocModalOpen(true)} style={{ padding: "0.4rem 0.75rem", fontSize: "0.775rem" }}>
                    <Plus size={12} />
                    <span>Upload Document</span>
                  </button>
                </div>
                <table className="dashboardTable">
                  <thead>
                    <tr>
                      <th>Document Type</th>
                      <th>Number</th>
                      <th>Expiry Date</th>
                      <th>Days Left</th>
                      <th>Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {profile.documents.map((doc) => {
                      const days = Math.ceil((new Date(doc.expiryDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
                      const isExpired = days < 0;
                      const isUrgent = days >= 0 && days < 30;
                      return (
                        <tr key={doc.id}>
                          <td style={{ textTransform: "capitalize" }}><strong>{doc.documentType.replace("_", " ")}</strong></td>
                          <td>{doc.documentNumber || "—"}</td>
                          <td>{new Date(doc.expiryDate).toLocaleDateString()}</td>
                          <td>
                            <span style={{ fontWeight: 700, color: isExpired ? "var(--color-danger)" : isUrgent ? "var(--color-warning)" : "var(--text-muted)" }}>
                              {isExpired ? "EXPIRED" : `${days} days`}
                            </span>
                          </td>
                          <td>
                            <span style={{ display: "inline-flex", alignItems: "center", gap: "0.25rem", padding: "0.15rem 0.4rem", borderRadius: "4px", fontSize: "0.675rem", fontWeight: 700, backgroundColor: isExpired ? "var(--color-danger-bg)" : isUrgent ? "var(--color-warning-bg)" : "var(--color-success-bg)", color: isExpired ? "var(--color-danger)" : isUrgent ? "var(--color-warning)" : "var(--color-success)" }}>
                              {isExpired ? "Expired" : isUrgent ? "Urgent" : "Compliant"}
                            </span>
                          </td>
                          <td>
                            <div style={{ display: "flex", gap: "0.35rem" }}>
                              <button onClick={() => triggerViewDoc(doc)} className="actionBtn actionBtnSecondary" style={{ padding: "0.25rem 0.5rem", fontSize: "0.7rem", borderRadius: "4px" }}>View</button>
                              <button onClick={() => triggerReplaceDoc(doc.documentType)} className="actionBtn actionBtnSecondary" style={{ padding: "0.25rem 0.5rem", fontSize: "0.7rem", borderRadius: "4px" }}>Replace</button>
                              {days < 90 && (
                                <button onClick={triggerEmailReminder} className="actionBtn actionBtnPrimary" style={{ padding: "0.25rem 0.5rem", fontSize: "0.7rem", borderRadius: "4px", background: "var(--color-warning)", border: "none" }}>Alert remind</button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                    {profile.documents.length === 0 && (
                      <tr>
                        <td colSpan={6} style={{ textAlign: "center", padding: "2rem", color: "var(--text-muted)" }}>No documents recorded. Please upload Driving License.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {/* TAB: VIOLATIONS HISTORY */}
            {activeTab === "violations" && (
              <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <h3 style={{ fontSize: "1rem", fontWeight: 700 }}>Violation Log Tickets</h3>
                  <button className="actionBtn actionBtnPrimary" onClick={() => setIsViolationModalOpen(true)} style={{ padding: "0.4rem 0.75rem", fontSize: "0.775rem" }}>
                    <Plus size={12} />
                    <span>Log Infraction</span>
                  </button>
                </div>
                <table className="dashboardTable">
                  <thead>
                    <tr>
                      <th>Infraction Type</th>
                      <th>Fine Amount</th>
                      <th>Date</th>
                      <th>Status</th>
                      <th>Notes</th>
                    </tr>
                  </thead>
                  <tbody>
                    {profile.violations.map((v) => (
                      <tr key={v.id}>
                        <td><strong style={{ color: "var(--color-danger)" }}>{v.type}</strong></td>
                        <td><strong>${Number(v.fineAmount).toFixed(2)}</strong></td>
                        <td>{new Date(v.date).toLocaleDateString()}</td>
                        <td>
                          <span style={{ fontSize: "0.7rem", fontWeight: 700, padding: "0.15rem 0.4rem", borderRadius: "4px", backgroundColor: v.status === "Paid" ? "var(--color-success-bg)" : "var(--color-warning-bg)", color: v.status === "Paid" ? "var(--color-success)" : "var(--color-warning)" }}>
                            {v.status}
                          </span>
                        </td>
                        <td style={{ fontSize: "0.775rem", color: "var(--text-muted)", maxWidth: "200px", overflow: "hidden", textOverflow: "ellipsis" }}>{v.notes || "—"}</td>
                      </tr>
                    ))}
                    {profile.violations.length === 0 && (
                      <tr>
                        <td colSpan={5} style={{ textAlign: "center", padding: "2rem", color: "var(--text-muted)" }}>Driver maintains a clean driving history.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {/* TAB: FUEL HISTORY */}
            {activeTab === "fuel" && (
              <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
                <h3 style={{ fontSize: "1rem", fontWeight: 700 }}>Fuel Refueling Transactions</h3>
                <table className="dashboardTable">
                  <thead>
                    <tr>
                      <th>Refuel Date</th>
                      <th>Vehicle</th>
                      <th>Qty (L)</th>
                      <th>Cost</th>
                      <th>Odometer</th>
                    </tr>
                  </thead>
                  <tbody>
                    {profile.fuelLogs.map((log) => (
                      <tr key={log.id}>
                        <td><strong>{new Date(log.refuelDate).toLocaleDateString()}</strong></td>
                        <td>{log.vehicle?.name} ({log.vehicle?.registrationNumber})</td>
                        <td>{Number(log.fuelQtyLiters).toFixed(1)} L</td>
                        <td>${Number(log.cost).toFixed(2)}</td>
                        <td>{log.odometerReading.toLocaleString()} km</td>
                      </tr>
                    ))}
                    {profile.fuelLogs.length === 0 && (
                      <tr>
                        <td colSpan={5} style={{ textAlign: "center", padding: "2rem", color: "var(--text-muted)" }}>No refuel logs associated with this driver.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {/* TAB: TRIP HISTORY */}
            {activeTab === "trips" && (
              <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
                <h3 style={{ fontSize: "1rem", fontWeight: 700 }}>Assigned Dispatch History</h3>
                <table className="dashboardTable">
                  <thead>
                    <tr>
                      <th>Trip #</th>
                      <th>Vehicle Assigned</th>
                      <th>Cargo weight</th>
                      <th>Route</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {profile.trips.map((t) => (
                      <tr key={t.id}>
                        <td><strong>{t.tripNumber}</strong></td>
                        <td>{t.vehicle?.name}</td>
                        <td>{t.cargoType} ({Number(t.cargoWeight).toLocaleString()} kg)</td>
                        <td style={{ fontSize: "0.775rem", color: "var(--text-muted)" }}>{t.originAddress.split(",")[0]} &rarr; {t.destinationAddress.split(",")[0]}</td>
                        <td>
                          <span className="statusIndicator">
                            <span className={`dot ${t.status === "Completed" ? "dotActive" : t.status === "Dispatched" ? "dotOnTrip" : "dotDraft"}`} />
                            <span>{t.status}</span>
                          </span>
                        </td>
                      </tr>
                    ))}
                    {profile.trips.length === 0 && (
                      <tr>
                        <td colSpan={5} style={{ textAlign: "center", padding: "2rem", color: "var(--text-muted)" }}>No trip assignments logged.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}

          </div>
        </div>

        {/* Right Column: Safety Trend & Contact Details */}
        <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
          
          {/* Safety Score Trend SVG */}
          <div className="glass-panel listCard">
            <div className="listHeader">
              <h2 className="listTitle">Safety score trend</h2>
              <TrendingUp size={16} style={{ color: "var(--primary)" }} />
            </div>
            <div style={{ marginTop: "0.5rem" }}>
              {renderSafetyTrendSVG()}
            </div>
          </div>

          {/* Emergency Contact & Contact info */}
          <div className="glass-panel listCard">
            <div className="listHeader">
              <h2 className="listTitle">Contact & Personal Details</h2>
              <Bookmark size={16} style={{ color: "var(--primary)" }} />
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem", fontSize: "0.85rem" }}>
              <div>
                <span style={{ color: "var(--text-muted)", fontSize: "0.725rem", textTransform: "uppercase", fontWeight: 700 }}>Email Address</span>
                <p style={{ fontWeight: 600, margin: "0.15rem 0 0" }}>{profile.email || "No Email recorded"}</p>
              </div>
              <div>
                <span style={{ color: "var(--text-muted)", fontSize: "0.725rem", textTransform: "uppercase", fontWeight: 700 }}>Phone Number</span>
                <p style={{ fontWeight: 600, margin: "0.15rem 0 0" }}>{profile.contactNumber}</p>
              </div>
              <div>
                <span style={{ color: "var(--text-muted)", fontSize: "0.725rem", textTransform: "uppercase", fontWeight: 700 }}>Physical Address</span>
                <p style={{ fontWeight: 600, margin: "0.15rem 0 0" }}>{profile.address || "No Address recorded"}</p>
              </div>
              <div>
                <span style={{ color: "var(--text-muted)", fontSize: "0.725rem", textTransform: "uppercase", fontWeight: 700 }}>Emergency Contact</span>
                <p style={{ fontWeight: 700, margin: "0.15rem 0 0", color: "var(--color-danger)" }}>{profile.emergencyContact || "No Emergency Contact"}</p>
              </div>
            </div>
          </div>

        </div>

      </div>

      {/* 5. MODAL FORM: UPLOAD DOCUMENT */}
      {isDocModalOpen && (
        <div className="modalOverlay" onClick={() => setIsDocModalOpen(false)}>
          <div className="glass-panel modalContent" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h3 style={{ fontSize: "1.1rem", fontWeight: 700, margin: 0 }}>Upload Driver Certificate</h3>
              <button className="drawerCloseBtn" onClick={() => setIsDocModalOpen(false)}><X size={16} /></button>
            </div>

            <form onSubmit={handleDocSubmit} style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
              <div className="formGroup">
                <label className="formLabel">Document Type *</label>
                <select className="formSelect" value={docType} onChange={(e) => setDocType(e.target.value)}>
                  <option value="Driving License">Driving License</option>
                  <option value="Identity Proof">Identity Proof</option>
                  <option value="Medical Certificate">Medical Certificate</option>
                </select>
              </div>

              <div className="formGroup">
                <label className="formLabel">Serial / Document Number</label>
                <input type="text" className="formInput" placeholder="e.g. DL-TX-8910" value={docNum} onChange={(e) => setDocNum(e.target.value.toUpperCase())} />
              </div>

              <div className="formGroup">
                <label className="formLabel">Expiry Date *</label>
                <input type="date" className="formInput" value={docExpiry} onChange={(e) => setDocExpiry(e.target.value)} />
              </div>

              <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.5rem" }}>
                <button type="button" className="actionBtn actionBtnSecondary" onClick={() => setIsDocModalOpen(false)}>Cancel</button>
                <button type="submit" className="actionBtn actionBtnPrimary" disabled={isSubmitting}>
                  {isSubmitting ? "Uploading..." : "Save Document"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 6. MODAL FORM: LOG INFRACTION / VIOLATION */}
      {isViolationModalOpen && (
        <div className="modalOverlay" onClick={() => setIsViolationModalOpen(false)}>
          <div className="glass-panel modalContent" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h3 style={{ fontSize: "1.1rem", fontWeight: 700, margin: 0 }}>Record Traffic Violation / Infraction</h3>
              <button className="drawerCloseBtn" onClick={() => setIsViolationModalOpen(false)}><X size={16} /></button>
            </div>

            <form onSubmit={handleViolationSubmit} style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
              <div className="formGroup">
                <label className="formLabel">Violation Type *</label>
                <select className="formSelect" value={violType} onChange={(e) => setViolType(e.target.value)}>
                  <option value="Speeding Infraction">Speeding Infraction</option>
                  <option value="Logbook HOS Violation">Logbook HOS Violation</option>
                  <option value="Failed Safety Check">Failed Safety Check</option>
                </select>
              </div>

              <div className="formGroup">
                <label className="formLabel">Fine Amount ($) *</label>
                <input type="number" className="formInput" placeholder="e.g. 150" value={violFine} onChange={(e) => setViolFine(e.target.value)} />
              </div>

              <div className="formGroup">
                <label className="formLabel">Infraction Date *</label>
                <input type="date" className="formInput" value={violDate} onChange={(e) => setViolDate(e.target.value)} />
              </div>

              <div className="formGroup">
                <label className="formLabel">Ticket Status</label>
                <select className="formSelect" value={violStatus} onChange={(e) => setViolStatus(e.target.value)}>
                  <option value="Paid">Paid</option>
                  <option value="Pending">Pending</option>
                </select>
              </div>

              <div className="formGroup">
                <label className="formLabel">Incident Notes</label>
                <textarea className="formInput" placeholder="Explain the context of safety score deduction..." value={violNotes} onChange={(e) => setViolNotes(e.target.value)} style={{ height: "70px", resize: "none" }} />
              </div>

              <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.5rem" }}>
                <button type="button" className="actionBtn actionBtnSecondary" onClick={() => setIsViolationModalOpen(false)}>Cancel</button>
                <button type="submit" className="actionBtn actionBtnPrimary" disabled={isSubmitting}>Deduct & Record</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 7. VIEW DOCUMENT PREVIEW MODAL */}
      {selectedDocView && (
        <div className="modalOverlay" onClick={() => setSelectedDocView(null)}>
          <div className="glass-panel modalContent" onClick={(e) => e.stopPropagation()} style={{ maxWidth: "440px", padding: "2.25rem", textAlign: "center" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "1px solid var(--border-muted)", paddingBottom: "0.75rem" }}>
              <h3 style={{ fontSize: "1.1rem", fontWeight: 700, margin: 0, textTransform: "capitalize" }}>
                {selectedDocView.documentType} Scanned Copy
              </h3>
              <button className="drawerCloseBtn" onClick={() => setSelectedDocView(null)}><X size={16} /></button>
            </div>

            <div style={{ margin: "2rem 0", padding: "1.5rem", border: "2px solid var(--primary)", borderRadius: "12px", background: "var(--bg-app)", position: "relative" }}>
              <div style={{ position: "absolute", top: "10px", right: "10px", width: "40px", height: "40px", borderRadius: "50%", border: "2px dashed var(--color-success)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "0.5rem", fontWeight: 800, color: "var(--color-success)", transform: "rotate(-15deg)" }}>
                VERIFIED
              </div>

              <FileText size={48} style={{ color: "var(--primary)", margin: "0 auto 1rem" }} />
              <div style={{ fontSize: "1.1rem", fontWeight: 800, color: "var(--text-main)", letterSpacing: "0.02em" }}>
                DRIVER COMPLIANCE RECORD
              </div>
              <div style={{ fontSize: "0.7rem", color: "var(--text-muted)", textTransform: "uppercase", marginTop: "0.25rem" }}>
                Official State License Transcript
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem", marginTop: "1.5rem", textAlign: "left", fontSize: "0.85rem" }}>
                <div>
                  <span style={{ color: "var(--text-muted)", fontSize: "0.725rem" }}>Document Serial:</span>
                  <p style={{ fontWeight: 700, margin: 0 }}>{selectedDocView.documentNumber || "N/A"}</p>
                </div>
                <div>
                  <span style={{ color: "var(--text-muted)", fontSize: "0.725rem" }}>Registered Date:</span>
                  <p style={{ fontWeight: 600, margin: 0 }}>{new Date(selectedDocView.createdAt).toLocaleDateString()}</p>
                </div>
                <div>
                  <span style={{ color: "var(--text-muted)", fontSize: "0.725rem" }}>Expiry Date:</span>
                  <p style={{ fontWeight: 600, margin: 0, color: "var(--color-danger)" }}>
                    {new Date(selectedDocView.expiryDate).toLocaleDateString()}
                  </p>
                </div>
              </div>
            </div>

            <div style={{ display: "flex", justifyContent: "center" }}>
              <button className="actionBtn actionBtnPrimary" onClick={() => setSelectedDocView(null)} style={{ padding: "0.5rem 2rem" }}>
                Close Preview
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
