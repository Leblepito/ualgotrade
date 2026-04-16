"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const labels: Record<string, string> = {
  dashboard: "Dashboard",
  bot: "Botlar",
  analysis: "Analiz",
  settings: "Ayarlar",
  backtest: "Backtest",
  indicators: "İndikatörler",
  marketplace: "Mağaza",
  pricing: "Fiyatlandırma",
  swarm: "Swarm",
  performance: "Performans",
  signals: "Sinyaller",
};

export default function Breadcrumbs() {
  const pathname = usePathname();
  const segments = pathname.split("/").filter(Boolean);
  if (segments.length === 0) return null;

  return (
    <nav className="flex items-center gap-1.5 text-sm text-muted-foreground mb-4">
      <Link href="/" className="hover:text-foreground transition-colors">Ana Sayfa</Link>
      {segments.map((seg, i) => (
        <span key={seg} className="flex items-center gap-1.5">
          <span>/</span>
          {i === segments.length - 1 ? (
            <span className="text-foreground font-medium">{labels[seg] ?? seg}</span>
          ) : (
            <a href={`/${segments.slice(0, i + 1).join("/")}`} className="hover:text-foreground transition-colors">
              {labels[seg] ?? seg}
            </a>
          )}
        </span>
      ))}
    </nav>
  );
}
