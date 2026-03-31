"use client";

import { useMemo } from "react";
import DOMPurify from "isomorphic-dompurify";
import katex from "katex";

interface MathFormulaProps {
  formula: string;
  label?: string;
  displayMode?: boolean;
}

export default function MathFormula({ formula, label, displayMode = true }: MathFormulaProps) {
  const html = useMemo(() => {
    try {
      const rendered = katex.renderToString(formula, {
        displayMode,
        throwOnError: false,
      });
      return DOMPurify.sanitize(rendered, {
        ALLOWED_TAGS: ["span", "div", "svg", "path", "line", "rect", "g", "use", "defs", "clipPath", "foreignObject"],
        ALLOWED_ATTR: ["class", "style", "xmlns", "viewBox", "d", "width", "height", "x", "y", "fill", "stroke", "aria-hidden"],
      });
    } catch {
      return null;
    }
  }, [formula, displayMode]);

  return (
    <div className="my-3">
      {label && (
        <div className="text-xs text-slate-400 mb-1 font-medium">{label}</div>
      )}
      <div className="inline-block rounded-xl bg-white/[0.03] border border-white/[0.06] px-4 py-3">
        {html ? (
          <span
            className="text-[#00f0ff] text-sm"
            dangerouslySetInnerHTML={{ __html: html }}
          />
        ) : (
          <code className="text-[#00f0ff] font-mono text-sm tracking-wide whitespace-pre-wrap">
            {formula}
          </code>
        )}
      </div>
    </div>
  );
}
