"use client";

import { useState } from "react";
import { Share2, Check, Twitter, Linkedin, Link2 } from "lucide-react";

interface ShareButtonProps {
  /** Title for social share text */
  title: string;
  /** URL to share (defaults to current page) */
  url?: string;
  /** Compact mode — icon only */
  compact?: boolean;
  className?: string;
}

/**
 * ShareButton — dropdown with X, LinkedIn, Copy URL.
 * Used on strategy detail, backtest results, certificates.
 */
export function ShareButton({ title, url, compact = false, className = "" }: ShareButtonProps) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const shareUrl = url || (typeof window !== "undefined" ? window.location.href : "");
  const encodedUrl = encodeURIComponent(shareUrl);
  const encodedTitle = encodeURIComponent(title);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback for older browsers
      const input = document.createElement("input");
      input.value = shareUrl;
      document.body.appendChild(input);
      input.select();
      document.execCommand("copy");
      document.body.removeChild(input);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const SHARE_TARGETS = [
    {
      label: "Share on X",
      icon: Twitter,
      href: `https://x.com/intent/tweet?text=${encodedTitle}&url=${encodedUrl}`,
      hoverColor: "hover:text-[#00f0ff] hover:bg-[#00f0ff]/10",
    },
    {
      label: "Share on LinkedIn",
      icon: Linkedin,
      href: `https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`,
      hoverColor: "hover:text-blue-400 hover:bg-blue-400/10",
    },
  ];

  return (
    <div className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className={`flex items-center gap-2 rounded-lg border border-white/[0.08] text-slate-400 hover:text-white hover:bg-white/[0.04] transition-all ${
          compact ? "w-8 h-8 justify-center" : "px-3 py-1.5 text-xs font-medium"
        }`}
        aria-label="Share"
        aria-expanded={open}
      >
        <Share2 className="w-3.5 h-3.5" />
        {!compact && "Share"}
      </button>

      {open && (
        <>
          {/* Backdrop */}
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />

          {/* Dropdown */}
          <div className="absolute right-0 top-full mt-2 z-50 w-48 rounded-xl bg-slate-900/95 backdrop-blur-sm border border-white/[0.08] shadow-xl overflow-hidden animate-fade-in">
            {SHARE_TARGETS.map(({ label, icon: Icon, href, hoverColor }) => (
              <a
                key={label}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className={`flex items-center gap-2.5 px-3 py-2.5 text-xs text-slate-300 transition-all ${hoverColor}`}
                onClick={() => setOpen(false)}
              >
                <Icon className="w-3.5 h-3.5" />
                {label}
              </a>
            ))}
            <button
              type="button"
              onClick={handleCopy}
              className="flex items-center gap-2.5 px-3 py-2.5 text-xs text-slate-300 hover:text-[#00ff88] hover:bg-[#00ff88]/10 transition-all w-full"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Link2 className="w-3.5 h-3.5" />}
              {copied ? "Copied!" : "Copy Link"}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
