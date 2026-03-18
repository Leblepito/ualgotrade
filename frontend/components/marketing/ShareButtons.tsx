"use client";

import { useState } from "react";
import { Twitter, Facebook, Link2, Check, Share2, Linkedin } from "lucide-react";

interface ShareButtonsProps {
  title: string;
  url?: string;
  compact?: boolean;
}

interface ShareItem {
  label: string;
  icon: React.ReactNode;
  getHref: (url: string, title: string) => string | null;
  hoverClass: string;
  isButton?: boolean;
}

export function ShareButtons({ title, url, compact = false }: ShareButtonsProps) {
  const [copied, setCopied] = useState(false);

  const shareUrl = url || (typeof window !== "undefined" ? window.location.href : "");
  const encodedUrl = encodeURIComponent(shareUrl);
  const encodedTitle = encodeURIComponent(title);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Fallback for older browsers
      const el = document.createElement("textarea");
      el.value = shareUrl;
      el.style.position = "fixed";
      el.style.opacity = "0";
      document.body.appendChild(el);
      el.select();
      document.execCommand("copy");
      document.body.removeChild(el);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  const handleNativeShare = async () => {
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({ title, url: shareUrl });
      } catch {
        // User cancelled or unsupported
      }
    }
  };

  const shareItems: ShareItem[] = [
    {
      label: "Share on X",
      icon: <Twitter className="w-3.5 h-3.5" />,
      getHref: (u, t) => `https://x.com/intent/tweet?text=${encodeURIComponent(t)}&url=${encodeURIComponent(u)}`,
      hoverClass: "hover:border-sky-400/40 hover:bg-sky-400/10 hover:text-sky-400",
    },
    {
      label: "Share on LinkedIn",
      icon: <Linkedin className="w-3.5 h-3.5" />,
      getHref: (u) => `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(u)}`,
      hoverClass: "hover:border-blue-500/40 hover:bg-blue-500/10 hover:text-blue-400",
    },
    {
      label: "Share on Facebook",
      icon: <Facebook className="w-3.5 h-3.5" />,
      getHref: (u) => `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(u)}`,
      hoverClass: "hover:border-indigo-500/40 hover:bg-indigo-500/10 hover:text-indigo-400",
    },
  ];

  const btnClass = (hover: string) =>
    `flex items-center justify-center w-8 h-8 rounded-lg border border-white/[0.08] text-white/35 transition-all duration-200 ${hover}`;

  return (
    <div className="flex items-center gap-2 flex-wrap">
      <span className="text-xs font-medium text-white/25 select-none">Share:</span>

      {shareItems.map((item) => {
        const href = item.getHref(shareUrl, title);
        return (
          <a
            key={item.label}
            href={href ?? "#"}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={item.label}
            className={btnClass(item.hoverClass)}
            onClick={!href ? (e) => e.preventDefault() : undefined}
          >
            {item.icon}
          </a>
        );
      })}

      {/* Copy link */}
      <button
        type="button"
        onClick={handleCopy}
        aria-label={copied ? "Link copied!" : "Copy link"}
        title={copied ? "Copied!" : "Copy link"}
        className={`flex items-center gap-1.5 px-2.5 h-8 rounded-lg border transition-all duration-200 text-xs font-medium ${
          copied
            ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
            : "border-white/[0.08] text-white/35 hover:border-emerald-500/30 hover:bg-emerald-500/10 hover:text-emerald-400"
        }`}
      >
        {copied ? (
          <>
            <Check className="w-3.5 h-3.5" />
            <span>Copied!</span>
          </>
        ) : (
          <>
            <Link2 className="w-3.5 h-3.5" />
            <span>Copy</span>
          </>
        )}
      </button>

      {/* Native share (mobile) */}
      {typeof navigator !== "undefined" && "share" in navigator && (
        <button
          type="button"
          onClick={handleNativeShare}
          aria-label="Share via system"
          className={btnClass("hover:border-violet-500/40 hover:bg-violet-500/10 hover:text-violet-400")}
        >
          <Share2 className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
}
