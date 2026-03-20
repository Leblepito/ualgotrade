"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, Bot, LineChart, Signal, Settings } from "lucide-react";
import { cn } from "@/lib/cn";

const items = [
  { href: "/indicators", icon: BarChart3, label: "Indicators" },
  { href: "/signals", icon: Signal, label: "Signals" },
  { href: "/bot", icon: Bot, label: "Bot" },
  { href: "/analysis", icon: LineChart, label: "Analysis" },
  { href: "/settings", icon: Settings, label: "Settings" },
];

export default function MobileNav() {
  const pathname = usePathname();
  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 border-t border-border bg-card md:hidden">
      <div className="flex justify-around py-2">
        {items.map(({ href, icon: Icon, label }) => (
          <Link key={href} href={href} className={cn(
            "flex flex-col items-center gap-0.5 px-3 py-1 text-xs transition-colors",
            pathname.startsWith(href) ? "text-primary" : "text-muted-foreground hover:text-foreground"
          )}>
            <Icon className="h-5 w-5" />
            {label}
          </Link>
        ))}
      </div>
    </nav>
  );
}
