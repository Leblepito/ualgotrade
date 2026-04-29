"use client";

import { useEffect, useRef, useState } from "react";
import { Icon, type IconName } from "./Icon";

export interface ComboboxOption {
  value: string;
  label: string;
  icon?: IconName;
}

export interface ComboboxProps {
  label?: string;
  value?: string;
  onChange?: (v: string) => void;
  options?: ComboboxOption[];
  placeholder?: string;
}

export function Combobox({
  label, value, onChange, options = [], placeholder = "Search…",
}: ComboboxProps) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const fn = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", fn);
    return () => document.removeEventListener("mousedown", fn);
  }, [open]);

  const filtered = options.filter((o) => o.label.toLowerCase().includes(q.toLowerCase()));
  const selected = options.find((o) => o.value === value);

  return (
    <div ref={ref} style={{ position: "relative" }}>
      {label && (
        <div style={{ fontSize: 12, fontWeight: 500, color: "#94a3b8", marginBottom: 6 }}>{label}</div>
      )}
      <button
        type="button"
        onClick={() => setOpen(true)}
        style={{
          width: "100%", display: "flex", alignItems: "center", gap: 8,
          height: 40, padding: "0 12px",
          background: "rgba(255,255,255,0.03)",
          border: "1px solid rgba(255,255,255,0.10)",
          borderRadius: 10,
          color: selected ? "#fff" : "#64748b",
          cursor: "pointer", fontSize: 14,
        }}
      >
        <Icon name="Search" size={14} style={{ color: "#64748b" }} />
        {selected?.label || placeholder}
      </button>
      {open && (
        <div style={{
          position: "absolute", top: "calc(100% + 6px)", left: 0, right: 0,
          background: "rgba(15,23,42,0.95)", backdropFilter: "blur(20px)",
          border: "1px solid rgba(255,255,255,0.10)", borderRadius: 10, padding: 4,
          boxShadow: "0 20px 40px -12px rgba(0,0,0,0.6)", zIndex: 20,
        }}>
          <input
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={placeholder}
            style={{
              width: "100%", padding: "8px 10px",
              background: "rgba(255,255,255,0.04)", border: 0, borderRadius: 7,
              color: "#fff", outline: 0, fontSize: 13, marginBottom: 4,
            }}
          />
          <div style={{ maxHeight: 220, overflowY: "auto" }}>
            {filtered.map((o) => (
              <button
                type="button"
                key={o.value}
                onClick={() => { onChange?.(o.value); setOpen(false); setQ(""); }}
                style={{
                  width: "100%", display: "flex", gap: 8,
                  padding: "8px 10px", borderRadius: 7,
                  background: "transparent", border: 0, color: "#fff",
                  cursor: "pointer", fontSize: 13, textAlign: "left", alignItems: "center",
                }}
              >
                {o.icon && <Icon name={o.icon} size={14} />}
                {o.label}
              </button>
            ))}
            {filtered.length === 0 && (
              <div style={{ padding: 10, color: "#64748b", fontSize: 12 }}>No results</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
