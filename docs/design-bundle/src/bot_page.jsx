/* ══════════════════════════════════════════════════════════════════
   FLAGSHIP C — Bot Command Center
   Single-bot operator cockpit: live status, agent votes, kill switch,
   equity, trade log, config. The most opinionated page.
   ══════════════════════════════════════════════════════════════════ */
const { Button: _BB, IconButton: _BIB, Badge: _BBd, Pill: _BPi, Switch: _BSw, Slider: _BSl,
  Card: _BCd, StatCard: _BSt, Sparkline: _BSp, Tabs: _BTbs, Tooltip: _BTp,
  Table: _BTbl, ProgressBar: _BPb,
  PriceCell: _BPC, CandleChart: _BCC, ConsensusViewer: _BCV, RiskGauge: _BRG,
  DrawdownMeter: _BDD, LeverageSlider: _BLS, KillSwitchBanner: _BKS, Icon: _BI } = window;

function _BotTopbar({ running, onToggle, onKill }) {
  return (
    <header style={{
      display: "flex", alignItems: "center", gap: 16, padding: "16px 32px",
      borderBottom: "1px solid rgba(255,255,255,0.06)",
      background: "rgba(10,10,26,0.55)", backdropFilter: "blur(24px)", WebkitBackdropFilter: "blur(24px)",
      position: "sticky", top: 0, zIndex: 30,
    }}>
      <_BIB name="ArrowLeft" variant="ghost" />
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <div style={{
          width: 36, height: 36, borderRadius: 10,
          background: "linear-gradient(135deg,#00f0ff,#0080ff)",
          display: "grid", placeItems: "center", color: "#001018",
          fontFamily: "var(--u2-font-display)", fontWeight: 900, fontSize: 14,
          boxShadow: "0 0 18px rgba(0,240,255,0.4)",
        }}>EW</div>
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <h1 style={{ fontFamily: "var(--u2-font-display)", fontWeight: 700, fontSize: 20, color: "#fff", margin: 0, letterSpacing: "-0.02em" }}>EW-SMC Alpha</h1>
            <_BPi tone={running ? "green" : "amber"}  dot>{running ? "LIVE" : "PAUSED"}</_BPi>
            <span style={{ color: "#64748b", fontSize: 12, fontFamily: "var(--u2-font-mono)" }}>uptime · 3d 14h 22m</span>
          </div>
          <div style={{ color: "#64748b", fontSize: 12, fontFamily: "var(--u2-font-mono)", marginTop: 2 }}>Elliott Wave + Smart Money Concepts · BTC/USDT · Binance · 5x leverage</div>
        </div>
      </div>
      <div style={{ flex: 1 }} />
      <_BB variant="ghost" size="sm" leading="Copy">Duplicate</_BB>
      <_BB variant="ghost" size="sm" leading="History">Logs</_BB>
      <_BB variant={running ? "secondary" : "primary"} size="sm" leading={running ? "Pause" : "Play"} onClick={onToggle}>
        {running ? "Pause" : "Resume"}
      </_BB>
      <_BB variant="danger" size="sm" leading="Power" onClick={onKill}>Kill</_BB>
    </header>
  );
}

/* ── Live strip — current context in one glance ────────────── */
function _BotStatusStrip() {
  const [price, setPrice] = React.useState(67842.30);
  React.useEffect(() => {
    const id = setInterval(() => setPrice((p) => +(p + (Math.random() - 0.5) * 30).toFixed(2)), 2000);
    return () => clearInterval(id);
  }, []);
  const cells = [
    { l: "Position",     v: <span style={{ color: "#00ff88" }}>LONG 0.32</span>, sub: "entry 67,120.50" },
    { l: "Unrealized",   v: <span style={{ color: "#00ff88", fontFamily: "var(--u2-font-mono)" }}>+$231.14</span>, sub: "+0.34%" },
    { l: "Mark",         v: <_BPC price={price} size="sm" />, sub: "BTC/USDT" },
    { l: "24h P&L",      v: <span style={{ color: "#00ff88", fontFamily: "var(--u2-font-mono)" }}>+$234.18</span>, sub: "12 trades" },
    { l: "7d P&L",       v: <span style={{ color: "#00ff88", fontFamily: "var(--u2-font-mono)" }}>+$1,842</span>, sub: "87 trades" },
    { l: "Win rate",     v: <span style={{ color: "#fff", fontFamily: "var(--u2-font-mono)" }}>71.4%</span>, sub: "last 100" },
    { l: "Drawdown",     v: <span style={{ color: "#ffaa00", fontFamily: "var(--u2-font-mono)" }}>-3.2%</span>, sub: "max -8.7%" },
    { l: "Risk",         v: <span style={{ color: "#fff", fontFamily: "var(--u2-font-mono)" }}>42</span>, sub: "moderate" },
  ];
  return (
    <div style={{
      display: "grid", gridTemplateColumns: `repeat(${cells.length}, 1fr)`, gap: 0,
      border: "1px solid rgba(255,255,255,0.06)", borderRadius: 14,
      background: "linear-gradient(90deg, rgba(0,240,255,0.04), rgba(10,10,26,0.2) 50%, rgba(168,85,247,0.04))",
      marginBottom: 20, overflow: "hidden",
    }}>
      {cells.map((c, i) => (
        <div key={c.l} style={{ padding: "14px 18px", borderRight: i < cells.length - 1 ? "1px solid rgba(255,255,255,0.05)" : "none" }}>
          <div style={{ color: "#64748b", fontSize: 10, fontFamily: "var(--u2-font-mono)", textTransform: "uppercase", letterSpacing: "0.1em", marginBottom: 6 }}>{c.l}</div>
          <div style={{ fontFamily: "var(--u2-font-display)", fontSize: 18, color: "#fff", fontWeight: 600, marginBottom: 2 }}>{c.v}</div>
          <div style={{ color: "#475569", fontSize: 11, fontFamily: "var(--u2-font-mono)" }}>{c.sub}</div>
        </div>
      ))}
    </div>
  );
}

function _BotChartPanel() {
  const candles = React.useMemo(() => {
    const out = []; let p = 67000;
    for (let i = 0; i < 60; i++) {
      const o = p; const c = p + (Math.random() - 0.43) * 150;
      out.push({ o, c, h: Math.max(o, c) + Math.random() * 80, l: Math.min(o, c) - Math.random() * 80, v: Math.random() * 80 + 30 });
      p = c;
    }
    return out;
  }, []);
  return (
    <div style={{ padding: 20, borderRadius: 16, background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.06)" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <div style={{ fontFamily: "var(--u2-font-display)", fontWeight: 600, color: "#fff", fontSize: 16 }}>Price · 1H</div>
          <_BPi color="#00f0ff" >Entry: 67,120.50</_BPi>
          <_BPi color="#00ff88" >TP: 69,400</_BPi>
          <_BPi color="#ff3366" >SL: 66,950</_BPi>
        </div>
        <div style={{ display: "flex", gap: 6 }}>
          {["1m","5m","15m","1H","4H","1D"].map((t, i) => (
            <button key={t} style={{
              padding: "4px 9px", borderRadius: 6, border: 0,
              background: i === 3 ? "rgba(0,240,255,0.12)" : "transparent",
              color: i === 3 ? "#00f0ff" : "#64748b",
              fontFamily: "var(--u2-font-mono)", fontSize: 11, fontWeight: 600, cursor: "pointer",
            }}>{t}</button>
          ))}
        </div>
      </div>
      <_BCC candles={candles} width={780} height={280} pair="BTC/USDT" interval="1H" />
    </div>
  );
}

function _BotConsensusPanel() {
  const agents = [
    { name: "Momentum",  vote: "LONG",  weight: 82 },
    { name: "Elliott",   vote: "LONG",  weight: 71 },
    { name: "SMC",       vote: "LONG",  weight: 68 },
    { name: "Volume",    vote: "HOLD",  weight: 45 },
    { name: "Sentiment", vote: "LONG",  weight: 77 },
    { name: "Regime",    vote: "LONG",  weight: 62 },
    { name: "Liquidity", vote: "SHORT", weight: 38 },
    { name: "OnChain",   vote: "LONG",  weight: 64 },
  ];
  return <_BCV agents={agents} decision="LONG" confidence={72} />;
}

function _BotEquityCurve() {
  const pts = React.useMemo(() => {
    const out = []; let v = 10000;
    for (let i = 0; i < 90; i++) { v += (Math.random() - 0.3) * 120; out.push(v); }
    return out;
  }, []);
  return (
    <div style={{ padding: 20, borderRadius: 16, background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.06)" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 12 }}>
        <div>
          <div style={{ fontFamily: "var(--u2-font-display)", fontWeight: 600, color: "#fff", fontSize: 15 }}>Equity curve</div>
          <div style={{ color: "#64748b", fontSize: 11, fontFamily: "var(--u2-font-mono)", marginTop: 4 }}>Since inception · 90d</div>
        </div>
        <div style={{ textAlign: "right" }}>
          <div style={{ fontFamily: "var(--u2-font-display)", fontSize: 22, color: "#00ff88", fontWeight: 700 }}>+18.4%</div>
          <div style={{ color: "#64748b", fontSize: 11, fontFamily: "var(--u2-font-mono)" }}>+$1,842.30</div>
        </div>
      </div>
      <_BSp data={pts} width={440} height={110} color="#00ff88" />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 10, marginTop: 14, paddingTop: 14, borderTop: "1px solid rgba(255,255,255,0.05)" }}>
        {[
          ["Sharpe", "3.2"], ["Sortino", "4.1"], ["Win rate", "71.4%"], ["Profit factor", "2.3"],
        ].map(([k, v]) => (
          <div key={k}>
            <div style={{ color: "#64748b", fontSize: 10, fontFamily: "var(--u2-font-mono)", textTransform: "uppercase", letterSpacing: "0.1em" }}>{k}</div>
            <div style={{ color: "#fff", fontFamily: "var(--u2-font-mono)", fontSize: 16, fontWeight: 600, marginTop: 2 }}>{v}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

function _BotTradeLog() {
  const rows = [
    { t: "14:32:18", k: "ENTRY", side: "LONG",  sym: "BTC/USDT", px: "67,120.50", sz: "0.32", note: "Elliott wave 3 + SMC OB" },
    { t: "14:21:02", k: "SIGNAL",side: "LONG",  sym: "BTC/USDT", px: "67,080.20", sz: "—",    note: "Consensus 72% · 5/8 LONG" },
    { t: "13:58:45", k: "EXIT", side: "LONG",  sym: "BTC/USDT", px: "66,980.00", sz: "0.28", note: "TP hit · +$124.80" },
    { t: "13:44:11", k: "ENTRY", side: "LONG",  sym: "BTC/USDT", px: "66,530.00", sz: "0.28", note: "FVG retest" },
    { t: "13:21:05", k: "SKIP",  side: "—",     sym: "BTC/USDT", px: "66,210.00", sz: "—",    note: "Confidence 48% · below threshold" },
    { t: "12:48:22", k: "EXIT", side: "SHORT", sym: "BTC/USDT", px: "66,100.00", sz: "0.15", note: "SL hit · -$22.40" },
  ];
  const kColor = { ENTRY: "#00f0ff", EXIT: "#94a3b8", SIGNAL: "#a855f7", SKIP: "#64748b" };
  const sColor = { LONG: "#00ff88", SHORT: "#ff3366" };
  return (
    <div style={{ borderRadius: 16, background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.06)", overflow: "hidden" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "16px 20px", borderBottom: "1px solid rgba(255,255,255,0.05)" }}>
        <div style={{ fontFamily: "var(--u2-font-display)", fontWeight: 600, color: "#fff", fontSize: 15 }}>Trade log</div>
        <_BB variant="ghost" size="sm" leading="Download">Export</_BB>
      </div>
      <div style={{ fontFamily: "var(--u2-font-mono)", fontSize: 12 }}>
        {rows.map((r, i) => (
          <div key={i} style={{
            display: "grid", gridTemplateColumns: "80px 70px 60px 110px 100px 60px 1fr",
            alignItems: "center", padding: "10px 20px",
            borderBottom: i < rows.length - 1 ? "1px solid rgba(255,255,255,0.04)" : "none",
            color: "#94a3b8",
          }}>
            <span style={{ color: "#64748b" }}>{r.t}</span>
            <span style={{ color: kColor[r.k], fontWeight: 600, letterSpacing: "0.04em" }}>{r.k}</span>
            <span style={{ color: r.side === "—" ? "#475569" : sColor[r.side], fontWeight: 600 }}>{r.side}</span>
            <span style={{ color: "#fff" }}>{r.sym}</span>
            <span style={{ color: "#fff", textAlign: "right" }}>{r.px}</span>
            <span style={{ color: "#94a3b8", textAlign: "right" }}>{r.sz}</span>
            <span style={{ color: "#64748b", paddingLeft: 16 }}>{r.note}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function _BotConfigPanel() {
  const [ag, setAg] = React.useState({ Momentum: true, Elliott: true, SMC: true, Volume: true, Sentiment: true, Regime: false, Liquidity: true, OnChain: true });
  const [threshold, setThreshold] = React.useState(65);
  const [lev, setLev] = React.useState(5);
  const [autoCompound, setAutoCompound] = React.useState(true);
  return (
    <div style={{ padding: 20, borderRadius: 16, background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.06)" }}>
      <div style={{ fontFamily: "var(--u2-font-display)", fontWeight: 600, color: "#fff", fontSize: 15, marginBottom: 18 }}>Configuration</div>

      <div style={{ marginBottom: 22 }}>
        <div style={{ color: "#64748b", fontSize: 10, fontFamily: "var(--u2-font-mono)", textTransform: "uppercase", letterSpacing: "0.1em", marginBottom: 10 }}>Enabled agents · {Object.values(ag).filter(Boolean).length} / 8</div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
          {Object.entries(ag).map(([k, v]) => (
            <label key={k} style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 10px", borderRadius: 8, background: v ? "rgba(0,240,255,0.04)" : "rgba(255,255,255,0.02)", border: v ? "1px solid rgba(0,240,255,0.18)" : "1px solid rgba(255,255,255,0.04)", cursor: "pointer" }}>
              <_BSw checked={v} onChange={(nv) => setAg((s) => ({ ...s, [k]: nv }))} size="sm" />
              <span style={{ color: v ? "#fff" : "#64748b", fontSize: 13, fontWeight: 500 }}>{k}</span>
            </label>
          ))}
        </div>
      </div>

      <div style={{ marginBottom: 22 }}>
        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
          <span style={{ color: "#64748b", fontSize: 10, fontFamily: "var(--u2-font-mono)", textTransform: "uppercase", letterSpacing: "0.1em" }}>Consensus threshold</span>
          <span style={{ color: "#00f0ff", fontFamily: "var(--u2-font-mono)", fontSize: 13, fontWeight: 600 }}>{threshold}%</span>
        </div>
        <_BSl value={threshold} onChange={setThreshold} min={30} max={95} />
        <div style={{ color: "#475569", fontSize: 11, marginTop: 4 }}>Trades execute only above this weighted confidence.</div>
      </div>

      <div style={{ marginBottom: 22 }}>
        <div style={{ color: "#64748b", fontSize: 10, fontFamily: "var(--u2-font-mono)", textTransform: "uppercase", letterSpacing: "0.1em", marginBottom: 10 }}>Leverage</div>
        <_BLS value={lev} onChange={setLev} max={20} />
      </div>

      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "10px 12px", borderRadius: 10, background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.05)" }}>
        <div>
          <div style={{ color: "#fff", fontSize: 13, fontWeight: 600 }}>Auto-compound profits</div>
          <div style={{ color: "#64748b", fontSize: 11, marginTop: 2 }}>Reinvest P&L into position sizing</div>
        </div>
        <_BSw checked={autoCompound} onChange={setAutoCompound} />
      </div>
    </div>
  );
}

function _BotRiskPanel() {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <div style={{ padding: 20, borderRadius: 16, background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.06)", display: "flex", flexDirection: "column", alignItems: "center" }}>
        <div style={{ alignSelf: "flex-start", fontFamily: "var(--u2-font-display)", fontWeight: 600, color: "#fff", fontSize: 15, marginBottom: 12 }}>Bot risk</div>
        <_BRG value={42} label="Current" size={150} />
      </div>
      <_BDD current={-3.2} max={-8.7} limit={-20} />
    </div>
  );
}

function BotPage() {
  const [running, setRunning] = React.useState(true);
  const [killed, setKilled] = React.useState(false);

  return (
    <div style={{ minHeight: "100vh", background: "#000", color: "#f8fafc" }}>
      <_BotTopbar running={running} onToggle={() => setRunning(!running)} onKill={() => setKilled(true)} />
      <main style={{ padding: 24, maxWidth: 1600, margin: "0 auto" }}>
        {killed && (
          <div style={{ marginBottom: 20 }}>
            <_BKS reason="Manual kill engaged by operator" triggeredAt="just now" trader="alex.chen" onDismiss={() => setKilled(false)} />
          </div>
        )}

        <_BotStatusStrip />

        <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: 16, marginBottom: 16 }}>
          <_BotChartPanel />
          <_BotConsensusPanel />
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1.2fr 1fr 1fr", gap: 16, marginBottom: 16 }}>
          <_BotEquityCurve />
          <_BotConfigPanel />
          <_BotRiskPanel />
        </div>

        <_BotTradeLog />
      </main>
    </div>
  );
}
window.BotPage = BotPage;
