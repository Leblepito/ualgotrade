"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { getAccessToken, setAccessToken, signOut as authSignOut } from "@/lib/auth";
import { useI18n } from "@/lib/i18n/context";
import { LOCALES, LOCALE_FLAGS, LOCALE_NAMES, type Locale } from "@/lib/i18n/locales";
import { ThemeToggle } from "@/components/ThemeToggle";

/* ------------------------------------------------------------------ */
/*  Language Switcher Dropdown                                          */
/* ------------------------------------------------------------------ */

function LanguageSwitcher() {
    const { locale, setLocale } = useI18n();
    const [open, setOpen] = useState(false);
    const ref = useRef<HTMLDivElement>(null);
    const triggerRef = useRef<HTMLButtonElement>(null);

    useEffect(() => {
        function handleClick(e: MouseEvent) {
            if (ref.current && !ref.current.contains(e.target as Node)) {
                setOpen(false);
            }
        }
        document.addEventListener("mousedown", handleClick);
        return () => document.removeEventListener("mousedown", handleClick);
    }, []);

    const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
        if (e.key === "Escape") {
            setOpen(false);
            triggerRef.current?.focus();
        }
        if (!open) return;
        const idx = LOCALES.indexOf(locale);
        if (e.key === "ArrowDown") {
            e.preventDefault();
            const next = LOCALES[(idx + 1) % LOCALES.length] as Locale;
            setLocale(next);
        } else if (e.key === "ArrowUp") {
            e.preventDefault();
            const prev = LOCALES[(idx - 1 + LOCALES.length) % LOCALES.length] as Locale;
            setLocale(prev);
        }
    }, [open, locale, setLocale]);

    return (
        <div ref={ref} className="relative" onKeyDown={handleKeyDown}>
            <button
                ref={triggerRef}
                type="button"
                onClick={() => setOpen((v) => !v)}
                className="flex items-center gap-1.5 px-2.5 py-1.5 text-sm font-medium text-slate-400 hover:text-white hover:bg-white/[0.04] rounded-lg transition-colors border border-white/[0.06]"
                title="Change language"
                aria-expanded={open}
                aria-haspopup="listbox"
                aria-label="Change language"
            >
                <span className="text-base leading-none">{LOCALE_FLAGS[locale]}</span>
                <span className="uppercase text-[11px] font-bold tracking-wider">{locale}</span>
                <svg
                    className={`w-3 h-3 text-slate-600 transition-transform ${open ? "rotate-180" : ""}`}
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    aria-hidden="true"
                >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
            </button>

            {open && (
                <div className="absolute right-0 top-full mt-1 w-40 bg-[#0d1117] border border-white/[0.06] rounded-lg shadow-2xl z-50 overflow-hidden" role="listbox" aria-label="Select language">
                    {LOCALES.map((loc) => (
                        <button
                            key={loc}
                            type="button"
                            role="option"
                            aria-selected={loc === locale}
                            onClick={() => {
                                setLocale(loc as Locale);
                                setOpen(false);
                            }}
                            className={`flex items-center gap-2.5 w-full px-3 py-2.5 text-sm transition-colors ${
                                loc === locale
                                    ? "bg-[#00f0ff]/10 text-[#00f0ff]"
                                    : "text-slate-400 hover:bg-white/[0.04] hover:text-white"
                            }`}
                        >
                            <span className="text-base">{LOCALE_FLAGS[loc as Locale]}</span>
                            <span>{LOCALE_NAMES[loc as Locale]}</span>
                            {loc === locale && (
                                <svg className="w-3.5 h-3.5 ml-auto text-[#00f0ff]" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                                </svg>
                            )}
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
}

/* ------------------------------------------------------------------ */
/*  Mobile Language Picker                                              */
/* ------------------------------------------------------------------ */

function MobileLangPicker({ onClose }: { onClose: () => void }) {
    const { locale, setLocale } = useI18n();
    return (
        <div className="px-4 py-2">
            <p className="text-[10px] text-slate-600 mb-2 uppercase tracking-widest font-display font-bold">Language</p>
            <div className="grid grid-cols-3 gap-2">
                {LOCALES.map((loc) => (
                    <button
                        key={loc}
                        type="button"
                        onClick={() => { setLocale(loc as Locale); onClose(); }}
                        className={`flex flex-col items-center gap-1 py-2 px-1 rounded-lg border text-xs transition-colors ${
                            loc === locale
                                ? "bg-[#00f0ff]/10 border-[#00f0ff]/30 text-[#00f0ff]"
                                : "bg-white/[0.02] border-white/[0.06] text-slate-400 hover:bg-white/[0.04]"
                        }`}
                    >
                        <span className="text-lg">{LOCALE_FLAGS[loc as Locale]}</span>
                        <span className="uppercase font-bold">{loc}</span>
                    </button>
                ))}
            </div>
        </div>
    );
}

/* ------------------------------------------------------------------ */
/*  Navbar                                                              */
/* ------------------------------------------------------------------ */

export const Navbar = () => {
    const router = useRouter();
    const { t } = useI18n();
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const [user, setUser] = useState<{ displayName: string | null; email: string | null; isAdmin: boolean } | null>(null);
    const [signingOut, setSigningOut] = useState(false);

    useEffect(() => {
        const token = getAccessToken();
        if (token) {
            try {
                const payload = JSON.parse(atob(token.split(".")[1]));
                const roleClaim = payload["http://schemas.microsoft.com/ws/2008/06/identity/claims/role"];
                const roles: string[] = Array.isArray(roleClaim) ? roleClaim : roleClaim ? [roleClaim] : [];
                setTimeout(() => {
                    setUser({
                        displayName: payload.display_name || null,
                        email: payload.email || null,
                        isAdmin: roles.includes("admin"),
                    });
                }, 0);
            } catch {
                setTimeout(() => setUser(null), 0);
            }
        }
    }, []);

    useEffect(() => {
        const update = (token: string | null) => {
            if (!token) {
                setUser(null);
                return;
            }
            try {
                const payload = JSON.parse(atob(token.split(".")[1]));
                const roleClaim = payload["http://schemas.microsoft.com/ws/2008/06/identity/claims/role"];
                const roles: string[] = Array.isArray(roleClaim) ? roleClaim : roleClaim ? [roleClaim] : [];
                setUser({
                    displayName: payload.display_name || null,
                    email: payload.email || null,
                    isAdmin: roles.includes("admin"),
                });
            } catch {
                setUser(null);
            }
        };
        const onStorage = (e: StorageEvent) => {
            if (e.key === "fp_access_token") update(e.newValue);
        };
        const onAuthChange = (e: Event) => {
            update((e as CustomEvent).detail?.token ?? null);
        };
        window.addEventListener("storage", onStorage);
        window.addEventListener("auth-change", onAuthChange);
        return () => {
            window.removeEventListener("storage", onStorage);
            window.removeEventListener("auth-change", onAuthChange);
        };
    }, []);

    const handleSignOut = useCallback(async () => {
        setSigningOut(true);
        try {
            await authSignOut();
        } catch {
            setAccessToken(null);
        }
        setUser(null);
        setSigningOut(false);
        router.push("/auth");
    }, [router]);

    const displayLabel = user?.displayName || user?.email || "Account";

    const linkBase = "px-3 py-2 text-sm font-bold rounded-lg transition-all font-display";
    const linkDefault = `${linkBase} text-slate-400 hover:text-white hover:bg-white/[0.04]`;

    return (
        <nav aria-label="Main navigation" className="w-full relative z-50 border-b border-white/[0.06] bg-[#0a0a0f]/90 backdrop-blur-xl">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="flex items-center justify-between h-16 sm:h-20">
                    <Link href="/" className="flex items-center gap-2 sm:gap-3 group">
                        <div className="relative">
                            <div className="absolute inset-0 bg-[#00f0ff] blur-lg opacity-20 group-hover:opacity-40 transition-opacity duration-300"></div>
                            <Image
                                src="/brand/logo-mark.svg"
                                alt="U2Algo"
                                width={40}
                                height={40}
                                className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg border border-white/[0.06] bg-[#0d1117] relative"
                                draggable={false}
                            />
                        </div>
                        <div className="flex flex-col">
                            <span className="text-base sm:text-lg font-bold tracking-tight text-white font-display leading-none">
                                U2ALGO
                            </span>
                            <span className="text-[9px] sm:text-[10px] font-bold text-slate-600 tracking-widest uppercase font-display">
                                BACKTEST &amp; SIGNAL PLATFORM
                            </span>
                        </div>
                    </Link>

                    <div className="hidden sm:flex items-center gap-1">
                        <Link href="/indicators" className={linkDefault}>
                            {t("nav_indicators")}
                        </Link>
                        <Link href="/backtest" className={linkDefault}>
                            {t("nav_backtest")}
                        </Link>
                        <Link href="/education" className={linkDefault}>
                            {t("nav_education")}
                        </Link>
                        {user?.isAdmin && (
                            <Link
                                href="/swarm"
                                className={`${linkBase} text-[#00f0ff] hover:text-white hover:bg-[#00f0ff]/10`}
                            >
                                {t("nav_ai_swarm")}
                            </Link>
                        )}
                        <Link
                            href="/marketplace"
                            className={`${linkBase} text-purple-400 hover:text-white hover:bg-purple-500/10`}
                        >
                            {t("nav_store")}
                        </Link>
                        <Link
                            href="/analysis"
                            className={`${linkBase} text-[#ffaa00] hover:text-white hover:bg-[#ffaa00]/10`}
                        >
                            {t("nav_analysis")}
                        </Link>
                        <Link href="/signals" className={linkDefault}>
                            {t("nav_signals")}
                        </Link>
                        {user?.isAdmin && (
                            <Link
                                href="/bot"
                                className={`${linkBase} text-[#00ff88] hover:text-white hover:bg-[#00ff88]/10`}
                            >
                                Trading Bot
                            </Link>
                        )}
                        <Link href="/pricing" className={linkDefault}>
                            {t("nav_pricing")}
                        </Link>

                        <div className="h-8 w-[1px] bg-white/[0.06] mx-1"></div>

                        <ThemeToggle />
                        <LanguageSwitcher />

                        <div className="h-8 w-[1px] bg-white/[0.06] mx-1"></div>

                        {user ? (
                            <div className="flex items-center gap-2">
                                <Link
                                    href="/settings"
                                    className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white/[0.02] border border-white/[0.06] hover:border-[#00f0ff]/30 hover:bg-[#00f0ff]/[0.03] transition-all"
                                    title="Settings"
                                >
                                    <div className="w-6 h-6 rounded-full bg-gradient-to-br from-[#00f0ff] to-blue-500 flex items-center justify-center text-[10px] font-bold text-black">
                                        {(displayLabel[0] || "?").toUpperCase()}
                                    </div>
                                    <span className="text-sm font-medium text-slate-400 max-w-[120px] truncate">
                                        {displayLabel}
                                    </span>
                                </Link>
                                <button
                                    type="button"
                                    onClick={handleSignOut}
                                    disabled={signingOut}
                                    className="px-3 py-1.5 text-sm font-medium text-slate-600 hover:text-white hover:bg-white/[0.04] rounded-lg transition-colors disabled:opacity-50"
                                >
                                    {signingOut ? "..." : t("nav_sign_out")}
                                </button>
                            </div>
                        ) : (
                            <Link
                                href="/auth"
                                className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-400 hover:text-[#00f0ff] transition-colors group"
                            >
                                <svg className="w-5 h-5 text-slate-600 group-hover:text-[#00f0ff] transition-colors" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                                </svg>
                                <span>{t("nav_sign_in")}</span>
                            </Link>
                        )}
                    </div>

                    <button
                        type="button"
                        onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                        className="sm:hidden p-2 text-slate-400 hover:text-white transition-colors"
                        aria-expanded={mobileMenuOpen}
                        aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
                    >
                        {mobileMenuOpen ? (
                            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                            </svg>
                        ) : (
                            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                            </svg>
                        )}
                    </button>
                </div>

                {mobileMenuOpen && (
                    <div className="sm:hidden border-t border-white/[0.06] py-3 space-y-1 bg-[#0d1117] rounded-b-lg">
                        <Link href="/indicators" onClick={() => setMobileMenuOpen(false)} className="block px-4 py-3 text-sm font-bold text-slate-400 hover:text-white hover:bg-white/[0.04] rounded-lg transition-all font-display">
                            {t("nav_indicators")}
                        </Link>
                        <Link href="/backtest" onClick={() => setMobileMenuOpen(false)} className="block px-4 py-3 text-sm font-bold text-slate-400 hover:text-white hover:bg-white/[0.04] rounded-lg transition-all font-display">
                            {t("nav_backtest")}
                        </Link>
                        <Link href="/education" onClick={() => setMobileMenuOpen(false)} className="block px-4 py-3 text-sm font-bold text-slate-400 hover:text-white hover:bg-white/[0.04] rounded-lg transition-all font-display">
                            {t("nav_education")}
                        </Link>
                        {user?.isAdmin && (
                            <Link href="/swarm" onClick={() => setMobileMenuOpen(false)} className="block px-4 py-3 text-sm font-bold text-[#00f0ff] hover:text-white hover:bg-[#00f0ff]/10 rounded-lg transition-all font-display">
                                {t("nav_ai_swarm")}
                            </Link>
                        )}
                        <Link href="/marketplace" onClick={() => setMobileMenuOpen(false)} className="block px-4 py-3 text-sm font-bold text-purple-400 hover:text-white hover:bg-purple-500/10 rounded-lg transition-all font-display">
                            {t("nav_store")}
                        </Link>
                        <Link href="/analysis" onClick={() => setMobileMenuOpen(false)} className="block px-4 py-3 text-sm font-bold text-[#ffaa00] hover:text-white hover:bg-[#ffaa00]/10 rounded-lg transition-all font-display">
                            {t("nav_analysis")}
                        </Link>
                        <Link href="/signals" onClick={() => setMobileMenuOpen(false)} className="block px-4 py-3 text-sm font-bold text-slate-400 hover:text-white hover:bg-white/[0.04] rounded-lg transition-all font-display">
                            {t("nav_signals")}
                        </Link>
                        {user?.isAdmin && (
                            <Link href="/bot" onClick={() => setMobileMenuOpen(false)} className="block px-4 py-3 text-sm font-bold text-[#00ff88] hover:text-white hover:bg-[#00ff88]/10 rounded-lg transition-all font-display">
                                Trading Bot
                            </Link>
                        )}
                        <Link href="/pricing" onClick={() => setMobileMenuOpen(false)} className="block px-4 py-3 text-sm font-bold text-slate-400 hover:text-white hover:bg-white/[0.04] rounded-lg transition-all font-display">
                            {t("nav_pricing")}
                        </Link>

                        <div className="flex items-center gap-2 px-4 py-2">
                            <ThemeToggle />
                            <span className="text-[10px] text-slate-600 font-display">Theme</span>
                        </div>
                        <MobileLangPicker onClose={() => setMobileMenuOpen(false)} />

                        {user ? (
                            <>
                                <Link
                                    href="/settings"
                                    onClick={() => setMobileMenuOpen(false)}
                                    className="flex items-center gap-2 px-4 py-2"
                                >
                                    <div className="w-6 h-6 rounded-full bg-gradient-to-br from-[#00f0ff] to-blue-500 flex items-center justify-center text-[10px] font-bold text-black">
                                        {(displayLabel[0] || "?").toUpperCase()}
                                    </div>
                                    <span className="text-sm font-medium text-slate-400 truncate">{displayLabel}</span>
                                </Link>
                                <button
                                    type="button"
                                    onClick={() => { setMobileMenuOpen(false); handleSignOut(); }}
                                    disabled={signingOut}
                                    className="block w-full text-left px-4 py-3 text-sm font-medium text-slate-600 hover:text-white hover:bg-white/[0.04] rounded-lg transition-colors disabled:opacity-50"
                                >
                                    {signingOut ? "Signing out..." : t("nav_sign_out")}
                                </button>
                            </>
                        ) : (
                            <Link
                                href="/auth"
                                onClick={() => setMobileMenuOpen(false)}
                                className="flex items-center gap-2 px-4 py-3 text-sm font-medium text-slate-400 hover:text-[#00f0ff] hover:bg-white/[0.04] rounded-lg transition-colors"
                            >
                                <svg className="w-5 h-5 text-slate-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                                </svg>
                                <span>{t("nav_sign_in")}</span>
                            </Link>
                        )}
                    </div>
                )}
            </div>
        </nav>
    );
};
