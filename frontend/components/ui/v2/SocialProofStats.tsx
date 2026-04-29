"use client";

import { useEffect, useRef, useState } from "react";

export interface SocialProofStat {
  k: string;
  v: string;
  sub?: string;
}

export interface SocialProofStatsProps {
  stats?: SocialProofStat[];
  animate?: boolean;
  columns?: number;
}

export function SocialProofStats({ stats = [], animate = false, columns }: SocialProofStatsProps) {
  const cols = columns || stats.length;
  return (
    <div style={{
      display: "grid",
      gridTemplateColumns: `repeat(${cols}, 1fr)`,
      gap: 24,
    }}>
      {stats.map((s, i) => (
        <StatCell key={s.k} s={s} animate={animate} delay={i * 120} />
      ))}
    </div>
  );
}

function StatCell({ s, animate, delay }: { s: SocialProofStat; animate: boolean; delay: number }) {
  const [shown, setShown] = useState<boolean>(!animate);
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!animate) return;
    const o = new IntersectionObserver(
      (ents) => {
        ents.forEach((e) => {
          if (e.isIntersecting) {
            setTimeout(() => setShown(true), delay);
            o.disconnect();
          }
        });
      },
      { threshold: 0.3 }
    );
    if (ref.current) o.observe(ref.current);
    return () => o.disconnect();
  }, [animate, delay]);

  return (
    <div
      ref={ref}
      style={{
        opacity: shown ? 1 : 0,
        transform: shown ? "translateY(0)" : "translateY(8px)",
        transition: "all 500ms var(--u2-ease-standard)",
      }}
    >
      <div style={{
        fontFamily: "var(--u2-font-display)", fontSize: 44,
        color: "#fff", fontWeight: 700, letterSpacing: "-0.03em",
        fontVariantNumeric: "tabular-nums",
      }}>
        {s.v}
      </div>
      <div style={{ color: "#94a3b8", fontSize: 13, marginTop: 4 }}>{s.k}</div>
      {s.sub && (
        <div style={{
          color: "#64748b", fontSize: 11,
          fontFamily: "var(--u2-font-mono)", marginTop: 2,
        }}>
          {s.sub}
        </div>
      )}
    </div>
  );
}
