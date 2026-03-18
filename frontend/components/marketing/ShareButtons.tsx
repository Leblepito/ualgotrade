"use client";

import { useState } from "react";
import { Twitter, Facebook, Link2, Check } from "lucide-react";

interface ShareButtonsProps {
    title: string;
    url?: string;
}

export function ShareButtons({ title, url }: ShareButtonsProps) {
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
            // fallback: select text
        }
    };

    return (
        <div className="flex items-center gap-2">
            <span className="text-xs font-medium mr-1" style={{ color: 'var(--u2-text-muted)' }}>Share:</span>

            <a
                href={`https://x.com/intent/tweet?text=${encodedTitle}&url=${encodedUrl}`}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Share on X (Twitter)"
                className="flex items-center justify-center w-8 h-8 rounded-lg border transition-all duration-200 hover:border-[#00f0ff]/50 hover:bg-[#00f0ff]/10 hover:text-[#00f0ff]"
                style={{ borderColor: 'var(--u2-border-default)', color: 'var(--u2-text-muted)' }}
            >
                <Twitter className="w-3.5 h-3.5" />
            </a>

            <a
                href={`https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Share on Facebook"
                className="flex items-center justify-center w-8 h-8 rounded-lg border transition-all duration-200 hover:border-blue-500/50 hover:bg-blue-500/10 hover:text-blue-400"
                style={{ borderColor: 'var(--u2-border-default)', color: 'var(--u2-text-muted)' }}
            >
                <Facebook className="w-3.5 h-3.5" />
            </a>

            <button
                type="button"
                onClick={handleCopy}
                aria-label="Copy link"
                className="flex items-center justify-center w-8 h-8 rounded-lg border transition-all duration-200 hover:border-[#00ff88]/50 hover:bg-[#00ff88]/10 hover:text-[#00ff88]"
                style={{ borderColor: 'var(--u2-border-default)', color: copied ? '#00ff88' : 'var(--u2-text-muted)' }}
            >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Link2 className="w-3.5 h-3.5" />}
            </button>
        </div>
    );
}
