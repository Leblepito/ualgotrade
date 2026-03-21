"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const NAV_ITEMS = [
    { href: "/education", label: "Hub", icon: "🎓", exact: true },
    { href: "/education/school", label: "School", icon: "📊", exact: false },
    { href: "/education/kids", label: "Kids", icon: "🦉", exact: false },
    { href: "/education/games", label: "Games", icon: "🎮", exact: false },
    { href: "/education/academy", label: "Academy", icon: "📐", exact: false },
    { href: "/education/arena", label: "Arena", icon: "🏟", exact: false },
    { href: "/education/wallet", label: "Wallet", icon: "🪙", exact: false },
];

export default function EducationNav() {
    const pathname = usePathname();

    return (
        <nav className="bg-slate-900/60 border-b border-white/[0.05] backdrop-blur-sm sticky top-0 z-40">
            <div className="max-w-6xl mx-auto px-4 sm:px-6">
                <div className="flex items-center gap-1 h-11 overflow-x-auto scrollbar-none">
                    {NAV_ITEMS.map((item) => {
                        const isActive = item.exact
                            ? pathname === item.href
                            : pathname.startsWith(item.href);
                        return (
                            <Link
                                key={item.href}
                                href={item.href}
                                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
                                    isActive
                                        ? "bg-cyan-500/15 text-cyan-300 border border-cyan-500/25"
                                        : "text-slate-400 hover:text-white hover:bg-white/[0.04]"
                                }`}
                            >
                                <span>{item.icon}</span>
                                <span>{item.label}</span>
                                {isActive && (
                                    <span className="w-1 h-1 rounded-full bg-cyan-400" />
                                )}
                            </Link>
                        );
                    })}
                </div>
            </div>
        </nav>
    );
}
