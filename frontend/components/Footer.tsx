import Image from "next/image";
import Link from "next/link";
import { Twitter, Instagram, Facebook, Youtube } from "lucide-react";

const SOCIAL_LINKS = {
  twitter: process.env.NEXT_PUBLIC_SOCIAL_TWITTER || "https://x.com/u2algo",
  instagram: process.env.NEXT_PUBLIC_SOCIAL_INSTAGRAM || "https://instagram.com/u2algo",
  facebook: process.env.NEXT_PUBLIC_SOCIAL_FACEBOOK || "https://facebook.com/u2algo",
  youtube: process.env.NEXT_PUBLIC_SOCIAL_YOUTUBE || "https://www.youtube.com/@Leblepito",
};

const NAV_LINKS = {
  Platform: [
    { label: "Indicators", href: "/indicators" },
    { label: "Backtest", href: "/backtest" },
    { label: "Signals", href: "/signals" },
    { label: "Trading Bot", href: "/bot" },
  ],
  Resources: [
    { label: "Marketplace", href: "/marketplace" },
    { label: "Pricing", href: "/pricing" },
    { label: "How It Works", href: "/how-it-works" },
  ],
  Company: [
    { label: "Privacy Policy", href: "/privacy-policy" },
    { label: "Terms of Service", href: "/terms-of-service" },
  ],
};

const SOCIAL_ITEMS = [
  {
    href: SOCIAL_LINKS.twitter,
    label: "Follow u2Algo on X",
    icon: <Twitter className="w-4 h-4" />,
    hoverClass: "hover:border-[#00f0ff]/50 hover:bg-[#00f0ff]/10 hover:text-[#00f0ff]",
  },
  {
    href: SOCIAL_LINKS.instagram,
    label: "Follow u2Algo on Instagram",
    icon: <Instagram className="w-4 h-4" />,
    hoverClass: "hover:border-pink-500/50 hover:bg-pink-500/10 hover:text-pink-400",
  },
  {
    href: SOCIAL_LINKS.facebook,
    label: "Follow u2Algo on Facebook",
    icon: <Facebook className="w-4 h-4" />,
    hoverClass: "hover:border-blue-500/50 hover:bg-blue-500/10 hover:text-blue-400",
  },
  {
    href: SOCIAL_LINKS.youtube,
    label: "Subscribe on YouTube",
    icon: <Youtube className="w-4 h-4" />,
    hoverClass: "hover:border-red-500/50 hover:bg-red-500/10 hover:text-red-400",
  },
];

export const Footer = () => {
  return (
    <footer className="w-full mt-auto border-t" style={{ borderColor: "var(--u2-border-subtle)", backgroundColor: "var(--u2-surface-base)" }}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Main footer grid */}
        <div className="py-12 grid grid-cols-1 gap-10 sm:grid-cols-2 lg:grid-cols-5">
          {/* Brand column */}
          <div className="lg:col-span-2">
            <Link href="/" className="flex items-center gap-2.5 mb-4 group w-fit">
              <div className="relative">
                <div className="absolute inset-0 bg-[#00f0ff] blur-lg opacity-0 group-hover:opacity-20 transition-opacity duration-300" />
                <Image
                  src="/brand/logo-mark.svg"
                  alt="U2Algo"
                  width={36}
                  height={36}
                  className="w-9 h-9 rounded-lg border relative"
                  style={{ borderColor: "var(--u2-border-subtle)", backgroundColor: "var(--u2-surface-raised)" }}
                  draggable={false}
                  unoptimized
                />
              </div>
              <div>
                <span className="text-lg font-bold tracking-tight font-display block" style={{ color: "var(--u2-text-primary)" }}>
                  U2ALGO
                </span>
                <span className="text-[9px] font-bold tracking-widest uppercase" style={{ color: "var(--u2-text-muted)" }}>
                  BACKTEST &amp; SIGNAL PLATFORM
                </span>
              </div>
            </Link>

            <p className="text-sm leading-relaxed max-w-xs mb-6" style={{ color: "var(--u2-text-secondary)" }}>
              Professional crypto trading tools for retail traders. Backtest strategies, receive real-time signals, and automate your trading.
            </p>

            {/* Social buttons */}
            <div>
              <p className="text-[10px] uppercase tracking-widest font-bold mb-3" style={{ color: "var(--u2-text-muted)" }}>
                Follow Us
              </p>
              <div className="flex items-center gap-2">
                {SOCIAL_ITEMS.map((item) => (
                  <a
                    key={item.href}
                    href={item.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={item.label}
                    className={`flex items-center justify-center w-9 h-9 rounded-lg border transition-all duration-200 ${item.hoverClass}`}
                    style={{ borderColor: "var(--u2-border-default)", color: "var(--u2-text-muted)" }}
                  >
                    {item.icon}
                  </a>
                ))}
              </div>
            </div>
          </div>

          {/* Nav link columns */}
          {Object.entries(NAV_LINKS).map(([section, links]) => (
            <div key={section}>
              <p className="text-[10px] uppercase tracking-widest font-bold mb-4" style={{ color: "var(--u2-text-muted)" }}>
                {section}
              </p>
              <ul className="space-y-2.5">
                {links.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className="text-sm transition-colors hover:text-[var(--u2-text-primary)]"
                      style={{ color: "var(--u2-text-secondary)" }}
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* Newsletter signup strip */}
        <div
          className="py-6 px-6 rounded-xl mb-8 flex flex-col sm:flex-row items-center justify-between gap-4"
          style={{ background: "var(--u2-surface-raised)", border: "1px solid var(--u2-border-subtle)" }}
        >
          <div>
            <p className="text-sm font-semibold" style={{ color: "var(--u2-text-primary)" }}>
              Get market insights weekly
            </p>
            <p className="text-xs mt-0.5" style={{ color: "var(--u2-text-muted)" }}>
              No spam. Unsubscribe anytime.
            </p>
          </div>
          <form
            className="flex gap-2 w-full sm:w-auto"
            onSubmit={(e) => e.preventDefault()}
          >
            <input
              type="email"
              placeholder="your@email.com"
              className="flex-1 sm:w-52 rounded-lg px-3 py-2 text-sm outline-none focus:border-[#00f0ff]/50 transition-colors"
              style={{
                background: "var(--u2-surface-overlay)",
                border: "1px solid var(--u2-border-subtle)",
                color: "var(--u2-text-primary)",
              }}
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-lg text-sm font-semibold transition-all hover:opacity-90 active:scale-95 whitespace-nowrap"
              style={{ background: "#00f0ff", color: "#000" }}
            >
              Subscribe
            </button>
          </form>
        </div>

        {/* Bottom bar */}
        <div
          className="py-5 border-t flex flex-col md:flex-row justify-between items-center gap-3 text-xs"
          style={{ borderColor: "var(--u2-border-subtle)", color: "var(--u2-text-muted)" }}
        >
          <p>&copy; {new Date().getFullYear()} U2Algo. All rights reserved.</p>
          <div className="flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-[#00ff88] animate-pulse" />
            <span>All systems operational</span>
          </div>
          <div className="flex gap-5">
            <Link href="/privacy-policy" className="hover:text-[var(--u2-text-secondary)] transition-colors">
              Privacy Policy
            </Link>
            <Link href="/terms-of-service" className="hover:text-[var(--u2-text-secondary)] transition-colors">
              Terms of Service
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
};
