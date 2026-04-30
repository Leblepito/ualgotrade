/* Design System page — tokens showcase */
const _Tk = window.u2tokens;
const { Card: _Card, Pill: _Pill, Badge: _Badge } = window;

function _Swatch({ name, value, fg = "#fff", note }) {
  return (
    <div style={{ borderRadius: 12, overflow: "hidden", border: "1px solid rgba(255,255,255,0.06)" }}>
      <div style={{ background: value, height: 88, display: "flex", alignItems: "flex-end", padding: 10, color: fg }}>
        <div style={{ fontFamily: "var(--u2-font-mono)", fontSize: 11, fontWeight: 600 }}>{name}</div>
      </div>
      <div style={{ padding: "10px 12px", background: "rgba(255,255,255,0.02)", fontFamily: "var(--u2-font-mono)", fontSize: 11, color: "#94a3b8", display: "flex", justifyContent: "space-between" }}>
        <span>{value}</span>
        {note && <span style={{ color: "#64748b" }}>{note}</span>}
      </div>
    </div>
  );
}

function SystemPage() {
  return (
    <div className="pg-page">
      {/* COLORS */}
      <section className="pg-section">
        <h2 className="pg-section-title">Color Scale<span className="kicker">11 tokens</span></h2>
        <p className="pg-section-sub">Crypto-native palette: cyan signals intent, paired bull/bear semantics, amber for caution, neutrals from Slate 50 → 500. Dark-first, no light mode.</p>
        <h3 className="pg-subhead">Brand<span className="pg-subhead-kicker">surface, signal, gradient anchors</span></h3>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 12 }}>
          <_Swatch name="surface-base"   value="#000000" note="body" />
          <_Swatch name="surface-raised" value="rgba(15,23,42,0.6)" note="cards over hero" />
          <_Swatch name="cyan · primary" value="#00f0ff" fg="#001018" note="brand signal" />
          <_Swatch name="cyan-alt · blue" value="#0080ff" note="gradient pair" />
        </div>
        <h3 className="pg-subhead">Status<span className="pg-subhead-kicker">semantic, never decorative</span></h3>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 12 }}>
          <_Swatch name="bull · green" value="#00ff88" fg="#001a0e" note="long / profit" />
          <_Swatch name="bear · red"   value="#ff3366" note="short / loss" />
          <_Swatch name="warn · amber" value="#ffaa00" fg="#1a0f00" note="caution zones" />
          <_Swatch name="accent · purple" value="#a855f7" note="ai / consensus" />
        </div>
        <h3 className="pg-subhead">Neutrals<span className="pg-subhead-kicker">text & surfaces</span></h3>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 12 }}>
          <_Swatch name="text-primary"   value="#f8fafc" fg="#000" note="body copy" />
          <_Swatch name="text-secondary" value="#94a3b8" note="labels, hints" />
          <_Swatch name="text-muted"     value="#64748b" note="captions" />
          <_Swatch name="border-default" value="rgba(255,255,255,0.1)" note="card borders" />
        </div>
      </section>

      {/* TYPOGRAPHY */}
      <section className="pg-section">
        <h2 className="pg-section-title">Typography<span className="kicker">3 families · 11 sizes</span></h2>
        <p className="pg-section-sub">Outfit (display) for headlines, Inter (sans) for UI text, JetBrains Mono for any number. All numerics use <code style={{ fontFamily: "var(--u2-font-mono)", color: "#00f0ff" }}>tabular-nums</code>.</p>
        <div className="spec-card" style={{ padding: 28 }}>
          {[
            { label: "display / 7xl", fs: "4.5rem", lh: "1.05", tk: "-0.04em", fam: "display", w: 800, sample: "Trade Smarter" },
            { label: "display / 5xl", fs: "3rem",   lh: "1.08", tk: "-0.03em", fam: "display", w: 700, sample: "AI-Powered Trading" },
            { label: "display / 3xl", fs: "1.875rem", lh: "1.2", tk: "-0.02em", fam: "display", w: 600, sample: "Section heading" },
            { label: "body / xl",  fs: "1.25rem", lh: "1.5",  tk: "-0.01em", fam: "sans", w: 500, sample: "Generate strategies with natural language, backtest against real market data." },
            { label: "body / base",fs: "1rem",    lh: "1.625",tk: "0",       fam: "sans", w: 400, sample: "This is the default body copy. Lorem ipsum dolor sit amet, consectetur adipiscing elit." },
            { label: "caption / xs",fs: "0.75rem",lh: "1.4", tk: "0.08em", fam: "sans", w: 500, sample: "UPPERCASE META LABEL", up: true },
            { label: "mono · price",fs: "1.5rem", lh: "1.2", tk: "-0.02em", fam: "mono", w: 500, sample: "67,842.30", suffix: "USDT" },
            { label: "mono · caption",fs: "0.75rem",lh: "1.4", tk: "0", fam: "mono", w: 500, sample: "12.5% · +$1,234.56 · 3d 14h" },
          ].map((s, i) => (
            <div key={i} style={{ display: "grid", gridTemplateColumns: "180px 1fr", gap: 16, alignItems: "baseline", padding: "14px 0", borderBottom: i < 7 ? "1px solid rgba(255,255,255,0.04)" : 0 }}>
              <div style={{ fontFamily: "var(--u2-font-mono)", fontSize: 11, color: "#94a3b8", textTransform: "uppercase", letterSpacing: "0.08em" }}>
                {s.label}
                <div style={{ color: "#64748b", fontSize: 10, marginTop: 2, textTransform: "none" }}>{s.fs} / {s.lh} / {s.tk}</div>
              </div>
              <div style={{
                fontFamily: s.fam === "display" ? "var(--u2-font-display)" : s.fam === "mono" ? "var(--u2-font-mono)" : "var(--u2-font-sans)",
                fontSize: s.fs, lineHeight: s.lh, letterSpacing: s.tk, fontWeight: s.w,
                color: "#fff", textTransform: s.up ? "uppercase" : "none",
                fontVariantNumeric: s.fam === "mono" ? "tabular-nums" : "normal",
              }}>
                {s.sample}
                {s.suffix && <span style={{ color: "#64748b", fontSize: "0.6em", marginLeft: 6 }}>{s.suffix}</span>}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* SPACING */}
      <section className="pg-section">
        <h2 className="pg-section-title">Spacing<span className="kicker">4px base</span></h2>
        <p className="pg-section-sub">Every layout decision lands on a 4px grid. Card padding defaults to 16/20, section rhythm to 48/64/96.</p>
        <div className="spec-card">
          {[4,8,12,16,24,32,48,64,96,128].map((v) => (
            <div key={v} style={{ display: "grid", gridTemplateColumns: "70px 140px 1fr", gap: 16, alignItems: "center", padding: "7px 0" }}>
              <code style={{ fontFamily: "var(--u2-font-mono)", fontSize: 12, color: "#00f0ff" }}>{v}px</code>
              <code style={{ fontFamily: "var(--u2-font-mono)", fontSize: 11, color: "#64748b" }}>--u2-s-{v === 4 ? 1 : v === 8 ? 2 : v === 12 ? 3 : v === 16 ? 4 : v === 24 ? 6 : v === 32 ? 8 : v === 48 ? 12 : v === 64 ? 16 : v === 96 ? 24 : 32}</code>
              <div style={{ height: 8, width: v, background: "linear-gradient(90deg, #00f0ff, #0080ff)", borderRadius: 4, boxShadow: "0 0 8px rgba(0,240,255,0.3)" }} />
            </div>
          ))}
        </div>
      </section>

      {/* RADIUS + ELEVATION + MOTION */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 24 }}>
        <section className="pg-section" style={{ marginBottom: 0 }}>
          <h2 className="pg-section-title" style={{ fontSize: 22 }}>Radius<span className="kicker">5 steps</span></h2>
          <div className="spec-card">
            {[{r:8,n:"sm"},{r:12,n:"lg · default"},{r:16,n:"xl"},{r:20,n:"2xl"},{r:24,n:"3xl"}].map(({r,n}) => (
              <div key={r} style={{ display: "flex", alignItems: "center", gap: 16, padding: "8px 0" }}>
                <div style={{ width: 56, height: 40, background: "rgba(0,240,255,0.10)", border: "1px solid rgba(0,240,255,0.3)", borderRadius: r }} />
                <div>
                  <div style={{ fontFamily: "var(--u2-font-mono)", color: "#fff", fontSize: 13 }}>{r}px</div>
                  <div style={{ fontSize: 11, color: "#64748b" }}>{n}</div>
                </div>
              </div>
            ))}
          </div>
        </section>
        <section className="pg-section" style={{ marginBottom: 0 }}>
          <h2 className="pg-section-title" style={{ fontSize: 22 }}>Elevation<span className="kicker">3 levels</span></h2>
          <div className="spec-card">
            {[
              { name: "subtle",   box: "0 1px 2px rgba(0,0,0,0.3)" },
              { name: "raised",   box: "0 10px 24px -8px rgba(0,0,0,0.45)" },
              { name: "floating", box: "0 25px 50px -12px rgba(0,0,0,0.5)" },
            ].map((e, i) => (
              <div key={i} style={{ padding: "14px 0", borderBottom: i < 2 ? "1px solid rgba(255,255,255,0.04)" : 0 }}>
                <div style={{ height: 36, background: "rgba(255,255,255,0.05)", borderRadius: 10, boxShadow: e.box, marginBottom: 8, backdropFilter: "blur(16px)" }} />
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, fontFamily: "var(--u2-font-mono)" }}>
                  <span style={{ color: "#fff" }}>{e.name}</span>
                  <span style={{ color: "#64748b" }}>{e.box}</span>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* MOTION + BREAKPOINTS */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 24, marginTop: 24 }}>
        <section className="pg-section" style={{ marginBottom: 0 }}>
          <h2 className="pg-section-title" style={{ fontSize: 22 }}>Motion<span className="kicker">3 dur · 2 ease</span></h2>
          <div className="spec-card">
            {[
              { name: "fast",   val: "150ms", desc: "hover, tap feedback" },
              { name: "base",   val: "300ms", desc: "card transitions, dropdowns" },
              { name: "slow",   val: "500ms", desc: "scroll reveals, stagger" },
            ].map((m) => (
              <div key={m.name} style={{ display: "flex", justifyContent: "space-between", padding: "7px 0", fontSize: 12 }}>
                <span style={{ color: "#fff", fontFamily: "var(--u2-font-mono)" }}>{m.name}</span>
                <span style={{ color: "#00f0ff", fontFamily: "var(--u2-font-mono)" }}>{m.val}</span>
                <span style={{ color: "#64748b" }}>{m.desc}</span>
              </div>
            ))}
            <div style={{ marginTop: 14, borderTop: "1px solid rgba(255,255,255,0.04)", paddingTop: 12 }}>
              <div style={{ fontSize: 11, color: "#64748b", fontFamily: "var(--u2-font-mono)", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 6 }}>Easings</div>
              <div style={{ fontSize: 12, color: "#fff", fontFamily: "var(--u2-font-mono)" }}>standard <span style={{ color: "#64748b" }}>cubic-bezier(0.22, 1, 0.36, 1)</span></div>
              <div style={{ fontSize: 12, color: "#fff", fontFamily: "var(--u2-font-mono)", marginTop: 2 }}>emphasized <span style={{ color: "#64748b" }}>cubic-bezier(0.34, 1.56, 0.64, 1)</span></div>
            </div>
          </div>
        </section>
        <section className="pg-section" style={{ marginBottom: 0 }}>
          <h2 className="pg-section-title" style={{ fontSize: 22 }}>Breakpoints<span className="kicker">mobile-first</span></h2>
          <div className="spec-card">
            {[{n:"sm",v:"640px",d:"small tablets"},{n:"md",v:"768px",d:"tablets"},{n:"lg",v:"1024px",d:"desktops"},{n:"xl",v:"1280px",d:"wide"}].map((b, i) => (
              <div key={b.n} style={{ display: "grid", gridTemplateColumns: "50px 100px 1fr", gap: 12, alignItems: "center", padding: "8px 0", borderBottom: i < 3 ? "1px solid rgba(255,255,255,0.04)" : 0 }}>
                <code style={{ color: "#00f0ff", fontFamily: "var(--u2-font-mono)", fontSize: 12 }}>{b.n}</code>
                <code style={{ color: "#fff", fontFamily: "var(--u2-font-mono)", fontSize: 12 }}>{b.v}</code>
                <span style={{ color: "#94a3b8", fontSize: 12 }}>{b.d}</span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
window.SystemPage = SystemPage;
