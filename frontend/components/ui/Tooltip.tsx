"use client";

import { useState, useRef, useEffect, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/cn";

export type TooltipPlacement = "top" | "bottom" | "left" | "right";

export interface TooltipProps {
  content: ReactNode;
  placement?: TooltipPlacement;
  delay?: number;
  children: ReactNode;
  className?: string;
}

export function Tooltip({ content, placement = "top", delay = 300, children, className }: TooltipProps) {
  const [visible, setVisible] = useState(false);
  const [pos, setPos] = useState({ top: 0, left: 0 });
  const triggerRef = useRef<HTMLSpanElement>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  // eslint-disable-next-line react-hooks/purity
  const tooltipId = useRef(`tooltip-${Math.random().toString(36).slice(2, 8)}`);

  const show = () => {
    timerRef.current = setTimeout(() => setVisible(true), delay);
  };
  const hide = () => {
    clearTimeout(timerRef.current);
    setVisible(false);
  };

  useEffect(() => {
    if (!visible || !triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const gap = 8;
    let top = 0;
    let left = 0;

    switch (placement) {
      case "top":
        top = rect.top - gap + window.scrollY;
        left = rect.left + rect.width / 2 + window.scrollX;
        break;
      case "bottom":
        top = rect.bottom + gap + window.scrollY;
        left = rect.left + rect.width / 2 + window.scrollX;
        break;
      case "left":
        top = rect.top + rect.height / 2 + window.scrollY;
        left = rect.left - gap + window.scrollX;
        break;
      case "right":
        top = rect.top + rect.height / 2 + window.scrollY;
        left = rect.right + gap + window.scrollX;
        break;
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPos({ top, left });
  }, [visible, placement]);

  useEffect(() => () => clearTimeout(timerRef.current), []);

  const transformOrigin = {
    top: "translateX(-50%) translateY(-100%)",
    bottom: "translateX(-50%)",
    left: "translateX(-100%) translateY(-50%)",
    right: "translateY(-50%)",
  };

  return (
    <>
      <span
        ref={triggerRef}
        onMouseEnter={show}
        onMouseLeave={hide}
        onFocus={show}
        onBlur={hide}
        aria-describedby={visible ? tooltipId.current : undefined}
        className="inline-flex"
      >
        {children}
      </span>
      {visible &&
        createPortal(
          <div
            ref={tooltipRef}
            id={tooltipId.current}
            role="tooltip"
            style={{
              position: "absolute",
              top: pos.top,
              left: pos.left,
              transform: transformOrigin[placement],
              zIndex: 70,
            }}
            className={cn(
              "px-3 py-1.5 text-xs font-medium rounded-lg",
              "bg-[#0d1117] text-slate-100 border border-[var(--u2-border-default)] shadow-lg",
              "pointer-events-none animate-fade-in",
              className,
            )}
          >
            {content}
          </div>,
          document.body,
        )}
    </>
  );
}
