"use client";

import type { CSSProperties, ReactNode } from "react";
import { IconButton } from "./IconButton";

export type DrawerSide = "left" | "right";

export interface DrawerProps {
  open: boolean;
  onClose?: () => void;
  side?: DrawerSide;
  title?: ReactNode;
  children?: ReactNode;
  width?: number;
}

export function Drawer({ open, onClose, side = "right", title, children, width = 420 }: DrawerProps) {
  if (!open) return null;
  const sideStyle: CSSProperties = side === "right" ? { right: 0 } : { left: 0 };
  return (
    <div
      onClick={onClose}
      style={{
        position: "fixed", inset: 0, zIndex: 100,
        background: "rgba(0,0,0,0.55)", backdropFilter: "blur(4px)",
      }}
    >
      <aside
        onClick={(e) => e.stopPropagation()}
        style={{
          position: "absolute", top: 0, bottom: 0, ...sideStyle, width,
          background: "rgba(10,10,26,0.97)", backdropFilter: "blur(20px)",
          borderLeft: side === "right" ? "1px solid rgba(255,255,255,0.08)" : undefined,
          borderRight: side === "left" ? "1px solid rgba(255,255,255,0.08)" : undefined,
          display: "flex", flexDirection: "column",
          animation: `${side === "right" ? "slide-in-right" : "slide-in-left"} 300ms cubic-bezier(0.22,1,0.36,1)`,
        }}
      >
        <div style={{
          display: "flex", alignItems: "center", justifyContent: "space-between",
          padding: "16px 20px",
          borderBottom: "1px solid rgba(255,255,255,0.06)",
        }}>
          <div style={{
            fontFamily: "var(--u2-font-display)",
            fontWeight: 600, color: "#fff", fontSize: 16,
          }}>
            {title}
          </div>
          <IconButton name="X" onClick={onClose} label="Close" />
        </div>
        <div style={{ padding: 20, overflowY: "auto", flex: 1 }}>{children}</div>
      </aside>
    </div>
  );
}
