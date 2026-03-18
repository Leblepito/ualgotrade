import { Twitter, Instagram, Facebook } from "lucide-react";

const SOCIAL_LINKS = {
    twitter: process.env.NEXT_PUBLIC_SOCIAL_TWITTER || "https://x.com/u2algo",
    instagram: process.env.NEXT_PUBLIC_SOCIAL_INSTAGRAM || "https://instagram.com/u2algo",
    facebook: process.env.NEXT_PUBLIC_SOCIAL_FACEBOOK || "https://facebook.com/u2algo",
};

export function SocialFollowCTA() {
    return (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 p-5 rounded-xl border mb-10"
            style={{ borderColor: 'var(--u2-border-default)', background: 'var(--u2-surface-raised)' }}
        >
            <div>
                <p className="text-sm font-semibold text-foreground mb-0.5">
                    Get daily trading insights
                </p>
                <p className="text-xs text-muted-foreground">
                    Follow u2Algo for Elliott Wave analysis, SMC setups, and AI signals.
                </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
                <a
                    href={SOCIAL_LINKS.twitter}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Follow on X"
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-all duration-200 hover:border-[#00f0ff]/50 hover:bg-[#00f0ff]/10 hover:text-[#00f0ff]"
                    style={{ borderColor: 'var(--u2-border-default)', color: 'var(--u2-text-muted)' }}
                >
                    <Twitter className="w-3.5 h-3.5" />
                    <span>X</span>
                </a>
                <a
                    href={SOCIAL_LINKS.instagram}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Follow on Instagram"
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-all duration-200 hover:border-pink-500/50 hover:bg-pink-500/10 hover:text-pink-400"
                    style={{ borderColor: 'var(--u2-border-default)', color: 'var(--u2-text-muted)' }}
                >
                    <Instagram className="w-3.5 h-3.5" />
                    <span>Instagram</span>
                </a>
                <a
                    href={SOCIAL_LINKS.facebook}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Follow on Facebook"
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-all duration-200 hover:border-blue-500/50 hover:bg-blue-500/10 hover:text-blue-400"
                    style={{ borderColor: 'var(--u2-border-default)', color: 'var(--u2-text-muted)' }}
                >
                    <Facebook className="w-3.5 h-3.5" />
                    <span>Facebook</span>
                </a>
            </div>
        </div>
    );
}
