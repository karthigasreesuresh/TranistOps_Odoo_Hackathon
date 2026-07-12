"use client";

import React, { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  Route,
  ArrowLeft,
  Calendar,
  Truck,
  Users,
  Compass,
  AlertTriangle,
  FileText,
  Clock,
  Play,
  CheckCircle2,
  XCircle,
  TrendingUp,
  Layers,
  DollarSign,
  X
} from "lucide-react";
import { useToast } from "@/context/ToastContext";
import "../trips.css";
import "../../fleet/fleet.css";

interface Driver {
  name: string;
  licenseNumber: string;
  contactNumber: string;
  safetyScore: number;
}

interface Vehicle {
  registrationNumber: string;
  name: string;
  model: string | null;
  type: string;
  maxLoadCapacity: number;
  odometer: number;
}

interface StatusHistory {
  id: string;
  status: string;
  notes: string | null;
  changedAt: string;
  changedBy: {
    firstName: string;
    lastName: string;
  } | null;
}

interface TripProfile {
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
  actualStart: string | null;
  actualEnd: string | null;
  estimatedDistanceKm: number;
  actualDistanceKm: number | null;
  cargoType: string;
  cargoWeight: number;
  revenue: number;
  fuelConsumed: number | null;
  notes: string | null;
  createdAt: string;
  statusHistory: StatusHistory[];
}

export default function TripDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { showToast } = useToast();
  const tripId = params.id as string;

  // States
  const [trip, setTrip] = useState<TripProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isCompleteModalOpen, setIsCompleteModalOpen] = useState(false);
  const [isCancelModalOpen, setIsCancelModalOpen] = useState(false);

  // Form parameters for completion
  const [actDistance, setActDistance] = useState("");
  const [finalOdo, setFinalOdo] = useState("");
  const [fuelUsed, setFuelUsed] = useState("");
  const [completionNotes, setCompletionNotes] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchTrip = async () => {
    setIsLoading(true);
    try {
      const res = await fetch(`/api/trips/${tripId}`);
      if (!res.ok) throw new Error("Failed to load dispatch details");
      const data = await res.json();
      setTrip(data.trip);

      // Pre-fill completion fields based on estimates
      setActDistance(data.trip.estimatedDistanceKm.toString());
      setFinalOdo((data.trip.vehicle.odometer + Math.round(data.trip.estimatedDistanceKm)).toString());
    } catch (err: any) {
      showToast(err.message || "Error fetching trip details", "error");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchTrip();
  }, [tripId]);

  // Transition: Draft -> Dispatched
  const handleDispatchTrip = async () => {
    setIsSubmitting(true);
    try {
      const res = await fetch(`/api/trips/${tripId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "Dispatched", notes: "Trip active and dispatched." })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Dispatch failed");
      showToast(`Trip ${trip?.tripNumber} active and dispatched successfully.`, "success");
      fetchTrip();
    } catch (err: any) {
      showToast(err.message || "Failed to dispatch", "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Transition: Dispatched -> Completed
  const handleCompleteTripSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!actDistance || !finalOdo || !fuelUsed) {
      showToast("Actual distance, final odometer, and fuel consumed are required.", "error");
      return;
    }
    setIsSubmitting(true);
    try {
      const res = await fetch(`/api/trips/${tripId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: "Completed",
          actualDistanceKm: actDistance,
          finalOdometer: finalOdo,
          fuelConsumed: fuelUsed,
          notes: completionNotes || "Trip completed successfully."
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Completion failed");
      showToast(`Trip ${trip?.tripNumber} completed. Vehicle odometer and fuel log updated.`, "success");
      setIsCompleteModalOpen(false);
      fetchTrip();
    } catch (err: any) {
      showToast(err.message || "Failed to complete trip", "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Transition: Dispatched -> Cancelled
  const handleCancelTrip = async () => {
    setIsSubmitting(true);
    try {
      const res = await fetch(`/api/trips/${tripId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "Cancelled", notes: "Trip cancelled. Vehicle and driver restored." })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Cancellation failed");
      showToast(`Trip ${trip?.tripNumber} cancelled successfully.`, "success");
      setIsCancelModalOpen(false);
      fetchTrip();
    } catch (err: any) {
      showToast(err.message || "Failed to cancel trip", "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading || !trip) {
    return (
      <div style={{ height: "60vh", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <div className="spinner" style={{ borderColor: "var(--primary) transparent transparent transparent" }} />
      </div>
    );
  }

  // Progress Calculation
  const progressRatio = trip.status === "Completed" ? 100 : trip.status === "Dispatched" ? 45 : 0;

  // Custom SVG Route Map progress coordinates
  const renderSVGRouteMap = () => {
    const startX = 50;
    const endX = 450;
    const y = 80;
    const pathWidth = endX - startX;
    
    // Truck location along path
    const truckX = startX + (progressRatio * pathWidth) / 100;

    return (
      <svg width="100%" height="150" viewBox="0 0 500 150">
        {/* Background path line */}
        <line x1={startX} y1={y} x2={endX} y2={y} stroke="var(--border-muted)" strokeWidth="4" strokeLinecap="round" />
        
        {/* Active progress path line */}
        {progressRatio > 0 && (
          <line x1={startX} y1={y} x2={truckX} y2={y} stroke="var(--primary)" strokeWidth="4" strokeLinecap="round" />
        )}

        {/* Start Hub Node */}
        <circle cx={startX} cy={y} r="8" fill="var(--bg-card)" stroke="var(--primary)" strokeWidth="3" />
        <text x={startX} y={y - 15} fill="var(--text-main)" fontSize="10" fontWeight="700" textAnchor="middle">
          {trip.originAddress.split(",")[0]}
        </text>

        {/* End Hub Node */}
        <circle cx={endX} cy={y} r="8" fill="var(--bg-card)" stroke="var(--text-muted)" strokeWidth="3" />
        <text x={endX} y={y - 15} fill="var(--text-main)" fontSize="10" fontWeight="700" textAnchor="middle">
          {trip.destinationAddress.split(",")[0]}
        </text>

        {/* Moving truck indicator */}
        {trip.status === "Dispatched" && (
          <g transform={`translate(${truckX - 10}, ${y - 25})`}>
            <rect width="20" height="12" fill="var(--primary)" rx="2" />
            <circle cx="5" cy="12" r="3" fill="#000" />
            <circle cx="15" cy="12" r="3" fill="#000" />
            <polygon points="18,3 22,7 20,7" fill="var(--primary)" />
            {/* Pulsing ring */}
            <circle cx="10" cy="6" r="14" fill="none" stroke="var(--primary)" strokeWidth="1.5" opacity="0.4">
              <animate attributeName="r" values="8;18;8" dur="2s" repeatCount="indefinite" />
              <animate attributeName="opacity" values="0.7;0;0.7" dur="2s" repeatCount="indefinite" />
            </circle>
          </g>
        )}

        {trip.status === "Completed" && (
          <g transform={`translate(${endX - 10}, ${y - 10})`} fill="var(--color-success)">
            <circle cx="10" cy="10" r="10" />
            <path d="M6 10l3 3 5-5" fill="none" stroke="#fff" strokeWidth="2.5" />
          </g>
        )}
      </svg>
    );
  };

  const getStatusColor = (s: string) => {
    if (s === "Draft") return "var(--text-muted)";
    if (s === "Dispatched") return "var(--primary)";
    if (s === "Completed") return "var(--color-success)";
    return "var(--color-danger)";
  };

  return (
    <div className="tripsContainer">
      {/* Back button */}
      <div>
        <Link href="/dashboard/trips" style={{ display: "inline-flex", alignItems: "center", gap: "0.5rem", color: "var(--text-muted)", textDecoration: "none", fontSize: "0.85rem", fontWeight: 600 }}>
          <ArrowLeft size={14} />
          <span>Back to Dispatches Board</span>
        </Link>
      </div>

      {/* 2. LIFECYCLE TIMELINE PROGRESS HEADER */}
      <div className="glass-panel" style={{ padding: "0" }}>
        <div className="statusTimelineContainer">
          <div className="statusTimelineLine" />
          <div className="statusTimelineActiveLine" style={{ width: trip.status === "Completed" ? "calc(100% - 6rem)" : trip.status === "Dispatched" ? "50%" : "0%" }} />

          {/* Step 1: Draft */}
          <div className="statusStep">
            <div className={`statusStepCircle ${trip.status !== "Draft" ? "statusStepCircleCompleted" : "statusStepCircleActive"}`}>
              {trip.status !== "Draft" ? "✓" : "1"}
            </div>
            <span className={`statusStepLabel ${trip.status === "Draft" ? "statusStepLabelActive" : ""}`}>Draft</span>
          </div>

          {/* Step 2: Dispatched */}
          <div className="statusStep">
            <div className={`statusStepCircle ${trip.status === "Completed" ? "statusStepCircleCompleted" : trip.status === "Dispatched" ? "statusStepCircleActive" : ""}`}>
              {trip.status === "Completed" ? "✓" : "2"}
            </div>
            <span className={`statusStepLabel ${trip.status === "Dispatched" ? "statusStepLabelActive" : ""}`}>Dispatched</span>
          </div>

          {/* Step 3: Completed / Cancelled */}
          <div className="statusStep">
            <div className={`statusStepCircle ${trip.status === "Completed" ? "statusStepCircleCompleted" : trip.status === "Cancelled" ? "statusStepCircleActive" : ""}`} style={{ borderColor: trip.status === "Cancelled" ? "var(--color-danger)" : "" }}>
              {trip.status === "Completed" ? "✓" : "3"}
            </div>
            <span className={`statusStepLabel ${trip.status === "Completed" || trip.status === "Cancelled" ? "statusStepLabelActive" : ""}`}>
              {trip.status === "Cancelled" ? "Cancelled" : "Completed"}
            </span>
          </div>
        </div>
      </div>

      {/* 3. TRIP OVERVIEW PROFILE DETAILS */}
      <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: "1.5rem", alignItems: "start" }}>
        
        {/* Left Column: Map tracker, progress bars and actions */}
        <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
          
          {/* Progress Tracker Widget */}
          <div className="glass-panel" style={{ padding: "1.75rem", display: "flex", flexDirection: "column", gap: "1.25rem" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                <Compass size={18} style={{ color: "var(--primary)" }} />
                <h3 style={{ fontSize: "1.1rem", fontWeight: 700, margin: 0 }}>Active Shipment Progress</h3>
              </div>
              <span style={{ fontSize: "0.85rem", fontWeight: 700, color: "var(--primary)" }}>{progressRatio}% Covered</span>
            </div>

            {/* SVG route map progress */}
            <div className="mapPlaceholderWrapper">
              {renderSVGRouteMap()}
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
              <div className="liveProgressOuter">
                <div className="liveProgressInner" style={{ width: `${progressRatio}%` }} />
              </div>
              
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.8rem", color: "var(--text-muted)", marginTop: "0.15rem" }}>
                <span>Scheduled: {new Date(trip.scheduledStart).toLocaleString([], { dateStyle: "short", timeStyle: "short" })}</span>
                {trip.status === "Dispatched" && (
                  <span style={{ color: "var(--color-warning)", fontWeight: 700 }}>Shipment is in transit</span>
                )}
                {trip.status === "Completed" && (
                  <span style={{ color: "var(--color-success)", fontWeight: 700 }}>Delivered at {trip.actualEnd ? new Date(trip.actualEnd).toLocaleDateString() : ""}</span>
                )}
              </div>
            </div>

            {/* Lifecycle Action Triggers */}
            <div style={{ display: "flex", gap: "0.75rem", borderTop: "1px solid var(--border-muted)", paddingTop: "1.25rem", marginTop: "0.25rem", justifyContent: "flex-end" }}>
              {trip.status === "Draft" && (
                <button className="actionBtn actionBtnPrimary" onClick={handleDispatchTrip} disabled={isSubmitting}>
                  <Play size={14} style={{ fill: "#fff" }} />
                  <span>Dispatch Trip</span>
                </button>
              )}
              {trip.status === "Dispatched" && (
                <>
                  <button className="actionBtn actionBtnSecondary" onClick={() => setIsCancelModalOpen(true)} style={{ color: "var(--color-danger)" }}>
                    <XCircle size={14} />
                    <span>Cancel Dispatch</span>
                  </button>
                  <button className="actionBtn actionBtnPrimary" onClick={() => setIsCompleteModalOpen(true)}>
                    <CheckCircle2 size={14} />
                    <span>Complete Dispatch</span>
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Details Tabs Grid */}
          <div className="glass-panel" style={{ padding: "1.5rem", display: "flex", flexDirection: "column", gap: "1.25rem" }}>
            <h3 style={{ fontSize: "1rem", fontWeight: 700, margin: 0, borderBottom: "1px solid var(--border-muted)", paddingBottom: "0.75rem" }}>Shipment Specifications</h3>
            
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "1.5rem" }}>
              <div>
                <span className="cardMetricLabel">Cargo Type</span>
                <p style={{ fontSize: "0.95rem", fontWeight: 700, margin: "0.15rem 0 0" }}>{trip.cargoType}</p>
              </div>
              <div>
                <span className="cardMetricLabel">Cargo Weight (kg)</span>
                <p style={{ fontSize: "0.95rem", fontWeight: 600, margin: "0.15rem 0 0" }}>{Number(trip.cargoWeight).toLocaleString()} kg</p>
              </div>
              <div>
                <span className="cardMetricLabel">Planned Distance</span>
                <p style={{ fontSize: "0.95rem", fontWeight: 600, margin: "0.15rem 0 0" }}>{Number(trip.estimatedDistanceKm).toFixed(0)} km</p>
              </div>
              <div>
                <span className="cardMetricLabel">Assigned Vehicle</span>
                <p style={{ fontSize: "0.95rem", fontWeight: 700, margin: "0.15rem 0 0", color: "var(--primary)" }}>
                  <Link href={`/dashboard/fleet/${trip.vehicleId}`} style={{ color: "inherit", textDecoration: "none" }}>
                    {trip.vehicle?.name} ({trip.vehicle?.registrationNumber})
                  </Link>
                </p>
              </div>
              <div>
                <span className="cardMetricLabel">Assigned Operator</span>
                <p style={{ fontSize: "0.95rem", fontWeight: 700, margin: "0.15rem 0 0", color: "var(--primary)" }}>
                  <Link href={`/dashboard/drivers/${trip.driverId}`} style={{ color: "inherit", textDecoration: "none" }}>
                    {trip.driver?.name}
                  </Link>
                </p>
              </div>
              <div>
                <span className="cardMetricLabel">Trip Revenue</span>
                <p style={{ fontSize: "0.95rem", fontWeight: 700, margin: "0.15rem 0 0", color: "var(--color-success)" }}>
                  ${Number(trip.revenue).toLocaleString()}
                </p>
              </div>
            </div>

            {trip.notes && (
              <div style={{ marginTop: "0.5rem", padding: "0.85rem", background: "var(--bg-app)", borderRadius: "6px", borderLeft: "3.5px solid var(--border-card)" }}>
                <span className="cardMetricLabel">Dispatch Notes</span>
                <p style={{ fontSize: "0.825rem", color: "var(--text-muted)", marginTop: "0.25rem", lineHeight: 1.4 }}>{trip.notes}</p>
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Timeline & Completion Summaries */}
        <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
          
          {/* Trip Completion details if Completed */}
          {trip.status === "Completed" && (
            <div className="glass-panel listCard" style={{ borderColor: "var(--color-success)" }}>
              <div className="listHeader">
                <h2 className="listTitle">Completion Summary</h2>
                <CheckCircle2 size={16} style={{ color: "var(--color-success)" }} />
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem", fontSize: "0.85rem" }}>
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <span style={{ color: "var(--text-muted)" }}>Actual Distance:</span>
                  <strong>{Number(trip.actualDistanceKm).toFixed(0)} km</strong>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <span style={{ color: "var(--text-muted)" }}>Fuel Consumed:</span>
                  <strong>{Number(trip.fuelConsumed).toFixed(1)} Liters</strong>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <span style={{ color: "var(--text-muted)" }}>Odometer Reading:</span>
                  <strong>{Number(trip.vehicle.odometer).toLocaleString()} km</strong>
                </div>
              </div>
            </div>
          )}

          {/* Audit Status change History Timeline */}
          <div className="glass-panel listCard" style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
            <div className="listHeader">
              <h2 className="listTitle">Dispatch Status Audit</h2>
              <Clock size={16} style={{ color: "var(--primary)" }} />
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem", position: "relative", paddingLeft: "1.25rem", marginTop: "0.25rem" }}>
              <div style={{ position: "absolute", top: "5px", bottom: "5px", left: "4px", width: "2px", backgroundColor: "var(--border-muted)" }} />

              {trip.statusHistory.map((hist) => (
                <div key={hist.id} style={{ position: "relative", display: "flex", flexDirection: "column", gap: "0.15rem" }}>
                  <div style={{
                    position: "absolute",
                    left: "-25px",
                    top: "2px",
                    width: "10px",
                    height: "10px",
                    borderRadius: "50%",
                    backgroundColor: "var(--bg-card)",
                    border: `2px solid ${getStatusColor(hist.status)}`,
                    zIndex: 1
                  }} />

                  <span style={{ fontSize: "0.8rem", fontWeight: 700 }}>
                    {hist.changedBy ? `${hist.changedBy.firstName} ${hist.changedBy.lastName}` : "Operator"}
                  </span>
                  <span style={{ fontSize: "0.75rem", color: "var(--text-muted)", lineHeight: 1.3 }}>
                    {hist.notes}
                  </span>
                  <span style={{ fontSize: "0.675rem", color: "var(--text-muted)", marginTop: "0.15rem" }}>
                    {new Date(hist.changedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                  </span>
                </div>
              ))}
            </div>
          </div>

        </div>

      </div>

      {/* 5. MODAL FORM: COMPLETE DISPATCH (updating odometer and registering fuel) */}
      {isCompleteModalOpen && (
        <div className="modalOverlay" onClick={() => setIsCompleteModalOpen(false)}>
          <div className="glass-panel modalContent" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h3 style={{ fontSize: "1.1rem", fontWeight: 700, margin: 0 }}>Record Dispatch Completion</h3>
              <button className="drawerCloseBtn" onClick={() => setIsCompleteModalOpen(false)}><X size={16} /></button>
            </div>

            <form onSubmit={handleCompleteTripSubmit} style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
              <div className="formGroup">
                <label className="formLabel">Actual Distance Travelled (km) *</label>
                <input type="number" className="formInput" value={actDistance} onChange={(e) => setActDistance(e.target.value)} />
              </div>

              <div className="formGroup">
                <label className="formLabel">Final Vehicle Odometer Reading (km) *</label>
                <input type="number" className="formInput" placeholder={`Min: ${trip.vehicle.odometer}`} value={finalOdo} onChange={(e) => setFinalOdo(e.target.value)} />
              </div>

              <div className="formGroup">
                <label className="formLabel">Fuel Consumed (Liters) *</label>
                <input type="number" className="formInput" placeholder="e.g. 45" value={fuelUsed} onChange={(e) => setFuelUsed(e.target.value)} />
              </div>

              <div className="formGroup">
                <label className="formLabel">Completion Notes</label>
                <textarea className="formInput" placeholder="Incident context description..." value={completionNotes} onChange={(e) => setCompletionNotes(e.target.value)} style={{ height: "60px", resize: "none" }} />
              </div>

              <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.5rem" }}>
                <button type="button" className="actionBtn actionBtnSecondary" onClick={() => setIsCompleteModalOpen(false)}>Cancel</button>
                <button type="submit" className="actionBtn actionBtnPrimary" disabled={isSubmitting}>Complete shipment</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 6. MODAL DIALOG: CANCEL DISPATCH */}
      {isCancelModalOpen && (
        <div className="modalOverlay" onClick={() => setIsCancelModalOpen(false)}>
          <div className="glass-panel modalContent" onClick={(e) => e.stopPropagation()} style={{ maxWidth: "400px" }}>
            <div style={{ display: "flex", gap: "1rem", alignItems: "flex-start" }}>
              <div style={{ width: "40px", height: "40px", borderRadius: "50%", background: "var(--color-danger-bg)", color: "var(--color-danger)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                <AlertTriangle size={20} />
              </div>
              <div>
                <h3 style={{ fontSize: "1.05rem", fontWeight: 700, margin: 0 }}>Cancel Shipment Dispatch</h3>
                <p style={{ color: "var(--text-muted)", fontSize: "0.85rem", marginTop: "0.5rem", lineHeight: 1.4 }}>
                  Are you sure you want to cancel this active dispatch?
                </p>
                <p style={{ color: "var(--color-warning)", fontSize: "0.725rem", fontWeight: 600, marginTop: "0.5rem", lineHeight: 1.3 }}>
                  This will automatically restore both the driver and the vehicle status back to <strong>Available</strong>.
                </p>
              </div>
            </div>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.5rem" }}>
              <button className="actionBtn actionBtnSecondary" onClick={() => setIsCancelModalOpen(false)}>Close</button>
              <button className="actionBtn actionBtnPrimary" onClick={handleCancelTrip} style={{ background: "var(--color-danger)" }} disabled={isSubmitting}>
                Confirm Cancellation
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
