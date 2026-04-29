/* ══════════════════════════════════════════════════════════════════
   FLAGSHIP B — Dashboard
   Portfolio overview: balance, P&L, positions, active bots, signals.
   Uses StatCards, CandleChart, PositionRows, BotStatusCards.
   ══════════════════════════════════════════════════════════════════ */
const { Button: _DB, IconButton: _DIB, Badge: _DBd, Pill: _DPi, Card: _DCd, StatCard: _DSt,
  Sparkline: _DSp, Table: _DT, KpiTile: _DKt, Tabs: _DTbs, Avatar: _DAv,
  PriceCell: _DPC, CandleChart: _DCC, PositionRow: _DPR, BotStatusCard: _DBS,
  SignalCard: _DSC, RiskGauge: _DRG, DrawdownMeter: _DDD, PnlSparkline: _DPs,
  Icon: _DI } = window;

function _DashSidebar({ active, onNav }) {
  const items = [
    { k: "dashboard", l: "Dashboard", i: "LayoutDashboard" },
    { k: "bots",      l: "Bots",       i: "Bot" },
    { k: "positions", l: "Positions",  i: "TrendingUp" },
    { k: "signals",   l: "Signals",    i: "Radio" },
    { k: "backtest",  l: "Backtester", i: "Play" },
    { k: "markets",   l: "Markets",    i: "BarChart3" },
    { k: "history",   l: "History",    i: "Clock" },
  ];
  const bottom = [
    { k: "settings", l: "Settings", i: "Settings" },
    { k: "help",     l: "Help",     i: "HelpCircle" },
  ];
  return (
    <aside style={{
      width: 232, flexShrink: 0, display: "flex", flexDirection: "column",
      background: "rgba(10,10,26,0.55)", backdropFilter: "blur(24px)", WebkitBackdropFilter: "blur(24px)",
      borderRight: "1px solid rgba(255,255,255,0.05)",
      padding: "20px 14px", gap: 20, minHeight: "100vh",
    }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "4px 8px" }}>
        <div style={{ width: 28, height: 28, borderRadius: 8, background: "linear-gradient(135deg,#00f0ff,#0080ff 60%,#a855f7)", display: "grid", placeItems: "center", color: "#001018", fontFamily: "var(--u2-font-display)", fontWeight: 900, fontSize: 13, boxShadow: "0 0 14px rgba(0,240,255,0.4)" }}>u2</div>
        <span style={{ fontFamily: "var(--u2-font-display)", fontWeight: 700, color: "#fff", fontSize: 15, letterSpacing: "-0.02em" }}>u2Algo</span>
      </div>
      <nav style={{ display: "flex", flexDirection: "column", gap: 2, flex: 1 }}>
        <div style={{ fontFamily: "var(--u2-font-mono)", fontSize: 10, color: "#475569", textTransform: "uppercase", letterSpacing: "0.14em", padding: "8px 10px 6px" }}>Trade</div>
        {items.map((it) => (
          <button key={it.k} onClick={() => onNav && onNav(it.k)} style={{
            display: "flex", alignItems: "center", gap: 10, padding: "8px 10px",
            background: active === it.k ? "rgba(0,240,255,0.1)" : "transparent",
            color: active === it.k ? "#00f0ff" : "#94a3b8",
            border: active === it.k ? "1px solid rgba(0,240,255,0.25)" : "1px solid transparent",
            borderRadius: 8, fontSize: 13, fontWeight: 500, cursor: "pointer", textAlign: "left",
          }}>
            <_DI name={it.i} size={15} />
            <span>{it.l}</span>
          </button>
        ))}
      </nav>
      <div style={{ borderTop: "1px solid rgba(255,255,255,0.05)", paddingTop: 10, display: "flex", flexDirection: "column", gap: 2 }}>
        {bottom.map((it) => (
          <button key={it.k} style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 10px", background: "transparent", color: "#64748b", border: 0, borderRadius: 8, fontSize: 13, cursor: "pointer", textAlign: "left" }}>
            <_DI name={it.i} size={15} /><span>{it.l}</span>
          </button>
        ))}
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 8, padding: "8px 10px", borderRadius: 10, background: "rgba(255,255,255,0.03)" }}>
          <_DAv name="Alex Chen" size={28} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ color: "#fff", fontSize: 12, fontWeight: 600, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>Alex Chen</div>
            <div style={{ color: "#64748b", fontSize: 10, fontFamily: "var(--u2-font-mono)" }}>Pro · $1.2M AUM</div>
          </div>
        </div>
      </div>
    </aside>
  );
}

function _DashHeader() {
  return (
    <header style={{
      display: "flex", alignItems: "center", gap: 14, padding: "16px 32px",
      borderBottom: "1px solid rgba(255,255,255,0.05)",
      background: "rgba(10,10,26,0.3)",
    }}>
      <div>
        <h1 style={{ fontFamily: "var(--u2-font-display)", fontWeight: 700, fontSize: 24, color: "#fff", margin: 0, letterSpacing: "-0.02em" }}>Dashboard</h1>
        <div style={{ color: "#64748b", fontSize: 12, fontFamily: "var(--u2-font-mono)", marginTop: 2 }}>Sat · Apr 21 · 14:32 UTC · Markets open</div>
      </div>
      <div style={{ flex: 1 }} />
      <_DPi color="#00ff88" dot>All systems operational</_DPi>
      <_DIB name="Search" variant="ghost" />
      <div style={{ position: "relative" }}>
        <_DIB name="Bell" variant="ghost" />
        <span style={{ position: "absolute", top: -2, right: -2, width: 14, height: 14, borderRadius: 999, background: "#ff3366", color: "#fff", fontSize: 9, fontWeight: 700, fontFamily: "var(--u2-font-mono)", display: "grid", placeItems: "center", border: "2px solid #0a0a1a" }}>3</span>
      </div>
      <_DB variant="primary" size="sm" leading="Plus">New bot</_DB>
    </header>
  );
}

/* Main balance hero */
function _DashBalanceHero() {
  const [bal] = React.useState(1248392.47);
  const pnl24 = 18423.18;
  const pnl24Pct = 1.48;
  const equity = React.useMemo(() => {
    const pts = []; let v = 1150000;
    for (let i = 0; i < 60; i++) { v += (Math.random() - 0.3) * 6000; pts.push(v); }
    return pts;
  }, []);
  return (
    <div style={{
      padding: 28, borderRadius: 20, marginBottom: 20,
      background: "linear-gradient(135deg, rgba(0,240,255,0.08), rgba(10,10,26,0.2) 50%, rgba(168,85,247,0.06))",
      border: "1px solid rgba(0,240,255,0.15)",
      boxShadow: "0 20px 60px -20px rgba(0,240,255,0.15)",
      position: "relative", overflow: "hidden",
    }}>
      <div style={{ display: "grid", gridTemplateColumns: "1.3fr 1fr", gap: 32, alignItems: "center" }}>
        <div>
          <div style={{ color: "#94a3b8", fontSize: 12, fontFamily: "var(--u2-font-mono)", textTransform: "uppercase", letterSpacing: "0.1em", marginBottom: 10 }}>Total portfolio value</div>
          <div style={{ display: "flex", alignItems: "baseline", gap: 16, marginBottom: 10 }}>
            <span style={{ fontFamily: "var(--u2-font-display)", fontSize: 52, fontWeight: 700, color: "#fff", letterSpacing: "-0.03em", fontVariantNumeric: "tabular-nums" }}>
              ${bal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
            <span style={{ color: "#64748b", fontFamily: "var(--u2-font-mono)", fontSize: 14 }}>USD</span>
          </div>
          <div style={{ display: "flex", gap: 20 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 6, color: "#00ff88", fontSize: 14 }}>
              <_DI name="TrendingUp" size={14} />
              <span style={{ fontWeight: 600, fontFamily: "var(--u2-font-mono)" }}>+${pnl24.toLocaleString(undefined, { maximumFractionDigits: 2 })}</span>
              <span style={{ fontFamily: "var(--u2-font-mono)" }}>(+{pnl24Pct}%)</span>
              <span style={{ color: "#64748b" }}>24h</span>
            </div>
            <div style={{ color: "#94a3b8", fontSize: 14 }}><span style={{ fontFamily: "var(--u2-font-mono)", fontWeight: 600, color: "#fff" }}>+42.3%</span> <span style={{ color: "#64748b" }}>YTD</span></div>
            <div style={{ color: "#94a3b8", fontSize: 14 }}><span style={{ fontFamily: "var(--u2-font-mono)", fontWeight: 600, color: "#fff" }}>3.2</span> <span style={{ color: "#64748b" }}>Sharpe</span></div>
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
            <span style={{ color: "#64748b", fontSize: 11, fontFamily: "var(--u2-font-mono)", textTransform: "uppercase", letterSpacing: "0.1em" }}>Equity · 60d</span>
            <span style={{ color: "#00ff88", fontSize: 12, fontFamily: "var(--u2-font-mono)" }}>+8.4%</span>
          </div>
          <_DSp data={equity} width={380} height={80} color="#00f0ff" />
          <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
            {["24h","7d","30d","90d","YTD","All"].map((p, i) => (
              <button key={p} style={{
                padding: "4px 10px", borderRadius: 6, border: 0,
                background: i === 2 ? "rgba(0,240,255,0.12)" : "transparent",
                color: i === 2 ? "#00f0ff" : "#64748b",
                fontFamily: "var(--u2-font-mono)", fontSize: 11, fontWeight: 600, cursor: "pointer",
              }}>{p}</button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function _DashKpis() {
  const items = [
    { label: "Active Bots",     value: "7",     delta: 22,    sub: "+2 this week",    icon: "Bot" },
    { label: "Open positions",  value: "14",    delta: null,  sub: "6 long · 8 short", icon: "TrendingUp" },
    { label: "24h Win rate",    value: "71.4%", delta: 4.5,   sub: "+3.2 pts",         icon: "Target" },
    { label: "Portfolio risk",  value: "42",    delta: -8,    sub: "moderate",         icon: "Shield" },
  ];
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 14, marginBottom: 20 }}>
      {items.map((i) => (
        <_DSt key={i.label} label={i.label} value={i.value} delta={i.delta} icon={i.icon} />
      ))}
    </div>
  );
}

function _DashMainChart() {
  const candles = React.useMemo(() => {
    const out = []; let p = 67200;
    for (let i = 0; i < 60; i++) {
      const o = p; const c = p + (Math.random() - 0.43) * 140;
      out.push({ o, c, h: Math.max(o, c) + Math.random() * 80, l: Math.min(o, c) - Math.random() * 80, v: Math.random() * 80 + 30 });
      p = c;
    }
    return out;
  }, []);
  return (
    <div style={{ padding: 20, borderRadius: 16, background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.06)", gridColumn: "span 2" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <div style={{ fontFamily: "var(--u2-font-display)", fontWeight: 600, color: "#fff", fontSize: 16 }}>Main watchlist</div>
          <_DTbs tabs={[{ value: "btc", label: "BTC/USDT" }, { value: "eth", label: "ETH/USDT" }, { value: "sol", label: "SOL/USDT" }]} value="btc" />
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          {["1m","5m","1H","4H","1D","1W"].map((t, i) => (
            <button key={t} style={{
              padding: "4px 10px", borderRadius: 6, border: 0,
              background: i === 2 ? "rgba(0,240,255,0.12)" : "transparent",
              color: i === 2 ? "#00f0ff" : "#64748b",
              fontFamily: "var(--u2-font-mono)", fontSize: 11, fontWeight: 600, cursor: "pointer",
            }}>{t}</button>
          ))}
        </div>
      </div>
      <_DCC candles={candles} width={820} height={280} pair="BTC/USDT" interval="1H" />
    </div>
  );
}

function _DashSignalsPanel() {
  return (
    <div style={{ padding: 20, borderRadius: 16, background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.06)" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
        <div style={{ fontFamily: "var(--u2-font-display)", fontWeight: 600, color: "#fff", fontSize: 16 }}>Fresh signals</div>
        <_DPi color="#00f0ff"  dot>Live · 3 new</_DPi>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <_DSC symbol="BTC/USDT" direction="LONG" confidence={78} timeframe="4H" entry="67,820" target="69,400" stop="66,950" ts="2m ago" compact
          agents={[{name:"Momentum",vote:"LONG"},{name:"Elliott",vote:"LONG"},{name:"SMC",vote:"LONG"},{name:"Volume",vote:"HOLD"},{name:"Sentiment",vote:"LONG"},{name:"Regime",vote:"LONG"}]} />
        <_DSC symbol="SOL/USDT" direction="SHORT" confidence={64} timeframe="1H" entry="178.40" target="172.80" stop="181.20" ts="8m ago" compact
          agents={[{name:"Momentum",vote:"SHORT"},{name:"Elliott",vote:"HOLD"},{name:"Volume",vote:"SHORT"},{name:"Liquidity",vote:"SHORT"}]} />
        <_DSC symbol="ETH/USDT" direction="LONG" confidence={55} timeframe="4H" entry="3,518" target="3,620" stop="3,465" ts="14m ago" compact
          agents={[{name:"Momentum",vote:"LONG"},{name:"Sentiment",vote:"LONG"},{name:"Regime",vote:"HOLD"}]} />
      </div>
    </div>
  );
}

function _DashPositions() {
  const price = 67842.30;
  return (
    <div style={{ borderRadius: 16, background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.06)", overflow: "hidden" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "16px 20px", borderBottom: "1px solid rgba(255,255,255,0.05)" }}>
        <div style={{ fontFamily: "var(--u2-font-display)", fontWeight: 600, color: "#fff", fontSize: 16 }}>Open positions <span style={{ color: "#64748b", fontSize: 12, fontWeight: 400, marginLeft: 8 }}>14</span></div>
        <div style={{ display: "flex", gap: 8 }}>
          <_DB variant="ghost" size="sm" leading="Filter">Filter</_DB>
          <_DB variant="ghost" size="sm" leading="Download">Export</_DB>
        </div>
      </div>
      <_DPR symbol="BTC/USDT" side="LONG"  size="0.32" entry="67,120.50" mark={price}   pnl={231.14}  pnlPct={0.34} lev={5} />
      <_DPR symbol="ETH/USDT" side="LONG"  size="4.10" entry="3,480.00"  mark={3521.18} pnl={168.82}  pnlPct={1.18} lev={3} />
      <_DPR symbol="SOL/USDT" side="SHORT" size="28.0" entry="182.50"    mark={178.45}  pnl={113.40}  pnlPct={2.22} lev={10} />
      <_DPR symbol="ARB/USDT" side="LONG"  size="850"  entry="1.124"     mark={1.091}   pnl={-28.05}  pnlPct={-2.94} lev={2} />
      <_DPR symbol="AVAX/USDT" side="LONG" size="12.4" entry="37.20"     mark={38.92}   pnl={21.33}   pnlPct={4.62}  lev={3} />
      <_DPR symbol="LINK/USDT" side="SHORT" size="95"  entry="18.90"     mark={18.23}   pnl={63.65}   pnlPct={3.54}  lev={4} />
    </div>
  );
}

function _DashBots() {
  return (
    <div style={{ padding: 20, borderRadius: 16, background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.06)" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
        <div style={{ fontFamily: "var(--u2-font-display)", fontWeight: 600, color: "#fff", fontSize: 16 }}>Active bots</div>
        <_DB variant="ghost" size="sm" trailing="ArrowRight">View all</_DB>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12 }}>
        <_DBS name="EW-SMC Alpha" strategy="Elliott+SMC" status="live" uptime="3d 14h" pnl24h={234.18} trades24h={12} symbol="BTC/USDT" />
        <_DBS name="Grid Beta" strategy="Grid 20-level" status="paused" uptime="1d 02h" pnl24h={-45.20} trades24h={3} symbol="ETH/USDT" />
        <_DBS name="DCA Conservative" strategy="DCA weekly" status="live" uptime="14d" pnl24h={88.40} trades24h={1} symbol="SOL/USDT" />
      </div>
    </div>
  );
}

function _DashRiskColumn() {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <div style={{ padding: 20, borderRadius: 16, background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.06)" }}>
        <div style={{ fontFamily: "var(--u2-font-display)", fontWeight: 600, color: "#fff", fontSize: 14, marginBottom: 12 }}>Portfolio risk</div>
        <div style={{ display: "flex", justifyContent: "center" }}><_DRG value={42} label="Aggregate" size={140} /></div>
      </div>
      <_DDD current={-3.2} max={-8.7} limit={-20} />
    </div>
  );
}

function DashboardPage() {
  const [active, setActive] = React.useState("dashboard");
  return (
    <div style={{ display: "flex", minHeight: "100vh", background: "#000", color: "#f8fafc" }}>
      <_DashSidebar active={active} onNav={setActive} />
      <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column" }}>
        <_DashHeader />
        <main style={{ flex: 1, padding: 24, overflow: "auto" }}>
          <_DashBalanceHero />
          <_DashKpis />
          <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: 16, marginBottom: 20 }}>
            <_DashMainChart />
            <_DashSignalsPanel />
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: 16, marginBottom: 20 }}>
            <_DashPositions />
            <_DashRiskColumn />
          </div>
          <_DashBots />
        </main>
      </div>
    </div>
  );
}
window.DashboardPage = DashboardPage;
