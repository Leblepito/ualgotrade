import Image from "next/image";

export const Footer = () => {
    return (
        <footer className="w-full mt-auto border-t border-[var(--u2-border-subtle)]" style={{ backgroundColor: 'var(--u2-surface-base)' }}>
            <div className="max-w-7xl mx-auto px-4 py-8 sm:px-6 lg:px-8">
                <div className="grid grid-cols-1 gap-8 mb-8">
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
