/* ══════════════════════════════════════════════════════════════════
   Phase 3 Shared — PlatformNav · MobileTopBar · _genCandles
   ══════════════════════════════════════════════════════════════════ */
const { Icon: _SHI, Avatar: _SHA } = window;

/* ── Candle generator — reused by all trading screens ─────────── */
function _genCandles(n, base, volPct) {
  n = n || 60; base = base || 67000; volPct = volPct || 0.012;
  let p = base;
  return Array.from({ length: n }, function() {
    const o = p;
    const d = (Math.random() - 0.48) * volPct * p;
    const c = o + d;
    const h = Math.max(o, c) * (1 + Math.random() * 0.004);
    const l = Math.min(o, c) * (1 - Math.random() * 0.004);
    p = c;
    return { o: +o.toFixed(2), h: +h.toFixed(2), l: +l.toFixed(2), c: +c.toFixed(2), v: +(Math.random() * 900 + 100).toFixed(0) };
  });
}

/* ── Nav structure ────────────────────────────────────────────── */
const _P3_NAV = [
  { section: "TRADE", items: [
    { k: "trading",    l: "Trading",     i: "ChartCandlestick" },
    { k: "signals",    l: "Signals",     i: "Radio",            live: true },
    { k: "analysis",   l: "Analysis",    i: "BarChart3" },
    { k: "backtest",   l: "Backtest",    i: "FlaskConical" },
  ]},
  { section: "ANALYZE", items: [
    { k: "indicators", l: "Indicators",  i: "Activity" },
    { k: "performance",l: "Performance", i: "TrendingUp" },
  ]},
  { section: "MANAGE", items: [
    { k: "portfolio",  l: "Portfolio",   i: "PieChart" },
    { k: "markets",    l: "Markets",     i: "Globe" },
  ]},
];

function PlatformNav({ active, onNav }) {
  return (
    <aside style={{
      width: 220, flexShrink: 0,
      display: "flex", flexDirection: "column",
      background: "rgba(6,8,20,0.82)",
      backdropFilter: "blur(24px)", WebkitBackdropFilter: "blur(24px)",
      borderRight: "1px solid rgba(255,255,255,0.05)",
      padding: "18px 12px",
      height: "100vh", position: "sticky", top: 0, overflowY: "auto",
    }}>
      {/* Brand */}
      <div style={{ display: "flex", alignItems: "center", gap: 9, padding: "0 6px", marginBottom: 26 }}>
        <div style={{
          width: 28, height: 28, borderRadius: 8,
          background: "linear-gradient(135deg,#00f0ff,#0080ff 60%,#a855f7)",
          boxShadow: "0 0 14px rgba(0,240,255,0.4)",
          display: "grid", placeItems: "center",
          color: "#001018", fontWeight: 900, fontSize: 13,
          fontFamily: "var(--u2-font-display)",
        }}>u2</div>
        <span style={{ fontFamily: "var(--u2-font-display)", fontWeight: 700, color: "#fff", fontSize: 15, letterSpacing: "-0.02em" }}>u2Algo</span>
        <span style={{
          marginLeft: "auto", fontSize: 9, fontFamily: "var(--u2-font-mono)", color: "#475569",
          background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.07)",
          padding: "2px 5px", borderRadius: 4, letterSpacing: "0.06em", flexShrink: 0,
        }}>P3</span>
      </div>

      {/* Nav sections */}
      {_P3_NAV.map(function(sec) {
        return (
          <div key={sec.section} style={{ marginBottom: 18 }}>
            <div style={{
              fontSize: 9, fontFamily: "var(--u2-font-mono)", color: "#475569",
              letterSpacing: "0.12em", textTransform: "uppercase",
              padding: "0 8px", marginBottom: 4,
            }}>{sec.section}</div>
            {sec.items.map(function(item) {
              const on = active === item.k;
              return (
                <button key={item.k} onClick={function() { onNav(item.k); }} style={{
                  width: "100%", display: "flex", alignItems: "center", gap: 9,
                  padding: "8px 10px", borderRadius: 8,
                  background: on ? "rgba(0,240,255,0.08)" : "transparent",
                  border: "1px solid " + (on ? "rgba(0,240,255,0.2)" : "transparent"),
                  color: on ? "#00f0ff" : "#94a3b8",
                  fontSize: 13, fontWeight: on ? 600 : 400,
                  cursor: "pointer", textAlign: "left",
                  transition: "all 120ms",
                  fontFamily: "var(--u2-font-sans)",
                  marginBottom: 2,
                }}
                onMouseEnter={function(e) { if (!on) { e.currentTarget.style.background = "rgba(255,255,255,0.04)"; e.currentTarget.style.color = "#fff"; }}}
                onMouseLeave={function(e) { if (!on) { e.currentTarget.style.background = "transparent"; e.currentTarget.style.color = "#94a3b8"; }}}
                >
                  <_SHI name={item.i} size={14} strokeWidth={on ? 2.25 : 1.75} />
                  <span style={{ flex: 1 }}>{item.l}</span>
                  {item.live && (
                    <span style={{
                      width: 6, height: 6, borderRadius: 999,
                      background: "#00ff88", boxShadow: "0 0 6px #00ff88", flexShrink: 0,
                      animation: "live-dot 2s ease-in-out infinite",
                    }} />
                  )}
                </button>
              );
            })}
          </div>
        );
      })}

      {/* User footer */}
      <div style={{
        marginTop: "auto", padding: "12px 8px",
        borderTop: "1px solid rgba(255,255,255,0.05)",
        display: "flex", alignItems: "center", gap: 8,
      }}>
        <_SHA name="TK" size={28} color="#00f0ff" />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 12, fontWeight: 600, color: "#fff" }}>Trader</div>
          <div style={{ fontSize: 10, color: "#475569", fontFamily: "var(--u2-font-mono)" }}>Pro · Live</div>
        </div>
        <_SHI name="Settings" size={14} style={{ color: "#475569", cursor: "pointer" }} />
      </div>
    </aside>
  );
}

function MobileTopBar({ screen, onMenu }) {
  const item = _P3_NAV.flatMap(function(s) { return s.items; }).find(function(n) { return n.k === screen; }) || {};
  return (
    <div style={{
      display: "flex", alignItems: "center", gap: 10, padding: "10px 16px",
      background: "rgba(6,8,20,0.92)", backdropFilter: "blur(16px)",
      borderBottom: "1px solid rgba(255,255,255,0.06)",
      position: "sticky", top: 0, zIndex: 20, flexShrink: 0,
    }}>
      <button onClick={onMenu} style={{ background: "transparent", border: 0, color: "#94a3b8", cursor: "pointer", display: "grid", placeItems: "center", padding: 0 }}>
        <_SHI name="Menu" size={20} />
      </button>
      <div style={{ display: "flex", alignItems: "center", gap: 7, flex: 1 }}>
        {item.i && <_SHI name={item.i} size={15} style={{ color: "#00f0ff" }} />}
        <span style={{ fontFamily: "var(--u2-font-display)", fontWeight: 600, color: "#fff", fontSize: 15 }}>{item.l}</span>
      </div>
      <_SHA name="TK" size={28} color="#00f0ff" />
    </div>
  );
}

Object.assign(window, { PlatformNav, MobileTopBar, _genCandles });
