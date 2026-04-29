/* ══════════════════════════════════════════════════════════════════
   Phase 2 · Shared marketing chrome (nav + footer + brand helpers)
   Composed from Phase 1 primitives only. Not a new primitive.
   ══════════════════════════════════════════════════════════════════ */
const { Button: _SB, Pill: _SPi, Icon: _SI, AppLink: _SAL } = window;

/* Signature gradient text — inline SVG-free utility, not a component */
function GradText({ children, style = {} }) {
  return (
    <span style={{
      background: "var(--u2-gradient-text)",
      WebkitBackgroundClip: "text", backgroundClip: "text",
      WebkitTextFillColor: "transparent", color: "transparent",
      ...style,
    }}>{children}</span>
  );
}

function BrandMark({ size = 32, withName = true, nameSize = 17 }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
      <div style={{
        width: size, height: size, borderRadius: Math.max(8, size * 0.28),
        background: "linear-gradient(135deg,#00f0ff,#0080ff 60%,#a855f7)",
        boxShadow: "0 0 16px rgba(0,240,255,0.5)",
        display: "grid", placeItems: "center", color: "#001018",
        fontFamily: "var(--u2-font-display)", fontWeight: 900, fontSize: Math.round(size * 0.45),
      }}>u2</div>
      {withName && <span style={{ fontFamily: "var(--u2-font-display)", fontWeight: 700, color: "#fff", fontSize: nameSize, letterSpacing: "-0.02em" }}>u2Algo</span>}
    </div>
  );
}

function MarketingNav({ active, mobile = false, onNav }) {
  const links = [
    { k: "features",    label: "Features",   href: "features" },
    { k: "how",         label: "How it works", href: "how" },
    { k: "pricing",     label: "Pricing",    href: "pricing" },
    { k: "demo",        label: "Demo",       href: "demo" },
  ];
  const go = (k) => onNav && onNav(k);

  if (mobile) {
    const [open, setOpen] = React.useState(false);
    return (
      <>
        <nav style={{
          position: "sticky", top: 0, zIndex: 40,
          display: "flex", alignItems: "center", gap: 10, padding: "12px 16px",
          background: "rgba(10,10,26,0.6)", backdropFilter: "blur(24px)", WebkitBackdropFilter: "blur(24px)",
          borderBottom: "1px solid rgba(255,255,255,0.06)",
        }}>
          <BrandMark size={26} nameSize={14} />
          <div style={{ flex: 1 }} />
          <button onClick={() => setOpen(!open)} aria-label="Menu" style={{ width: 32, height: 32, borderRadius: 8, background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)", color: "#fff", display: "grid", placeItems: "center", cursor: "pointer" }}>
            <_SI name={open ? "X" : "Menu"} size={16} />
          </button>
        </nav>
        {open && (
          <div style={{ position: "absolute", inset: "56px 0 auto 0", background: "rgba(5,5,14,0.96)", backdropFilter: "blur(24px)", borderBottom: "1px solid rgba(255,255,255,0.06)", padding: "12px 16px", zIndex: 39 }}>
            {links.map((l) => (
              <button key={l.k} onClick={() => { go(l.href); setOpen(false); }} style={{
                display: "flex", width: "100%", alignItems: "center", padding: "14px 4px",
                background: "transparent", border: 0, borderBottom: "1px solid rgba(255,255,255,0.04)",
                color: active === l.k ? "#00f0ff" : "#fff", fontFamily: "var(--u2-font-display)", fontSize: 18, fontWeight: 600, cursor: "pointer", textAlign: "left",
              }}>
                {l.label}
                <span style={{ flex: 1 }} />
                <_SI name="ArrowRight" size={16} />
              </button>
            ))}
            <div style={{ display: "flex", gap: 8, marginTop: 14 }}>
              <_SB variant="ghost" size="sm" full onClick={() => { go("signin"); setOpen(false); }}>Sign in</_SB>
              <_SB variant="primary" size="sm" trailing="ArrowRight" full onClick={() => { go("signup"); setOpen(false); }}>Start free</_SB>
            </div>
          </div>
        )}
      </>
    );
  }

  return (
    <nav style={{
      position: "sticky", top: 0, zIndex: 40,
      display: "flex", alignItems: "center", gap: 28, padding: "16px 40px",
      background: "rgba(10,10,26,0.5)", backdropFilter: "blur(24px)", WebkitBackdropFilter: "blur(24px)",
      borderBottom: "1px solid rgba(255,255,255,0.05)",
    }}>
      <button onClick={() => go("landing")} style={{ background: 0, border: 0, padding: 0, cursor: "pointer" }}>
        <BrandMark />
      </button>
      <div style={{ display: "flex", gap: 22, marginLeft: 20 }}>
        {links.map((l) => (
          <button key={l.k} onClick={() => go(l.href)} style={{
            background: 0, border: 0, cursor: "pointer",
            color: active === l.k ? "#fff" : "#94a3b8",
            fontSize: 13, fontWeight: 500, letterSpacing: "0.01em",
            fontFamily: "var(--u2-font-sans)",
          }}>{l.label}</button>
        ))}
      </div>
      <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 10 }}>
        <_SPi color="#00ff88" dot>Live · 2,481 bots running</_SPi>
        <_SB variant="ghost" size="sm" onClick={() => go("signin")}>Sign in</_SB>
        <_SB variant="primary" size="sm" trailing="ArrowRight" onClick={() => go("signup")}>Launch app</_SB>
      </div>
    </nav>
  );
}

function MarketingFooter({ mobile = false, onNav }) {
  const cols = [
    { h: "Platform",   links: ["Dashboard", "Bots", "Signals", "Backtester", "Paper trading"] },
    { h: "Strategies", links: ["Elliott + SMC", "Grid", "DCA", "Arbitrage", "Custom"] },
    { h: "Resources",  links: ["Documentation", "API", "Status", "Changelog", "Blog"] },
    { h: "Company",    links: ["About", "Careers", "Security", "Privacy", "Terms"] },
  ];
  return (
    <footer style={{ padding: mobile ? "40px 20px 24px" : "64px 48px 32px", borderTop: "1px solid rgba(255,255,255,0.06)", background: "#000" }}>
      <div style={{ maxWidth: 1400, margin: "0 auto", display: "grid", gridTemplateColumns: mobile ? "1fr 1fr" : "1.5fr repeat(4, 1fr)", gap: mobile ? 24 : 40 }}>
        <div style={{ gridColumn: mobile ? "1 / -1" : "auto", marginBottom: mobile ? 12 : 0 }}>
          <BrandMark size={26} nameSize={15} />
          <p style={{ color: "#64748b", fontSize: 12, lineHeight: 1.6, maxWidth: 280, marginTop: 14 }}>
            Consensus-based crypto trading. Eight agents, one decision, no overrides.
          </p>
        </div>
        {cols.map((c) => (
          <div key={c.h}>
            <div style={{ fontFamily: "var(--u2-font-mono)", fontSize: 10, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.14em", marginBottom: 12 }}>{c.h}</div>
            {c.links.map((l) => <div key={l} style={{ color: "#94a3b8", fontSize: 13, marginBottom: 8, cursor: "pointer" }}>{l}</div>)}
          </div>
        ))}
      </div>
      <div style={{ maxWidth: 1400, margin: mobile ? "32px auto 0" : "48px auto 0", paddingTop: 22, borderTop: "1px solid rgba(255,255,255,0.04)", display: "flex", justifyContent: "space-between", color: "#475569", fontSize: 11, fontFamily: "var(--u2-font-mono)", flexWrap: "wrap", gap: 12 }}>
        <span>© 2025 u2Algo. Built for consensus.</span>
        <span>Not investment advice. Trade responsibly.</span>
      </div>
    </footer>
  );
}

/* Hero background — matches tokens.css --u2-bg-hero as a reusable layer */
function HeroBg({ style }) {
  return <div aria-hidden style={{ position: "absolute", inset: "-10% -10% -20% -10%", zIndex: 0, pointerEvents: "none", background: "var(--u2-bg-hero)", ...style }} />;
}

/* Section heading — reused across marketing pages */
function SectionHead({ eyebrow, title, sub, align = "center", tight = false, mobile = false }) {
  return (
    <div style={{ textAlign: align, marginBottom: mobile ? 32 : (tight ? 32 : 48) }}>
      {eyebrow && (
        <div style={{ fontFamily: "var(--u2-font-mono)", fontSize: 11, color: "#00f0ff", textTransform: "uppercase", letterSpacing: "0.16em", marginBottom: 12 }}>{eyebrow}</div>
      )}
      {title && (
        <h2 style={{ fontFamily: "var(--u2-font-display)", fontWeight: 700, fontSize: mobile ? 28 : 44, color: "#fff", letterSpacing: "-0.03em", lineHeight: 1.1, margin: "0 0 12px", textWrap: "pretty" }}>
          {title}
        </h2>
      )}
      {sub && (
        <p style={{ color: "#94a3b8", fontSize: mobile ? 15 : 17, maxWidth: 620, margin: align === "center" ? "0 auto" : "0", lineHeight: 1.55 }}>{sub}</p>
      )}
    </div>
  );
}

/* Mobile fake status bar (pairs with the iOS-looking mobile frame) */
function MobileStatusBar() {
  return (
    <div className="p2-mobile-status" style={{ fontWeight: 600 }}>
      <span>9:41</span>
      <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
        <_SI name="Signal" size={12} />
        <_SI name="Wifi" size={12} />
        <span style={{
          display: "inline-block", width: 22, height: 10, border: "1px solid rgba(255,255,255,0.6)",
          borderRadius: 2, position: "relative", padding: 1,
        }}>
          <span style={{ display: "block", width: "82%", height: "100%", background: "#fff", borderRadius: 1 }} />
        </span>
      </span>
    </div>
  );
}

Object.assign(window, { GradText, BrandMark, MarketingNav, MarketingFooter, HeroBg, SectionHead, MobileStatusBar });
