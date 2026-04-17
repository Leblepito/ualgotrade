"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Zap,
  Bot,
  Radio,
  BarChart3,
  TrendingUp,
  Activity,
  BrainCircuit,
  Store,
  Settings,
  ChevronLeft,
  ChevronRight,
  X,
  Globe,
} from "lucide-react";

const NAV_ITEMS = [
  { href: "/dashboard", icon: LayoutDashboard, label: "Dashboard" },
  { href: "/trading", icon: Zap, label: "Trading Hub" },
  { href: "/bot", icon: Bot, label: "Bot" },
  { href: "/signals", icon: Radio, label: "Signals" },
  { href: "/markets", icon: Globe, label: "Markets" },
  { href: "/backtest", icon: BarChart3, label: "Backtest" },
  { href: "/performance", icon: TrendingUp, label: "Performance" },
  { href: "/indicators", icon: Activity, label: "Indicators" },
  { href: "/strategies", icon: BrainCircuit, label: "Strategies" },
  { href: "/marketplace", icon: Store, label: "Marketplace" },
  { href: "/settings", icon: Settings, label: "Settings" },
] as const;

export function PlatformSidebar({
  mobileOpen,
  onMobileClose,
}: {
  mobileOpen: boolean;
  onMobileClose: () => void;
}) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);

  /* Close mobile overlay on route change */
  useEffect(() => {
    onMobileClose();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  const isActive = (href: string) =>
    href === "/dashboard"
      ? pathname === "/dashboard" || pathname === "/"
      : pathname === href || pathname.startsWith(href + "/");

  /* ---- Shared sidebar inner ---- */
  function SidebarInner({ isMobile }: { isMobile: boolean }) {
    const wide = isMobile || !collapsed;

    return (
      <div className="flex flex-col h-full">
        {/* Logo */}
        <div className="flex items-center justify-between px-4 h-16 border-b border-white/[0.06]">
          {wide ? (
            <Link href="/" className="flex items-center gap-2 group">
              <span className="text-lg font-bold tracking-tight text-white font-display">
                U2<span className="text-[#00f0ff]">ALGO</span>
              </span>
            </Link>
          ) : (
            <Link href="/" className="mx-auto">
              <span className="text-lg font-bold text-[#00f0ff] font-display">U2</span>
            </Link>
          )}

          {isMobile && (
            <button
              type="button"
              onClick={onMobileClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.06] transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Nav links */}
        <nav className="flex-1 py-3 px-2 space-y-0.5 overflow-y-auto">
          {NAV_ITEMS.map(({ href, icon: Icon, label }) => {
            const active = isActive(href);
            return (
              <Link
                key={href}
                href={href}
                title={collapsed && !isMobile ? label : undefined}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-all duration-150 ${
                  active
                    ? "bg-[#00f0ff]/10 text-[#00f0ff] border border-[#00f0ff]/20"
                    : "text-slate-400 hover:text-white hover:bg-white/[0.04] border border-transparent"
                }`}
              >
                <Icon className="w-[18px] h-[18px] shrink-0" />
                {wide && <span>{label}</span>}
              </Link>
            );
          })}
        </nav>

        {/* Collapse toggle (desktop only) */}
        {!isMobile && (
          <div className="px-2 py-2 border-t border-white/[0.06]">
            <button
              type="button"
              onClick={() => setCollapsed((c) => !c)}
              className="flex items-center justify-center w-full py-2 rounded-xl text-slate-500 hover:text-white hover:bg-white/[0.04] transition-colors"
              title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            >
              {collapsed ? (
                <ChevronRight className="w-4 h-4" />
              ) : (
                <ChevronLeft className="w-4 h-4" />
              )}
            </button>
          </div>
        )}

        {/* User section */}
        <div className="px-3 py-3 border-t border-white/[0.06]">
          <div className={`flex items-center ${wide ? "gap-3" : "justify-center"}`}>
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#00f0ff] to-[#0080ff] flex items-center justify-center text-xs font-bold text-black shrink-0">
              T
            </div>
            {wide && (
              <div className="min-w-0">
                <div className="text-sm font-semibold text-white truncate">Trader</div>
                <span className="inline-block text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-[#00f0ff]/10 text-[#00f0ff] border border-[#00f0ff]/20">
                  Pro
                </span>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      {/* Desktop sidebar */}
      <aside
        className={`hidden md:flex flex-col shrink-0 h-screen sticky top-0 border-r border-white/[0.06] bg-[#07070d] transition-all duration-200 ${
          collapsed ? "w-16" : "w-[200px]"
        }`}
      >
        <SidebarInner isMobile={false} />
      </aside>

      {/* Mobile overlay */}
      {mobileOpen && (
        <>
          <div
            className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm md:hidden"
            onClick={onMobileClose}
          />
          <aside className="fixed inset-y-0 left-0 z-50 w-[260px] bg-[#07070d] border-r border-white/[0.06] md:hidden">
            <SidebarInner isMobile />
          </aside>
        </>
      )}
    </>
  );
}
