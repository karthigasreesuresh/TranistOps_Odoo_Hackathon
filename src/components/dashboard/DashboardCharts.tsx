"use client";

import React from "react";

// Types for chart inputs
interface ChartDataPoint {
  label: string;
  value: number;
}

interface DonutDataPoint {
  label: string;
  value: number;
  color: string;
}

// 1. FLEET UTILIZATION AREA CHART
export function FleetUtilizationChart({ data = [] }: { data: ChartDataPoint[] }) {
  const width = 500;
  const height = 220;
  const paddingLeft = 40;
  const paddingRight = 15;
  const paddingTop = 20;
  const paddingBottom = 30;

  const chartWidth = width - paddingLeft - paddingRight;
  const chartHeight = height - paddingTop - paddingBottom;

  const maxVal = 100; // Since utilization is percentage

  // Map coordinates
  const points = data.map((d, i) => {
    const x = paddingLeft + (i * chartWidth) / (data.length - 1);
    const y = height - paddingBottom - (d.value * chartHeight) / maxVal;
    return { x, y };
  });

  // Build path strings
  let linePath = "";
  let areaPath = "";

  if (points.length > 0) {
    linePath = `M ${points[0].x} ${points[0].y}`;
    for (let i = 1; i < points.length; i++) {
      linePath += ` L ${points[i].x} ${points[i].y}`;
    }

    // Close area for gradient fill
    areaPath = `${linePath} L ${points[points.length - 1].x} ${height - paddingBottom} L ${points[0].x} ${height - paddingBottom} Z`;
  }

  return (
    <svg viewBox={`0 0 ${width} ${height}`} width="100%" height="100%" style={{ overflow: "visible" }}>
      <defs>
        <linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--primary)" stopOpacity="0.4" />
          <stop offset="100%" stopColor="var(--primary)" stopOpacity="0.0" />
        </linearGradient>
      </defs>

      {/* Grid Lines */}
      {[0, 25, 50, 75, 100].map((tick) => {
        const y = height - paddingBottom - (tick * chartHeight) / maxVal;
        return (
          <g key={tick} opacity="0.15">
            <line x1={paddingLeft} y1={y} x2={width - paddingRight} y2={y} stroke="var(--text-main)" strokeWidth="1" strokeDasharray="3 3" />
            <text x={paddingLeft - 8} y={y + 4} fill="var(--text-main)" fontSize="10" textAnchor="end" fontWeight="500">
              {tick}%
            </text>
          </g>
        );
      })}

      {/* X Axis Labels */}
      {data.map((d, i) => {
        const x = paddingLeft + (i * chartWidth) / (data.length - 1);
        return (
          <text key={i} x={x} y={height - 8} fill="var(--text-muted)" fontSize="9" textAnchor="middle" fontWeight="600" opacity="0.8">
            {d.label}
          </text>
        );
      })}

      {/* Paths */}
      {points.length > 0 && (
        <>
          <path d={areaPath} fill="url(#areaGrad)" />
          <path d={linePath} fill="none" stroke="var(--primary)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}

      {/* Interactive Dots */}
      {points.map((p, i) => (
        <g key={i} className="chart-dot-group">
          <circle cx={p.x} cy={p.y} r="4" fill="var(--bg-app)" stroke="var(--primary)" strokeWidth="2" />
          <circle cx={p.x} cy={p.y} r="8" fill="var(--primary)" opacity="0" style={{ cursor: "pointer" }} />
        </g>
      ))}
    </svg>
  );
}

// 2. VEHICLE STATUS DONUT CHART
export function VehicleStatusChart({ data = [] }: { data: DonutDataPoint[] }) {
  const total = data.reduce((sum, d) => sum + d.value, 0);
  const radius = 50;
  const circ = 2 * Math.PI * radius; // 314.16
  const strokeWidth = 14;

  let currentOffset = 0;

  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-around", width: "100%", gap: "1rem" }}>
      <div style={{ position: "relative", width: "140px", height: "140px" }}>
        <svg viewBox="0 0 140 140" width="100%" height="100%">
          <circle cx="70" cy="70" r={radius} fill="none" stroke="var(--border-muted)" strokeWidth={strokeWidth} />
          
          {total > 0 && data.map((d) => {
            const percentage = d.value / total;
            const strokeLength = percentage * circ;
            const offset = circ - strokeLength + currentOffset;
            currentOffset -= strokeLength;

            return (
              <circle
                key={d.label}
                cx="70"
                cy="70"
                r={radius}
                fill="none"
                stroke={d.color}
                strokeWidth={strokeWidth}
                strokeDasharray={circ}
                strokeDashoffset={offset}
                strokeLinecap="round"
                transform="rotate(-90 70 70)"
                style={{ transition: "stroke-dashoffset 0.5s ease" }}
              />
            );
          })}
        </svg>
        {/* Central Label */}
        <div style={{
          position: "absolute",
          top: "50%",
          left: "50%",
          transform: "translate(-50%, -50%)",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          pointerEvents: "none"
        }}>
          <span style={{ fontSize: "1.5rem", fontWeight: 800, fontFamily: "var(--font-display)" }}>{total}</span>
          <span style={{ fontSize: "0.65rem", fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.05em" }}>Vehicles</span>
        </div>
      </div>

      {/* Legends list */}
      <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
        {data.map((d) => (
          <div key={d.label} style={{ display: "flex", alignItems: "center", gap: "0.5rem", fontSize: "0.8rem" }}>
            <span style={{ width: "8px", height: "8px", borderRadius: "50%", backgroundColor: d.color }} />
            <strong style={{ color: "var(--text-main)" }}>{d.value}</strong>
            <span style={{ color: "var(--text-muted)" }}>{d.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// 3. TRIPS PER DAY BAR CHART
export function TripsPerDayChart({ data = [] }: { data: ChartDataPoint[] }) {
  const width = 500;
  const height = 220;
  const paddingLeft = 30;
  const paddingRight = 15;
  const paddingTop = 20;
  const paddingBottom = 30;

  const chartWidth = width - paddingLeft - paddingRight;
  const chartHeight = height - paddingTop - paddingBottom;

  const values = data.map((d) => d.value);
  const maxVal = Math.max(...values, 5); // default floor at 5

  const barWidth = (chartWidth / data.length) * 0.6;
  const spacing = (chartWidth / data.length) * 0.4;

  return (
    <svg viewBox={`0 0 ${width} ${height}`} width="100%" height="100%">
      {/* Grid Lines */}
      {[0, Math.ceil(maxVal / 2), maxVal].map((tick, i) => {
        const y = height - paddingBottom - (tick * chartHeight) / maxVal;
        return (
          <g key={i} opacity="0.15">
            <line x1={paddingLeft} y1={y} x2={width - paddingRight} y2={y} stroke="var(--text-main)" strokeWidth="1" />
            <text x={paddingLeft - 8} y={y + 4} fill="var(--text-main)" fontSize="10" textAnchor="end" fontWeight="500">
              {tick}
            </text>
          </g>
        );
      })}

      {/* Bars */}
      {data.map((d, i) => {
        const x = paddingLeft + i * (barWidth + spacing) + spacing / 2;
        const barHeight = (d.value / maxVal) * chartHeight;
        const y = height - paddingBottom - barHeight;

        return (
          <g key={i}>
            <rect
              x={x}
              y={y}
              width={barWidth}
              height={barHeight}
              fill="var(--primary)"
              rx="4"
              style={{ transition: "height 0.4s ease, y 0.4s ease" }}
            />
            {/* Value indicator on hover */}
            <text x={x + barWidth / 2} y={y - 6} fill="var(--primary)" fontSize="9" textAnchor="middle" fontWeight="700">
              {d.value}
            </text>
            <text x={x + barWidth / 2} y={height - 8} fill="var(--text-muted)" fontSize="9" textAnchor="middle" fontWeight="600" opacity="0.8">
              {d.label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

// 4. FUEL CONSUMPTION LINE CHART
export function FuelConsumptionChart({ data = [] }: { data: ChartDataPoint[] }) {
  const width = 500;
  const height = 220;
  const paddingLeft = 40;
  const paddingRight = 15;
  const paddingTop = 20;
  const paddingBottom = 30;

  const chartWidth = width - paddingLeft - paddingRight;
  const chartHeight = height - paddingTop - paddingBottom;

  const values = data.map((d) => d.value);
  const maxVal = Math.max(...values, 50); // Floor at 50 gallons

  const points = data.map((d, i) => {
    const x = paddingLeft + (i * chartWidth) / (data.length - 1);
    const y = height - paddingBottom - (d.value * chartHeight) / maxVal;
    return { x, y };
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
      {/* Grid Lines */}
      {[0, Math.ceil(maxVal / 2), maxVal].map((tick, i) => {
        const y = height - paddingBottom - (tick * chartHeight) / maxVal;
        return (
          <g key={i} opacity="0.15">
            <line x1={paddingLeft} y1={y} x2={width - paddingRight} y2={y} stroke="var(--text-main)" strokeWidth="1" strokeDasharray="3 3" />
            <text x={paddingLeft - 8} y={y + 4} fill="var(--text-main)" fontSize="10" textAnchor="end" fontWeight="500">
              {tick}g
            </text>
          </g>
        );
      })}

      {/* X Labels */}
      {data.map((d, i) => {
        const x = paddingLeft + (i * chartWidth) / (data.length - 1);
        return (
          <text key={i} x={x} y={height - 8} fill="var(--text-muted)" fontSize="9" textAnchor="middle" fontWeight="600" opacity="0.8">
            {d.label}
          </text>
        );
      })}

      {/* Line Path */}
      {points.length > 0 && (
        <path d={linePath} fill="none" stroke="var(--color-warning)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      )}

      {/* Nodes */}
      {points.map((p, i) => (
        <circle key={i} cx={p.x} cy={p.y} r="4" fill="var(--bg-app)" stroke="var(--color-warning)" strokeWidth="2" />
      ))}
    </svg>
  );
}

// 5. EXPENSE BREAKDOWN HORIZONTAL CHARTS
export function ExpenseBreakdownChart({ data = [] }: { data: DonutDataPoint[] }) {
  const total = data.reduce((sum, d) => sum + d.value, 0);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "0.875rem", width: "100%" }}>
      {data.map((d) => {
        const percentage = total > 0 ? (d.value / total) * 100 : 0;
        return (
          <div key={d.label} style={{ display: "flex", flexDirection: "column", gap: "0.25rem" }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.8rem" }}>
              <span style={{ color: "var(--text-main)", fontWeight: 550 }}>{d.label}</span>
              <span style={{ color: "var(--text-muted)" }}>
                <strong>${d.value.toLocaleString()}</strong> ({percentage.toFixed(0)}%)
              </span>
            </div>
            <div style={{ width: "100%", height: "8px", background: "var(--border-muted)", borderRadius: "4px", overflow: "hidden" }}>
              <div
                style={{
                  width: `${percentage}%`,
                  height: "100%",
                  background: d.color,
                  borderRadius: "4px",
                  transition: "width 0.5s ease",
                }}
              />
            </div>
          </div>
        );
      })}
      {total === 0 && (
        <div style={{ textAlign: "center", color: "var(--text-muted)", fontSize: "0.85rem", padding: "1rem" }}>
          No expense records found.
        </div>
      )}
    </div>
  );
}

// 6. DRIVER PERFORMANCE WIDGET
interface DriverPerformancePoint {
  name: string;
  score: number;
}
export function DriverPerformanceChart({ data = [] }: { data: DriverPerformancePoint[] }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "0.875rem", width: "100%" }}>
      {data.map((d) => (
        <div key={d.name} style={{ display: "flex", flexDirection: "column", gap: "0.25rem" }}>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.8rem" }}>
            <span style={{ color: "var(--text-main)", fontWeight: 550 }}>{d.name}</span>
            <span style={{ color: d.score >= 90 ? "var(--color-success)" : d.score >= 80 ? "var(--color-warning)" : "var(--color-danger)", fontWeight: 700 }}>
              {d.score} / 100
            </span>
          </div>
          <div style={{ width: "100%", height: "8px", background: "var(--border-muted)", borderRadius: "4px", overflow: "hidden" }}>
            <div
              style={{
                width: `${d.score}%`,
                height: "100%",
                background: d.score >= 90 ? "var(--color-success)" : d.score >= 80 ? "var(--color-warning)" : "var(--color-danger)",
                borderRadius: "4px",
                transition: "width 0.5s ease"
              }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

// 7. MAINTENANCE TREND LINE CHART
export function MaintenanceTrendChart({ data = [] }: { data: ChartDataPoint[] }) {
  const width = 500;
  const height = 220;
  const paddingLeft = 40;
  const paddingRight = 15;
  const paddingTop = 20;
  const paddingBottom = 30;

  const chartWidth = width - paddingLeft - paddingRight;
  const chartHeight = height - paddingTop - paddingBottom;

  const values = data.map((d) => d.value);
  const maxVal = Math.max(...values, 100);

  const points = data.map((d, i) => {
    const x = paddingLeft + (i * chartWidth) / (data.length - 1);
    const y = height - paddingBottom - (d.value * chartHeight) / maxVal;
    return { x, y };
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
      {[0, Math.ceil(maxVal / 2), maxVal].map((tick, i) => {
        const y = height - paddingBottom - (tick * chartHeight) / maxVal;
        return (
          <g key={i} opacity="0.15">
            <line x1={paddingLeft} y1={y} x2={width - paddingRight} y2={y} stroke="var(--text-main)" strokeWidth="1" strokeDasharray="3 3" />
            <text x={paddingLeft - 8} y={y + 4} fill="var(--text-main)" fontSize="10" textAnchor="end" fontWeight="500">
              ${tick}
            </text>
          </g>
        );
      })}
      {data.map((d, i) => {
        const x = paddingLeft + (i * chartWidth) / (data.length - 1);
        return (
          <text key={i} x={x} y={height - 8} fill="var(--text-muted)" fontSize="9" textAnchor="middle" fontWeight="600" opacity="0.8">
            {d.label}
          </text>
        );
      })}
      {points.length > 0 && (
        <path d={linePath} fill="none" stroke="var(--color-warning)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      )}
      {points.map((p, i) => (
        <circle key={i} cx={p.x} cy={p.y} r="4" fill="var(--bg-app)" stroke="var(--color-warning)" strokeWidth="2" />
      ))}
    </svg>
  );
}

// 8. REVENUE VS COST DOUBLE BAR CHART
interface RevVsCostPoint {
  label: string;
  revenue: number;
  cost: number;
}
export function RevenueVsCostChart({ data = [] }: { data: RevVsCostPoint[] }) {
  const width = 500;
  const height = 220;
  const paddingLeft = 50;
  const paddingRight = 15;
  const paddingTop = 20;
  const paddingBottom = 30;

  const chartWidth = width - paddingLeft - paddingRight;
  const chartHeight = height - paddingTop - paddingBottom;

  const allValues = data.flatMap((d) => [d.revenue, d.cost]);
  const maxVal = Math.max(...allValues, 1000);

  const groupWidth = chartWidth / data.length;
  const barWidth = groupWidth * 0.35;

  return (
    <svg viewBox={`0 0 ${width} ${height}`} width="100%" height="100%">
      {[0, Math.ceil(maxVal / 2), maxVal].map((tick, i) => {
        const y = height - paddingBottom - (tick * chartHeight) / maxVal;
        return (
          <g key={i} opacity="0.15">
            <line x1={paddingLeft} y1={y} x2={width - paddingRight} y2={y} stroke="var(--text-main)" strokeWidth="1" />
            <text x={paddingLeft - 8} y={y + 4} fill="var(--text-main)" fontSize="10" textAnchor="end" fontWeight="500">
              ${tick.toLocaleString(undefined, { maximumFractionDigits: 0 })}
            </text>
          </g>
        );
      })}
      {data.map((d, i) => {
        const groupX = paddingLeft + i * groupWidth;
        const revHeight = (d.revenue / maxVal) * chartHeight;
        const costHeight = (d.cost / maxVal) * chartHeight;

        const revY = height - paddingBottom - revHeight;
        const costY = height - paddingBottom - costHeight;

        const revX = groupX + groupWidth * 0.15;
        const costX = revX + barWidth + 4;

        return (
          <g key={i}>
            {/* Revenue Bar */}
            <rect x={revX} y={revY} width={barWidth} height={revHeight} fill="var(--color-success)" rx="2" />
            {/* Cost Bar */}
            <rect x={costX} y={costY} width={barWidth} height={costHeight} fill="var(--color-danger)" rx="2" />
            
            <text x={groupX + groupWidth / 2} y={height - 8} fill="var(--text-muted)" fontSize="9" textAnchor="middle" fontWeight="600" opacity="0.8">
              {d.label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

