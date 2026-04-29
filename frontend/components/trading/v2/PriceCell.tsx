"use client";

import { useEffect, useRef, useState } from "react";

export type PriceCellSize = "sm" | "md" | "lg" | "xl";

export interface PriceCellProps {
  price: number;
  prev?: number;
  decimals?: number;
  suffix?: string;
  mono?: boolean;
  size?: PriceCellSize;
}

const FS: Record<PriceCellSize, number> = { sm: 13, md: 15, lg: 20, xl: 28 };

export function PriceCell({
  price, prev, decimals = 2, suffix = "", mono = true, size = "md",
}: PriceCellProps) {
  const [flash, setFlash] = useState<"up" | "down" | null>(null);
  const prevRef = useRef<number>(prev ?? price);

  useEffect(() => {
    if (prevRef.current !== price) {
      setFlash(price > prevRef.current ? "up" : "down");
      prevRef.current = price;
      const id = setTimeout(() => setFlash(null), 600);
      return () => clearTimeout(id);
    }
  }, [price]);

  const fs = FS[size];
  const color = flash === "up" ? "#00ff88" : flash === "down" ? "#ff3366" : "#fff";

  return (
    <span style={{
      display: "inline-flex", alignItems: "baseline", gap: 2,
      fontFamily: mono ? "var(--u2-font-mono)" : "inherit",
      fontVariantNumeric: "tabular-nums",
      fontSize: fs, color,
      padding: flash ? "2px 6px" : "0",
      margin: flash ? "-2px -6px" : 0,
      borderRadius: 4,
      background:
        flash === "up" ? "rgba(0,255,136,0.12)"
        : flash === "down" ? "rgba(255,51,102,0.12)"
        : "transparent",
      transition: "color 400ms, background var(--u2-flash-pricecell, 600ms) ease-out",
      fontWeight: 500,
    }}>
      {price.toLocaleString(undefined, {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      })}
      {suffix && (
        <span style={{ fontSize: fs * 0.7, color: "#64748b", marginLeft: 2 }}>{suffix}</span>
      )}
    </span>
  );
}
