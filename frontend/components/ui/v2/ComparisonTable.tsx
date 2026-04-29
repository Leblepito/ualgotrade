"use client";

import { useEffect, useState } from "react";

export interface ComparisonRow {
  label: string;
  values: string[];
}

export interface ComparisonTableProps {
  rows?: ComparisonRow[];
  tiers?: string[];
  highlightTier?: string;
}

export function ComparisonTable({ rows = [], tiers = [], highlightTier }: ComparisonTableProps) {
  const [mobile, setMobile] = useState<boolean>(false);

  useEffect(() => {
    const compute = () => setMobile(window.innerWidth < 720);
    compute();
    window.addEventListener("resize", compute);
    return () => window.removeEventListener("resize", compute);
  }, []);

  if (mobile) {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        {tiers.map((tier, ti) => (
          <div
            key={tier}
            style={{
              borderRadius: 12,
              border: `1px solid ${tier === highlightTier ? "rgba(0,240,255,0.3)" : "rgba(255,255,255,0.06)"}`,
              padding: 16,
            }}
          >
            <div style={{
              fontFamily: "var(--u2-font-display)", fontSize: 16,
              color: tier === highlightTier ? "#00f0ff" : "#fff",
              fontWeight: 700, marginBottom: 10,
            }}>
              {tier}
            </div>
            {rows.map((r, i) => (
              <div
                key={i}
                style={{
                  display: "flex", justifyContent: "space-between",
                  padding: "7px 0", fontSize: 12,
                  borderTop: i > 0 ? "1px solid rgba(255,255,255,0.04)" : "none",
                }}
              >
                <span style={{ color: "#94a3b8" }}>{r.label}</span>
                <span style={{
                  color: r.values[ti] === "—" ? "#475569" : "#fff",
                  fontFamily: "var(--u2-font-mono)",
                }}>
                  {r.values[ti]}
                </span>
              </div>
            ))}
          </div>
        ))}
      </div>
    );
  }

  const cols = `1.4fr ${tiers.map(() => "1fr").join(" ")}`;
  const hlIdx = highlightTier ? tiers.indexOf(highlightTier) : -1;
  return (
    <div style={{ borderRadius: 16, overflow: "hidden", border: "1px solid rgba(255,255,255,0.06)" }}>
      <div style={{
        display: "grid", gridTemplateColumns: cols,
        padding: "14px 22px",
        background: "rgba(255,255,255,0.025)",
        borderBottom: "1px solid rgba(255,255,255,0.05)",
        fontFamily: "var(--u2-font-mono)", fontSize: 11,
        color: "#64748b", textTransform: "uppercase", letterSpacing: "0.12em",
      }}>
        <span>Feature</span>
        {tiers.map((t, i) => (
          <span
            key={t}
            style={{
              color: i === hlIdx ? "#00f0ff" : "#fff",
              fontWeight: i === hlIdx ? 700 : 500,
            }}
          >
            {t}
          </span>
        ))}
      </div>
      {rows.map((r, i) => (
        <div
          key={i}
          style={{
            display: "grid", gridTemplateColumns: cols,
            padding: "14px 22px", fontSize: 13, alignItems: "center",
            background: i % 2 ? "rgba(255,255,255,0.015)" : "transparent",
            borderBottom: i < rows.length - 1 ? "1px solid rgba(255,255,255,0.04)" : "none",
          }}
        >
          <span style={{ color: "#94a3b8" }}>{r.label}</span>
          {r.values.map((v, j) => (
            <span
              key={j}
              style={{
                color: v === "—" ? "#475569" : (j === hlIdx ? "#00f0ff" : "#fff"),
                fontFamily: "var(--u2-font-mono)",
                fontWeight: j === hlIdx ? 600 : 400,
              }}
            >
              {v}
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}
