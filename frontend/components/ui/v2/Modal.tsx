"use client";

import type { ReactNode } from "react";
import { IconButton } from "./IconButton";

export type ModalSize = "sm" | "md" | "lg" | "xl";

export interface ModalProps {
  open: boolean;
  onClose?: () => void;
  title?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
  size?: ModalSize;
}

const MAX_W: Record<ModalSize, number> = { sm: 400, md: 560, lg: 760, xl: 980 };

export function Modal({ open, onClose, title, children, footer, size = "md" }: ModalProps) {
  if (!open) return null;
  return (
    <div
      onClick={onClose}
      style={{
        position: "fixed", inset: 0, zIndex: 100,
        display: "grid", placeItems: "center",
        background: "rgba(0,0,0,0.7)", backdropFilter: "blur(6px)",
        animation: "fade-in 200ms ease-out",
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: "90vw", maxWidth: MAX_W[size],
          background: "rgba(15,23,42,0.95)", backdropFilter: "blur(24px)",
          border: "1px solid rgba(255,255,255,0.10)", borderRadius: 16,
          boxShadow: "0 40px 80px -20px rgba(0,0,0,0.8)",
          overflow: "hidden",
          animation: "stagger-in 250ms cubic-bezier(0.22,1,0.36,1)",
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
        <div style={{ padding: 20 }}>{children}</div>
        {footer && (
          <div style={{
            padding: "14px 20px",
            borderTop: "1px solid rgba(255,255,255,0.06)",
            display: "flex", justifyContent: "flex-end", gap: 8,
          }}>
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
