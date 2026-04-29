"use client";

import { useEffect, useRef, useState, type CSSProperties, type ElementType, type ReactNode } from "react";

export type ScrollyDirection = "up" | "down" | "left" | "right";

export interface ScrollyRevealProps {
  children?: ReactNode;
  direction?: ScrollyDirection;
  threshold?: number;
  delay?: number;
  as?: ElementType;
  style?: CSSProperties;
}

const OFFSETS: Record<ScrollyDirection, string> = {
  up:    "translateY(24px)",
  down:  "translateY(-24px)",
  left:  "translateX(24px)",
  right: "translateX(-24px)",
};

export function ScrollyReveal({
  children,
  direction = "up",
  threshold = 0.2,
  delay = 0,
  as: As = "div",
  style = {},
}: ScrollyRevealProps) {
  const ref = useRef<HTMLElement | null>(null);
  const [shown, setShown] = useState<boolean>(false);

  useEffect(() => {
    const reduce =
      typeof window !== "undefined" &&
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      setShown(true);
      return;
    }
    const o = new IntersectionObserver(
      (ents) => {
        ents.forEach((e) => {
          if (e.isIntersecting) {
            setTimeout(() => setShown(true), delay);
            o.disconnect();
          }
        });
      },
      { threshold }
    );
    if (ref.current) o.observe(ref.current);
    return () => o.disconnect();
  }, [threshold, delay]);

  const Tag = As as ElementType;
  return (
    <Tag
      ref={ref}
      style={{
        opacity: shown ? 1 : 0,
        transform: shown ? "none" : OFFSETS[direction],
        transition: "opacity 600ms var(--u2-ease-standard), transform 600ms var(--u2-ease-standard)",
        ...style,
      }}
    >
      {children}
    </Tag>
  );
}
