import { Wrench, Info } from "lucide-react";

export default function MaintenancePage() {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem", animation: "fadeIn 0.4s ease" }}>
      <div>
        <h1 style={{ fontSize: "2rem", fontWeight: 800 }}>Maintenance Servicing</h1>
        <p style={{ color: "var(--text-muted)", fontSize: "0.95rem" }}>Schedule preventative inspections, repairs, and monitor costs</p>
      </div>

      <div className="glass-panel" style={{ padding: "3rem 2rem", textAlign: "center", display: "flex", flexDirection: "column", alignItems: "center", gap: "1rem" }}>
        <div style={{ width: "64px", height: "64px", borderRadius: "50%", background: "var(--primary-glow)", color: "var(--primary)", display: "flex", alignItems: "center", justifyItems: "center", justifyContent: "center" }}>
          <Wrench size={32} />
        </div>
        <h2 style={{ fontSize: "1.25rem", fontWeight: 700 }}>Maintenance Module</h2>
        <p style={{ color: "var(--text-muted)", maxWidth: "500px", fontSize: "0.9rem", lineHeight: "1.5" }}>
          This component is designated as <strong>Module 6</strong> in the TransitOps roadmap. It will manage vehicle repair ticketing and automatically mark vehicles as "In Shop" when service begins.
        </p>
        <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", fontSize: "0.85rem", color: "var(--primary)", background: "var(--border-muted)", padding: "0.5rem 1rem", borderRadius: "8px", marginTop: "1rem" }}>
          <Info size={16} />
          <span>Status: Scheduled for Module 6</span>
        </div>
      </div>
    </div>
  );
}
