"use client";

import { useState, type CSSProperties, type ReactNode } from "react";

export type TooltipSide = "top" | "bottom" | "left" | "right";

export interface TooltipProps {
  content: ReactNode;
  side?: TooltipSide;
  children?: ReactNode;
}

const POS: Record<TooltipSide, CSSProperties> = {
  top:    { bottom: "calc(100% + 8px)", left: "50%", transform: "translateX(-50%)" },
  bottom: { top: "calc(100% + 8px)", left: "50%", transform: "translateX(-50%)" },
  left:   { right: "calc(100% + 8px)", top: "50%", transform: "translateY(-50%)" },
  right:  { left: "calc(100% + 8px)", top: "50%", transform: "translateY(-50%)" },
};

export function Tooltip({ content, side = "top", children }: TooltipProps) {
  const [show, setShow] = useState(false);
  return (
    <span
      style={{ position: "relative", display: "inline-flex" }}
      onMouseEnter={() => setShow(true)}
      onMouseLeave={() => setShow(false)}
    >
      {children}
      {show && (
        <span style={{
          position: "absolute", ...POS[side],
          padding: "6px 10px",
          background: "rgba(15,23,42,0.95)",
          border: "1px solid rgba(255,255,255,0.10)",
          borderRadius: 6, color: "#fff", fontSize: 12,
          whiteSpace: "nowrap", zIndex: 50,
          boxShadow: "0 8px 16px -4px rgba(0,0,0,0.5)",
          animation: "fade-in 120ms",
        }}>
          {content}
        </span>
      )}
    </span>
  );
}
