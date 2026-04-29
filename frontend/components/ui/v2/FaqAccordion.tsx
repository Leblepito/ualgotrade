"use client";

import { useState } from "react";
import { Icon } from "./Icon";

export interface FaqItem {
  q: string;
  a: string;
}

export interface FaqAccordionProps {
  items?: FaqItem[];
  singleOpen?: boolean;
  /** When true, emits inline JSON-LD FAQPage schema. */
  seo?: boolean;
}

export function FaqAccordion({ items = [], singleOpen = true, seo }: FaqAccordionProps) {
  const [open, setOpen] = useState<Set<number>>(() => new Set([0]));

  const toggle = (i: number) => {
    setOpen((prev) => {
      const next = new Set(singleOpen ? [] : prev);
      if (prev.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });
  };

  const jsonLd = seo
    ? {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: items.map((f) => ({
          "@type": "Question",
          name: f.q,
          acceptedAnswer: { "@type": "Answer", text: f.a },
        })),
      }
    : null;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      {seo && jsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      )}
      {items.map((f, i) => {
        const on = open.has(i);
        return (
          <div
            key={i}
            style={{
              borderRadius: 12,
              background: "rgba(255,255,255,0.02)",
              border: "1px solid rgba(255,255,255,0.06)",
              overflow: "hidden",
            }}
          >
            <button
              type="button"
              onClick={() => toggle(i)}
              aria-expanded={on}
              style={{
                width: "100%", padding: "18px 22px",
                background: "transparent", border: 0, textAlign: "left",
                display: "flex", alignItems: "center", gap: 14,
                cursor: "pointer", color: "#fff", fontSize: 15, fontWeight: 500,
                fontFamily: "var(--u2-font-sans)",
              }}
            >
              <span style={{ flex: 1 }}>{f.q}</span>
              <Icon name={on ? "Minus" : "Plus"} size={16} style={{ color: "#00f0ff" }} />
            </button>
            {on && (
              <div style={{
                padding: "0 22px 20px",
                color: "#94a3b8", fontSize: 14, lineHeight: 1.65, maxWidth: 640,
              }}>
                {f.a}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
