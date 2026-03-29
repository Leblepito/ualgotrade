"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { getAccessToken, setAccessToken, signOut as authSignOut, getMe } from "@/lib/auth";
import { useI18n } from "@/lib/i18n/context";
import { LOCALES, LOCALE_FLAGS, LOCALE_NAMES, type Locale } from "@/lib/i18n/locales";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Sheet, SheetContent, SheetTrigger, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/Button";
import { Menu, X, LogOut, Settings, User, Bell, ShieldCheck, Coins, Youtube, Twitter, Instagram } from "lucide-react";
import { useCoinBalance } from "@/hooks/useCoinBalance";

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
                className="flex items-center gap-1.5 px-2.5 py-1.5 text-sm font-medium rounded-lg transition-colors border"
                style={{ color: 'var(--u2-text-muted)', borderColor: 'var(--u2-border-default)' }}
                title="Change language"
                aria-expanded={open}
                aria-haspopup="listbox"
                aria-label="Change language"
            >
                <span className="text-base leading-none">{LOCALE_FLAGS[locale]}</span>
                <span className="uppercase text-[11px] font-bold tracking-wider">{locale}</span>
                <svg
                    className={`w-3 h-3 transition-transform ${open ? "rotate-180" : ""}`}
                    style={{ color: 'var(--u2-text-muted)' }}
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    aria-hidden="true"
                >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
            </button>

            {open && (
                <div className="absolute right-0 top-full mt-1 w-40 rounded-lg shadow-2xl z-50 overflow-hidden border" style={{ background: 'var(--u2-surface-base)', borderColor: 'var(--u2-border-default)' }} role="listbox" aria-label="Select language">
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
                                    : "nav-link-default"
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
            <p className="text-[10px] mb-2 uppercase tracking-widest font-display font-bold" style={{ color: 'var(--u2-text-muted)' }}>Language</p>
            <div className="grid grid-cols-3 gap-2">
                {LOCALES.map((loc) => (
                    <button
                        key={loc}
                        type="button"
                        onClick={() => { setLocale(loc as Locale); onClose(); }}
                        className={`flex flex-col items-center gap-1 py-2 px-1 rounded-lg border text-xs transition-colors ${
                            loc === locale
                                ? "bg-[#00f0ff]/10 border-[#00f0ff]/30 text-[#00f0ff]"
                                : ""
                        }`}
                        style={loc !== locale ? {
                            background: 'var(--u2-surface-overlay)',
                            borderColor: 'var(--u2-border-default)',
                            color: 'var(--u2-text-muted)',
                        } : undefined}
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
    const pathname = usePathname();
    const { t } = useI18n();
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const [user, setUser] = useState<{ displayName: string | null; email: string | null; isAdmin: boolean } | null>(null);
    const [signingOut, setSigningOut] = useState(false);
    const { data: coinData } = useCoinBalance();

    const fetchUser = useCallback(async () => {
        if (!getAccessToken()) {
            setUser(null);
            return;
        }
        try {
            const me = await getMe();
            setUser({
                displayName: me.displayName || null,
                email: me.email || null,
                isAdmin: me.roles?.includes("admin") ?? false,
            });
        } catch {
            setUser(null);
        }
    }, []);

    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        fetchUser();
    }, [fetchUser]);

    useEffect(() => {
        const onAuthChange = () => {
            fetchUser();
        };
        window.addEventListener("auth-change", onAuthChange);
        return () => {
            window.removeEventListener("auth-change", onAuthChange);
        };
    }, [fetchUser]);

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
    const _linkDefault = `${linkBase} nav-link-default`;

    // Helper: is a given href the active route?
    const isActive = (href: string) =>
        href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(href + "/");

    return (
        <nav aria-label="Main navigation" className="w-full relative z-50 border-b backdrop-blur-xl" style={{ borderColor: 'var(--u2-border-default)', background: 'var(--u2-nav-bg)' }}>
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
                                priority
                                className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg border relative"
                                style={{ borderColor: 'var(--u2-border-default)', background: 'var(--u2-surface-raised)' }}
                                draggable={false}
                            />
                        </div>
                        <div className="flex flex-col">
                            <span className="text-base sm:text-lg font-bold tracking-tight font-display leading-none" style={{ color: 'var(--u2-text-primary)' }}>
                                U2ALGO
                            </span>
                            <span className="text-[9px] sm:text-[10px] font-bold tracking-widest uppercase font-display" style={{ color: 'var(--u2-text-muted)' }}>
                                BACKTEST &amp; SIGNAL PLATFORM
                            </span>
                        </div>
                    </Link>

                    <div className="hidden sm:flex items-center gap-0.5">
                        {/* Standard nav links with active indicator */}
                        {[
                            { href: "/indicators", label: t("nav_indicators") },
                            { href: "/backtest", label: t("nav_backtest") },
                            { href: "/strategies", label: t("nav_strategies") },
                            { href: "/education", label: t("nav_education") },
                            { href: "/signals", label: t("nav_signals") },
                            { href: "/pricing", label: t("nav_pricing") },
                        ].map(({ href, label }) => (
                            <Link
                                key={href}
                                href={href}
                                className={`relative px-3 py-2 text-sm font-bold rounded-lg transition-all font-display ${
                                    isActive(href)
                                        ? "text-[var(--u2-text-primary)] bg-[var(--u2-surface-overlay)]"
                                        : "nav-link-default"
                                }`}
                            >
                                {label}
                                {isActive(href) && (
                                    <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-4 h-0.5 rounded-full bg-[#00f0ff]" />
                                )}
                            </Link>
                        ))}

                        {/* Colored accent links */}
                        <Link
                            href="/marketplace"
                            className={`relative px-3 py-2 text-sm font-bold rounded-lg transition-all font-display ${isActive("/marketplace") ? "text-purple-300 bg-purple-500/10" : "text-purple-400 hover:text-white hover:bg-purple-500/10"}`}
                        >
                            {t("nav_store")}
                            {isActive("/marketplace") && (
                                <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-4 h-0.5 rounded-full bg-purple-400" />
                            )}
                        </Link>
                        <Link
                            href="/analysis"
                            className={`relative px-3 py-2 text-sm font-bold rounded-lg transition-all font-display ${isActive("/analysis") ? "text-[#ffaa00] bg-[#ffaa00]/10" : "text-[#ffaa00] hover:text-white hover:bg-[#ffaa00]/10"}`}
                        >
                            {t("nav_analysis")}
                        </Link>

                        {/* Admin-only links */}
                        {user?.isAdmin && (
                            <Link
                                href="/swarm"
                                className={`relative px-3 py-2 text-sm font-bold rounded-lg transition-all font-display ${isActive("/swarm") ? "text-[#00f0ff] bg-[#00f0ff]/10" : "text-[#00f0ff] hover:text-white hover:bg-[#00f0ff]/10"}`}
                            >
                                {t("nav_ai_swarm")}
                            </Link>
                        )}
                        {user?.isAdmin && (
                            <Link
                                href="/bot"
                                className={`relative px-3 py-2 text-sm font-bold rounded-lg transition-all font-display ${isActive("/bot") ? "text-[#00ff88] bg-[#00ff88]/10" : "text-[#00ff88] hover:text-white hover:bg-[#00ff88]/10"}`}
                            >
                                Bot
                            </Link>
                        )}
                        {user?.isAdmin && (
                            <Link
                                href="/admin"
                                className={`relative px-3 py-2 text-sm font-bold rounded-lg transition-all font-display ${isActive("/admin") ? "text-[#ff3366] bg-[#ff3366]/10" : "text-[#ff3366] hover:text-white hover:bg-[#ff3366]/10"}`}
                            >
                                Admin
                            </Link>
                        )}

                        <div className="h-8 w-px mx-1" style={{ background: 'var(--u2-border-default)' }} />

                        <ThemeToggle />
                        <LanguageSwitcher />

                        {/* Social icons — compact */}
                        <div className="flex items-center gap-1">
                            {[
                                { href: "https://www.youtube.com/@Leblepito", icon: Youtube, label: "YouTube", hoverColor: "hover:text-red-400" },
                                { href: "https://x.com/u2algo", icon: Twitter, label: "X", hoverColor: "hover:text-[#00f0ff]" },
                                { href: "https://instagram.com/u2algo", icon: Instagram, label: "Instagram", hoverColor: "hover:text-pink-400" },
                            ].map(({ href, icon: Icon, label, hoverColor }) => (
                                <a
                                    key={href}
                                    href={href}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    aria-label={label}
                                    className={`flex items-center justify-center w-7 h-7 rounded-md text-slate-500 transition-colors ${hoverColor}`}
                                >
                                    <Icon className="w-3.5 h-3.5" />
                                </a>
                            ))}
                        </div>

                        <div className="h-8 w-px mx-1" style={{ background: 'var(--u2-border-default)' }} />

                        {user ? (
                            <>
                                {/* u2coin badge */}
                                {coinData && (
                                    <Link
                                        href="/education/wallet"
                                        className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border transition-colors hover:bg-[#ffaa00]/10 hover:border-[#ffaa00]/30"
                                        style={{ borderColor: 'var(--u2-border-default)' }}
                                        title="u2coin Wallet"
                                    >
                                        <Coins className="w-4 h-4 text-[#ffaa00]" />
                                        <span className="text-sm font-bold text-[#ffaa00]">
                                            {coinData.balance.toLocaleString()}
                                        </span>
                                    </Link>
                                )}

                                {/* Notification bell */}
                                <button
                                    type="button"
                                    className="relative flex items-center justify-center w-9 h-9 rounded-lg border transition-colors hover:bg-[var(--u2-surface-overlay)]"
                                    style={{ borderColor: 'var(--u2-border-default)', color: 'var(--u2-text-muted)' }}
                                    title="Notifications"
                                >
                                    <Bell className="w-4 h-4" />
                                </button>

                                {/* Avatar dropdown */}
                                <DropdownMenu>
                                    <DropdownMenuTrigger className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg border transition-all outline-none hover:bg-[var(--u2-surface-overlay)]" style={{ background: 'var(--u2-surface-raised)', borderColor: 'var(--u2-border-default)' }}>
                                        <Avatar size="sm" className="bg-gradient-to-br from-[#00f0ff] to-blue-500">
                                            <AvatarFallback className="bg-gradient-to-br from-[#00f0ff] to-blue-500 text-[10px] font-bold text-black">
                                                {(displayLabel[0] || "?").toUpperCase()}
                                            </AvatarFallback>
                                        </Avatar>
                                        <span className="text-sm font-medium max-w-[100px] truncate" style={{ color: 'var(--u2-text-secondary)' }}>
                                            {displayLabel}
                                        </span>
                                        <svg className="w-3 h-3 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} style={{ color: 'var(--u2-text-muted)' }}>
                                            <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                                        </svg>
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent align="end" sideOffset={8}>
                                        <div className="px-3 py-2 border-b" style={{ borderColor: 'var(--u2-border-subtle)' }}>
                                            <p className="text-xs font-semibold" style={{ color: 'var(--u2-text-primary)' }}>{displayLabel}</p>
                                            {user.email && <p className="text-[10px] mt-0.5" style={{ color: 'var(--u2-text-muted)' }}>{user.email}</p>}
                                        </div>
                                        <DropdownMenuItem onClick={() => router.push("/settings")}>
                                            <Settings className="mr-2 h-4 w-4" />
                                            Settings
                                        </DropdownMenuItem>
                                        {user.isAdmin && (
                                            <DropdownMenuItem onClick={() => router.push("/admin")}>
                                                <ShieldCheck className="mr-2 h-4 w-4" />
                                                Admin Panel
                                            </DropdownMenuItem>
                                        )}
                                        <DropdownMenuSeparator />
                                        <DropdownMenuItem
                                            variant="destructive"
                                            disabled={signingOut}
                                            onClick={handleSignOut}
                                        >
                                            <LogOut className="mr-2 h-4 w-4" />
                                            {signingOut ? "Signing out…" : t("nav_sign_out")}
                                        </DropdownMenuItem>
                                    </DropdownMenuContent>
                                </DropdownMenu>
                            </>
                        ) : (
                            <Link
                                href="/auth"
                                className="flex items-center gap-2 px-4 py-2 text-sm font-semibold hover:text-[#00f0ff] transition-colors group rounded-lg border hover:border-[#00f0ff]/30 hover:bg-[#00f0ff]/5"
                                style={{ color: 'var(--u2-text-muted)', borderColor: 'var(--u2-border-default)' }}
                            >
                                <User className="w-4 h-4 group-hover:text-[#00f0ff] transition-colors" />
                                <span>{t("nav_sign_in")}</span>
                            </Link>
                        )}
                    </div>

                    {/* Mobile hamburger — Sheet trigger */}
                    <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
                        <SheetTrigger
                            aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
                            className="sm:hidden p-2 transition-colors"
                            style={{ color: 'var(--u2-text-muted)' }}
                            render={<Button variant="ghost" size="icon" />}
                        >
                            {mobileMenuOpen ? (
                                <X className="w-6 h-6" />
                            ) : (
                                <Menu className="w-6 h-6" />
                            )}
                        </SheetTrigger>
                        <SheetContent side="right" className="w-[300px] p-0 overflow-y-auto" style={{ background: 'var(--u2-surface-base)', borderColor: 'var(--u2-border-default)' }}>
                            <SheetHeader className="p-4 border-b" style={{ borderColor: 'var(--u2-border-default)' }}>
                                <SheetTitle className="text-sm font-bold font-display" style={{ color: 'var(--u2-text-primary)' }}>Menu</SheetTitle>
                            </SheetHeader>
                            <div className="py-3 space-y-1">
                                <Link href="/indicators" onClick={() => setMobileMenuOpen(false)} className="block px-4 py-3 text-sm font-bold rounded-lg transition-all font-display nav-link-default">
                                    {t("nav_indicators")}
                                </Link>
                                <Link href="/backtest" onClick={() => setMobileMenuOpen(false)} className="block px-4 py-3 text-sm font-bold rounded-lg transition-all font-display nav-link-default">
                                    {t("nav_backtest")}
                                </Link>
                                <Link href="/strategies" onClick={() => setMobileMenuOpen(false)} className="block px-4 py-3 text-sm font-bold rounded-lg transition-all font-display nav-link-default">
                                    {t("nav_strategies")}
                                </Link>
                                <Link href="/education" onClick={() => setMobileMenuOpen(false)} className="block px-4 py-3 text-sm font-bold rounded-lg transition-all font-display nav-link-default">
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
                                <Link href="/signals" onClick={() => setMobileMenuOpen(false)} className="block px-4 py-3 text-sm font-bold rounded-lg transition-all font-display nav-link-default">
                                    {t("nav_signals")}
                                </Link>
                                {user?.isAdmin && (
                                    <Link href="/bot" onClick={() => setMobileMenuOpen(false)} className="block px-4 py-3 text-sm font-bold text-[#00ff88] hover:text-white hover:bg-[#00ff88]/10 rounded-lg transition-all font-display">
                                        Trading Bot
                                    </Link>
                                )}
                                {user?.isAdmin && (
                                    <Link href="/admin/marketing" onClick={() => setMobileMenuOpen(false)} className="block px-4 py-3 text-sm font-bold text-pink-400 hover:text-white hover:bg-pink-500/10 rounded-lg transition-all font-display">
                                        Marketing
                                    </Link>
                                )}
                                <Link href="/pricing" onClick={() => setMobileMenuOpen(false)} className="block px-4 py-3 text-sm font-bold rounded-lg transition-all font-display nav-link-default">
                                    {t("nav_pricing")}
                                </Link>

                                <div className="flex items-center gap-2 px-4 py-2">
                                    <ThemeToggle />
                                    <span className="text-[10px] font-display" style={{ color: 'var(--u2-text-muted)' }}>Theme</span>
                                </div>
                                <MobileLangPicker onClose={() => setMobileMenuOpen(false)} />

                                {user ? (
                                    <>
                                        {coinData && (
                                            <Link
                                                href="/education/wallet"
                                                onClick={() => setMobileMenuOpen(false)}
                                                className="flex items-center gap-2 px-4 py-2.5 mx-2 rounded-lg border border-[#ffaa00]/20 bg-[#ffaa00]/5"
                                            >
                                                <Coins className="w-4 h-4 text-[#ffaa00]" />
                                                <span className="text-sm font-bold text-[#ffaa00]">{coinData.balance.toLocaleString()} u2coin</span>
                                            </Link>
                                        )}
                                        <Link
                                            href="/settings"
                                            onClick={() => setMobileMenuOpen(false)}
                                            className="flex items-center gap-2 px-4 py-2"
                                        >
                                            <Avatar size="sm" className="bg-gradient-to-br from-[#00f0ff] to-blue-500">
                                                <AvatarFallback className="bg-gradient-to-br from-[#00f0ff] to-blue-500 text-[10px] font-bold text-black">
                                                    {(displayLabel[0] || "?").toUpperCase()}
                                                </AvatarFallback>
                                            </Avatar>
                                            <span className="text-sm font-medium truncate" style={{ color: 'var(--u2-text-muted)' }}>{displayLabel}</span>
                                        </Link>
                                        <button
                                            type="button"
                                            onClick={() => { setMobileMenuOpen(false); handleSignOut(); }}
                                            disabled={signingOut}
                                            className="block w-full text-left px-4 py-3 text-sm font-medium rounded-lg transition-colors disabled:opacity-50 nav-link-default"
                                        >
                                            {signingOut ? "Signing out..." : t("nav_sign_out")}
                                        </button>
                                    </>
                                ) : (
                                    <Link
                                        href="/auth"
                                        onClick={() => setMobileMenuOpen(false)}
                                        className="flex items-center gap-2 px-4 py-3 text-sm font-medium hover:text-[#00f0ff] rounded-lg transition-colors"
                                        style={{ color: 'var(--u2-text-muted)' }}
                                    >
                                        <User className="w-5 h-5" style={{ color: 'var(--u2-text-muted)' }} />
                                        <span>{t("nav_sign_in")}</span>
                                    </Link>
                                )}
                            </div>
                        </SheetContent>
                    </Sheet>
                </div>
            </div>
        </nav>
    );
};
