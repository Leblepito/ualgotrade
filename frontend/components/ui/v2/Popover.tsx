"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

export type PopoverSide = "top" | "bottom";

export interface PopoverProps {
  open?: boolean;
  onClose?: () => void;
  trigger: ReactNode;
  children?: ReactNode;
  side?: PopoverSide;
}

export function Popover({ open, onClose, trigger, children, side = "bottom" }: PopoverProps) {
  const [isOpen, setIsOpen] = useState<boolean>(open ?? false);
  const ref = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    if (open != null) setIsOpen(open);
  }, [open]);

  useEffect(() => {
    if (!isOpen) return;
    const fn = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) {
        setIsOpen(false);
        onClose?.();
      }
    };
    document.addEventListener("mousedown", fn);
    return () => document.removeEventListener("mousedown", fn);
  }, [isOpen, onClose]);

  return (
    <span ref={ref} style={{ position: "relative", display: "inline-flex" }}>
      <span onClick={() => setIsOpen((v) => !v)}>{trigger}</span>
      {isOpen && (
        <div style={{
          position: "absolute",
          top: side === "bottom" ? "calc(100% + 8px)" : "auto",
          bottom: side === "top" ? "calc(100% + 8px)" : "auto",
          left: 0, zIndex: 60, minWidth: 220,
          background: "rgba(15,23,42,0.95)", backdropFilter: "blur(20px)",
          border: "1px solid rgba(255,255,255,0.10)",
          borderRadius: 12, padding: 12,
          boxShadow: "0 20px 40px -8px rgba(0,0,0,0.6)",
          animation: "fade-in 120ms",
        }}>
          {children}
        </div>
      )}
    </span>
  );
}
