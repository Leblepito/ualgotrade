import Image from "next/image";
import { Twitter, Instagram, Facebook } from "lucide-react";

const SOCIAL_LINKS = {
    twitter: process.env.NEXT_PUBLIC_SOCIAL_TWITTER || "https://x.com/u2algo",
    instagram: process.env.NEXT_PUBLIC_SOCIAL_INSTAGRAM || "https://instagram.com/u2algo",
    facebook: process.env.NEXT_PUBLIC_SOCIAL_FACEBOOK || "https://facebook.com/u2algo",
};

export const Footer = () => {
    return (
        <footer className="w-full mt-auto border-t border-[var(--u2-border-subtle)]" style={{ backgroundColor: 'var(--u2-surface-base)' }}>
            <div className="max-w-7xl mx-auto px-4 py-8 sm:px-6 lg:px-8">
                <div className="grid grid-cols-1 gap-8 mb-8 sm:grid-cols-2 sm:items-start">
                    <div>
                        <div className="flex items-center gap-2 mb-4">
                            <Image
                                src="/brand/logo-mark.svg"
                                alt="U2Algo"
                                width={32}
                                height={32}
                                className="w-8 h-8 rounded-lg border border-[var(--u2-border-subtle)]"
                                style={{ backgroundColor: 'var(--u2-surface-raised)' }}
                                draggable={false}
                                unoptimized
                            />
                            <span className="text-lg font-bold text-[var(--u2-text-primary)] font-space font-display">U2ALGO</span>
                        </div>
                        <p className="text-[var(--u2-text-secondary)] text-sm leading-relaxed max-w-xs">
                            U2Algo is a backtest and signal platform for retail crypto traders.
                        </p>
                    </div>

                    {/* Social Follow */}
                    <div className="sm:text-right">
                        <p className="text-[10px] uppercase tracking-widest font-bold mb-3" style={{ color: 'var(--u2-text-muted)' }}>
                            Follow Us
                        </p>
                        <div className="flex items-center gap-3 sm:justify-end">
                            <a
                                href={SOCIAL_LINKS.twitter}
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label="Follow u2Algo on X (Twitter)"
                                className="flex items-center justify-center w-9 h-9 rounded-lg border transition-all duration-200 hover:border-[#00f0ff]/50 hover:bg-[#00f0ff]/10 hover:text-[#00f0ff]"
                                style={{ borderColor: 'var(--u2-border-default)', color: 'var(--u2-text-muted)' }}
                            >
                                <Twitter className="w-4 h-4" />
                            </a>
                            <a
                                href={SOCIAL_LINKS.instagram}
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label="Follow u2Algo on Instagram"
                                className="flex items-center justify-center w-9 h-9 rounded-lg border transition-all duration-200 hover:border-pink-500/50 hover:bg-pink-500/10 hover:text-pink-400"
                                style={{ borderColor: 'var(--u2-border-default)', color: 'var(--u2-text-muted)' }}
                            >
                                <Instagram className="w-4 h-4" />
                            </a>
                            <a
                                href={SOCIAL_LINKS.facebook}
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label="Follow u2Algo on Facebook"
                                className="flex items-center justify-center w-9 h-9 rounded-lg border transition-all duration-200 hover:border-blue-500/50 hover:bg-blue-500/10 hover:text-blue-400"
                                style={{ borderColor: 'var(--u2-border-default)', color: 'var(--u2-text-muted)' }}
                            >
                                <Facebook className="w-4 h-4" />
                            </a>
                        </div>
                    </div>
                </div>

                <div className="pt-8 border-t border-[var(--u2-border-subtle)] flex flex-col md:flex-row justify-between items-center gap-4 text-xs text-[var(--u2-text-muted)]">
                    <p>&copy; {new Date().getFullYear()} U2Algo. All rights reserved.</p>
                    <div className="flex gap-6">
                        <a href="/privacy-policy" className="hover:text-[var(--u2-text-secondary)] transition-colors">Privacy Policy</a>
                        <a href="/terms-of-service" className="hover:text-[var(--u2-text-secondary)] transition-colors">Terms of Service</a>
                    </div>
                </div>
            </div>
        </footer>
    );
};
