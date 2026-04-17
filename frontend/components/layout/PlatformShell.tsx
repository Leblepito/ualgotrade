"use client";

import { useState } from "react";
import { Menu, Bell, Search, ChevronDown } from "lucide-react";
import { PlatformSidebar } from "./PlatformSidebar";
import { useUser } from "@/hooks/useUser";

interface PlatformShellProps {
  children: React.ReactNode;
}

export function PlatformShell({ children }: PlatformShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchValue, setSearchValue] = useState("");
  const { user } = useUser();
  const displayName = user?.displayName || user?.email?.split("@")[0] || "Trader";
  const initial = displayName.charAt(0).toUpperCase();

  return (
    <div
      className="flex min-h-screen trading-grid-bg"
      style={{ background: "var(--u2-trade-surface, #0a0a0f)" }}
    >
      {/* Sidebar */}
      <PlatformSidebar
        mobileOpen={mobileOpen}
        onMobileClose={() => setMobileOpen(false)}
      />

      {/* Main area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top bar */}
        <header className="sticky top-0 z-30 flex items-center gap-3 h-16 px-4 lg:px-6 border-b border-white/[0.06] bg-[#0a0a0f]/80 backdrop-blur-xl">
          {/* Mobile hamburger */}
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="md:hidden p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.06] transition-colors"
            aria-label="Open menu"
          >
            <Menu className="w-5 h-5" />
          </button>

          {/* Search */}
          <div className="flex-1 max-w-md relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500 pointer-events-none" />
            <input
              type="text"
              placeholder="Search markets, bots, signals..."
              value={searchValue}
              onChange={(e) => setSearchValue(e.target.value)}
              className="w-full pl-9 pr-4 py-2 rounded-xl bg-white/[0.03] border border-white/[0.06] text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-[#00f0ff]/30 focus:bg-white/[0.04] transition-all"
            />
          </div>

          <div className="flex items-center gap-2 ml-auto">
            {/* Notification bell */}
            <button
              type="button"
              className="relative p-2 rounded-lg border border-white/[0.06] text-slate-400 hover:text-white hover:bg-white/[0.06] transition-colors"
              title="Notifications"
            >
              <Bell className="w-4 h-4" />
              <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-[#ff3366] text-[9px] font-bold text-white flex items-center justify-center">
                3
              </span>
            </button>

            {/* User avatar dropdown */}
            <button
              type="button"
              className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-xl border border-white/[0.06] bg-white/[0.02] hover:bg-white/[0.04] transition-colors"
            >
              <div className="w-7 h-7 rounded-full bg-gradient-to-br from-[#00f0ff] to-[#0080ff] flex items-center justify-center text-[10px] font-bold text-black">
                {initial}
              </div>
              <span className="text-sm font-medium text-slate-300">{displayName}</span>
              <ChevronDown className="w-3 h-3 text-slate-500" />
            </button>
          </div>
        </header>

        {/* Content */}
        <main className="flex-1 p-4 lg:p-6">{children}</main>
      </div>
    </div>
  );
}
