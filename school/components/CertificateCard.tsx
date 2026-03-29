"use client";

import type { Certificate } from "@/lib/certification";
import { getCertificateShareText } from "@/lib/certification";
// Lazy load certificate-pdf (Canvas API) — only imported when user clicks download/print
const lazyPdf = () => import("@/lib/certificate-pdf");

interface CertificateCardProps {
  certificate: Certificate;
  onShare?: (platform: "x" | "linkedin" | "download") => void;
}

const LEVEL_STYLES: Record<Certificate["level"], { border: string; badge: string; glow: string }> = {
  beginner:     { border: "from-cyan-500/40 via-cyan-400/20 to-cyan-500/40",     badge: "bg-cyan-500/20 text-cyan-300 border-cyan-500/30",     glow: "hover:shadow-cyan-500/20" },
  intermediate: { border: "from-emerald-500/40 via-emerald-400/20 to-emerald-500/40", badge: "bg-emerald-500/20 text-emerald-300 border-emerald-500/30", glow: "hover:shadow-emerald-500/20" },
  advanced:     { border: "from-purple-500/40 via-purple-400/20 to-purple-500/40",  badge: "bg-purple-500/20 text-purple-300 border-purple-500/30",   glow: "hover:shadow-purple-500/20" },
};

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  } catch {
    return iso;
  }
}

export default function CertificateCard({ certificate: cert, onShare }: CertificateCardProps) {
  const styles = LEVEL_STYLES[cert.level];
  const passed = cert.score >= 70;

  function handleX() {
    const text = encodeURIComponent(getCertificateShareText(cert));
    window.open(`https://x.com/intent/tweet?text=${text}`, "_blank", "noopener");
    onShare?.("x");
  }

  function handleLinkedIn() {
    const url = encodeURIComponent("https://school.u2algo.com/certificates");
    const title = encodeURIComponent(`${cert.moduleName} Certificate`);
    window.open(
      `https://www.linkedin.com/sharing/share-offsite/?url=${url}&title=${title}`,
      "_blank",
      "noopener",
    );
    onShare?.("linkedin");
  }

  async function handleDownload() {
    const { downloadCertificate } = await lazyPdf();
    await downloadCertificate(cert);
    onShare?.("download");
  }

  async function handlePrint() {
    const { printCertificate } = await lazyPdf();
    await printCertificate(cert);
  }

  return (
    <div
      className={`relative rounded-2xl p-[1px] bg-gradient-to-br ${styles.border} transition-shadow duration-300 hover:shadow-lg ${styles.glow}`}
    >
      <div className="rounded-2xl bg-slate-900/90 backdrop-blur-sm p-5 sm:p-6 h-full flex flex-col gap-4">
        {/* Header row */}
        <div className="flex items-start justify-between gap-3">
          <p className="text-[10px] uppercase tracking-[0.2em] text-slate-500 font-medium mt-0.5">
            Certificate of Completion
          </p>
          <span
            className={`shrink-0 text-[10px] uppercase tracking-widest font-semibold px-2 py-0.5 rounded-full border ${styles.badge}`}
          >
            {cert.level}
          </span>
        </div>

        {/* Module name */}
        <div className="flex-1">
          <h3 className="text-xl sm:text-2xl font-bold text-white leading-tight">
            {cert.moduleName}
          </h3>
          <p className="mt-1 text-sm text-slate-300">{cert.studentName}</p>
        </div>

        {/* Score + date */}
        <div className="flex items-center justify-between text-sm">
          <span className={passed ? "font-semibold text-emerald-400" : "font-semibold text-rose-400"}>
            {cert.score}% — {passed ? "Passed" : "Attempted"}
          </span>
          <span className="text-slate-400">{formatDate(cert.earnedAt)}</span>
        </div>

        {/* Share buttons */}
        <div className="flex items-center gap-2 pt-1 border-t border-white/5">
          <button
            onClick={handleX}
            aria-label="Share on X"
            className="flex-1 flex items-center justify-center gap-1.5 text-xs text-slate-300 hover:text-white bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg py-2 transition-colors duration-150"
          >
            <XIcon />
            <span>Share</span>
          </button>
          <button
            onClick={handleLinkedIn}
            aria-label="Share on LinkedIn"
            className="flex-1 flex items-center justify-center gap-1.5 text-xs text-slate-300 hover:text-white bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg py-2 transition-colors duration-150"
          >
            <LinkedInIcon />
            <span>LinkedIn</span>
          </button>
          <button
            onClick={handlePrint}
            aria-label="Print certificate"
            className="flex-1 flex items-center justify-center gap-1.5 text-xs text-slate-300 hover:text-white bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg py-2 transition-colors duration-150"
          >
            <PrintIcon />
            <span>Print</span>
          </button>
          <button
            onClick={handleDownload}
            aria-label="Download certificate as PNG"
            className="flex-1 flex items-center justify-center gap-1.5 text-xs text-slate-300 hover:text-white bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg py-2 transition-colors duration-150"
          >
            <DownloadIcon />
            <span>PNG</span>
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Inline SVG icons (no external dep) ───────────────────────────────────────

function XIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-4.714-6.231-5.401 6.231H2.74l7.73-8.835L1.254 2.25H8.08l4.253 5.622 5.91-5.622zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  );
}

function LinkedInIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 01-2.063-2.065 2.064 2.064 0 112.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
    </svg>
  );
}

function PrintIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polyline points="6 9 6 2 18 2 18 9" />
      <path d="M6 18H4a2 2 0 01-2-2v-5a2 2 0 012-2h16a2 2 0 012 2v5a2 2 0 01-2 2h-2" />
      <rect x="6" y="14" width="12" height="8" />
    </svg>
  );
}

function DownloadIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4" />
      <polyline points="7 10 12 15 17 10" />
      <line x1="12" y1="15" x2="12" y2="3" />
    </svg>
  );
}
