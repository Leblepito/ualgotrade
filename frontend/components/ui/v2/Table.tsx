"use client";

import type { ReactNode } from "react";

export interface TableColumn<R = Record<string, unknown>> {
  key: string;
  label: ReactNode;
  align?: "left" | "right" | "center";
  width?: number | string;
  mono?: boolean;
  render?: (row: R) => ReactNode;
}

export interface TableProps<R = Record<string, unknown>> {
  columns: TableColumn<R>[];
  rows: R[];
  dense?: boolean;
  striped?: boolean;
  stickyHeader?: boolean;
  onRowClick?: (row: R) => void;
}

export function Table<R extends Record<string, unknown>>({
  columns, rows, dense = false, striped = false, stickyHeader = false, onRowClick,
}: TableProps<R>) {
  return (
    <div style={{
      overflowX: "auto", borderRadius: 12,
      border: "1px solid rgba(255,255,255,0.06)",
      background: "rgba(255,255,255,0.02)",
    }}>
      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
        <thead style={{
          position: stickyHeader ? "sticky" : "static",
          top: 0,
          background: "rgba(15,23,42,0.95)",
          backdropFilter: "blur(8px)",
        }}>
          <tr>
            {columns.map((c) => (
              <th
                key={c.key}
                style={{
                  textAlign: c.align || "left",
                  padding: `${dense ? 8 : 12}px 14px`,
                  color: "#64748b", fontWeight: 500, fontSize: 11,
                  textTransform: "uppercase", letterSpacing: "0.08em",
                  fontFamily: "var(--u2-font-mono)",
                  borderBottom: "1px solid rgba(255,255,255,0.06)",
                  width: c.width,
                }}
              >
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr
              key={i}
              onClick={() => onRowClick?.(r)}
              style={{
                background: striped && i % 2 === 1 ? "rgba(255,255,255,0.015)" : "transparent",
                cursor: onRowClick ? "pointer" : "default",
                transition: "background 100ms",
              }}
              onMouseEnter={(e) => { if (onRowClick) e.currentTarget.style.background = "rgba(0,240,255,0.04)"; }}
              onMouseLeave={(e) => {
                if (onRowClick) {
                  e.currentTarget.style.background = striped && i % 2 === 1 ? "rgba(255,255,255,0.015)" : "transparent";
                }
              }}
            >
              {columns.map((c) => (
                <td
                  key={c.key}
                  style={{
                    padding: `${dense ? 8 : 12}px 14px`,
                    textAlign: c.align || "left",
                    color: "#fff",
                    borderBottom: i === rows.length - 1 ? 0 : "1px solid rgba(255,255,255,0.04)",
                    fontFamily: c.mono ? "var(--u2-font-mono)" : "var(--u2-font-sans)",
                    fontVariantNumeric: c.mono ? "tabular-nums" : "normal",
                  }}
                >
                  {c.render ? c.render(r) : (r[c.key] as ReactNode)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
