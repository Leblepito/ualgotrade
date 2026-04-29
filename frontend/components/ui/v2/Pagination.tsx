"use client";

import type { CSSProperties } from "react";
import { Icon } from "./Icon";

export interface PaginationProps {
  total: number;
  page: number;
  onChange: (page: number) => void;
  pageSize?: number;
}

const BTN: CSSProperties = {
  width: 30, height: 30,
  display: "grid", placeItems: "center",
  borderRadius: 7, border: 0, cursor: "pointer",
  fontSize: 12, fontFamily: "var(--u2-font-mono)",
};

export function Pagination({ total, page, onChange, pageSize = 10 }: PaginationProps) {
  const pages = Math.ceil(total / pageSize);
  const nums: (number | "…")[] = [];
  for (let i = 1; i <= pages; i++) {
    if (i === 1 || i === pages || Math.abs(i - page) <= 1) {
      nums.push(i);
    } else if (nums[nums.length - 1] !== "…") {
      nums.push("…");
    }
  }
  return (
    <div style={{ display: "inline-flex", gap: 4, alignItems: "center" }}>
      <button
        type="button"
        onClick={() => onChange(Math.max(1, page - 1))}
        style={{ ...BTN, background: "rgba(255,255,255,0.04)", color: "#94a3b8" }}
      >
        <Icon name="ChevronLeft" size={14} />
      </button>
      {nums.map((n, i) => (
        <button
          type="button"
          key={i}
          disabled={n === "…"}
          onClick={() => n !== "…" && onChange(n)}
          style={{
            ...BTN,
            background: n === page ? "rgba(0,240,255,0.12)" : "rgba(255,255,255,0.04)",
            color: n === page ? "#00f0ff" : "#fff",
          }}
        >
          {n}
        </button>
      ))}
      <button
        type="button"
        onClick={() => onChange(Math.min(pages, page + 1))}
        style={{ ...BTN, background: "rgba(255,255,255,0.04)", color: "#94a3b8" }}
      >
        <Icon name="ChevronRight" size={14} />
      </button>
    </div>
  );
}
