/* ══════════════════════════════════════════════════════════════════
   Phase 3 · Screens 01–04
   01 /signals · 02 /analysis · 03 /backtest · 04 /strategies
   ══════════════════════════════════════════════════════════════════ */
const { useState: _usA, useEffect: _ueA } = React;
const {
  Button, IconButton, Badge, Pill, Chip,
  TextInput, Select, Slider, Switch,
  Modal, Drawer, Tabs, Table,
  StatCard, Sparkline, EmptyState,
  Card, Skeleton, Tag, DateRange,
  Icon, PlatformNav, MobileTopBar,
  u2tokens: _t,
} = window;
const { SignalCard, ConfidenceGauge, ConsensusViewer, CandleChart } = window;

/* ── shared mock data ─────────────────────────────────────────── */
const _SIGNALS = [
  { id:1, symbol:"BTC/USDT", direction:"LONG",  confidence:84, timeframe:"4H", exchange:"binance",
    agents:[{name:"Trend",vote:"LONG"},{name:"Momentum",vote:"LONG"},{name:"Volume",vote:"LONG"},{name:"Pattern",vote:"LONG"},{name:"Sentiment",vote:"LONG"},{name:"Macro",vote:"HOLD"},{name:"ML-A",vote:"LONG"},{name:"ML-B",vote:"SHORT"}],
    entry:"67,420", tp:"71,500", sl:"65,800", rr:"2.5", ts:"3m ago" },
  { id:2, symbol:"ETH/USDT", direction:"LONG",  confidence:71, timeframe:"1H", exchange:"bybit",
    agents:[{name:"Trend",vote:"LONG"},{name:"Momentum",vote:"LONG"},{name:"Volume",vote:"HOLD"},{name:"Pattern",vote:"LONG"},{name:"Sentiment",vote:"HOLD"},{name:"Macro",vote:"LONG"},{name:"ML-A",vote:"LONG"},{name:"ML-B",vote:"HOLD"}],
    entry:"3,512", tp:"3,750", sl:"3,380", rr:"1.8", ts:"7m ago" },
  { id:3, symbol:"SOL/USDT", direction:"SHORT", confidence:65, timeframe:"15m", exchange:"okx",
    agents:[{name:"Trend",vote:"SHORT"},{name:"Momentum",vote:"SHORT"},{name:"Volume",vote:"SHORT"},{name:"Pattern",vote:"HOLD"},{name:"Sentiment",vote:"SHORT"},{name:"Macro",vote:"HOLD"},{name:"ML-A",vote:"SHORT"},{name:"ML-B",vote:"LONG"}],
    entry:"148.20", tp:"138.50", sl:"153.40", rr:"1.9", ts:"12m ago" },
  { id:4, symbol:"BNB/USDT", direction:"LONG",  confidence:79, timeframe:"4H", exchange:"binance",
    agents:[{name:"Trend",vote:"LONG"},{name:"Momentum",vote:"LONG"},{name:"Volume",vote:"LONG"},{name:"Pattern",vote:"LONG"},{name:"Sentiment",vote:"HOLD"},{name:"Macro",vote:"LONG"},{name:"ML-A",vote:"LONG"},{name:"ML-B",vote:"HOLD"}],
    entry:"598.40", tp:"635.00", sl:"581.00", rr:"2.1", ts:"18m ago" },
  { id:5, symbol:"AVAX/USDT",direction:"SHORT", confidence:58, timeframe:"1H", exchange:"kraken",
    agents:[{name:"Trend",vote:"SHORT"},{name:"Momentum",vote:"HOLD"},{name:"Volume",vote:"SHORT"},{name:"Pattern",vote:"SHORT"},{name:"Sentiment",vote:"SHORT"},{name:"Macro",vote:"HOLD"},{name:"ML-A",vote:"HOLD"},{name:"ML-B",vote:"SHORT"}],
    entry:"34.82", tp:"31.50", sl:"36.20", rr:"2.4", ts:"24m ago" },
  { id:6, symbol:"ADA/USDT", direction:"LONG",  confidence:62, timeframe:"1D", exchange:"binance",
    agents:[{name:"Trend",vote:"LONG"},{name:"Momentum",vote:"HOLD"},{name:"Volume",vote:"LONG"},{name:"Pattern",vote:"LONG"},{name:"Sentiment",vote:"HOLD"},{name:"Macro",vote:"LONG"},{name:"ML-A",vote:"LONG"},{name:"ML-B",vote:"HOLD"}],
    entry:"0.4820", tp:"0.5200", sl:"0.4620", rr:"1.9", ts:"31m ago" },
];

const _SYMS   = ["BTC","ETH","SOL","BNB","ADA","AVAX"];
const _TFS    = ["1m","5m","15m","1h","4h","1d"];

function _cell(si, ti) {
  const n = ((si * 7 + ti * 13 + 5) * 31) % 100;
  const dir = n < 38 ? "LONG" : n < 58 ? "HOLD" : "SHORT";
  return { dir, conf: 42 + (n % 55) };
}

const _MATRIX = _SYMS.map(function(sym, si) {
  return { sym, cells: _TFS.map(function(tf, ti) { return Object.assign({ tf }, _cell(si, ti)); }) };
});

function _genCandles(base, n) {
  base = base || 1000; n = n || 48;
  var p = base;
  return Array.from({ length: n }, function(_, i) {
    var o = p * (1 + (Math.sin(i * 0.3) * 0.012 + (Math.random() - 0.5) * 0.018));
    var c = o * (1 + (Math.random() - 0.5) * 0.022);
    var h = Math.max(o, c) * (1 + Math.random() * 0.007);
    var l = Math.min(o, c) * (1 - Math.random() * 0.007);
    p = c;
    return { o: o, h: h, l: l, c: c, v: 400 + Math.random() * 900 };
  });
}

const _STRAT_OPTS = [
  { value:"momentum", label:"Momentum Breakout" },
  { value:"mean_rev", label:"Mean Reversion" },
  { value:"trend",    label:"Trend Following" },
  { value:"scalp",    label:"Scalp + TP/SL" },
];

const _BT_TRADES = Array.from({ length: 22 }, function(_, i) {
  var pos = Math.random() > 0.34;
  var pnl = pos ? +(Math.random() * 1400 + 90).toFixed(2) : -(Math.random() * 650 + 55).toFixed(2);
  return { id: i+1, symbol: _SYMS[i % 6] + "/USDT", side: Math.random() > 0.5 ? "LONG" : "SHORT",
    entry: +(50000 + Math.random() * 22000).toFixed(2),
    exit:  +(50000 + Math.random() * 22000).toFixed(2),
    pnl: pnl, duration: (Math.floor(Math.random()*48))+"h "+(Math.floor(Math.random()*60))+"m",
    date: "Apr "+(15 + (i % 13))+", 2026" };
});

const _STRATEGIES = [
  { id:1, name:"BTC Momentum Pro",   type:"Momentum", lastRun:"Apr 28, 2026", status:"Deployed",   perf:"+38.2%", pos:true,  desc:"Breakout strategy on 4H candles with ATR trailing stops and agent consensus gating." },
  { id:2, name:"ETH Mean Rev v2",    type:"Mean Rev",  lastRun:"Apr 27, 2026", status:"Backtested", perf:"+22.1%", pos:true,  desc:"Bollinger band mean reversion on 1H ETH/USDT with volume confirmation filter." },
  { id:3, name:"SOL Scalper",        type:"Scalp",     lastRun:"Apr 20, 2026", status:"Draft",      perf:"—",      pos:null,  desc:"High-frequency 5m scalp strategy under active development. Not yet validated." },
  { id:4, name:"Multi-Asset Trend",  type:"Trend",     lastRun:"Apr 15, 2026", status:"Archived",   perf:"-4.5%",  pos:false, desc:"Cross-asset trend following on 1D signals. Archived after underperformance review." },
];

const _STATUS_MAP = {
  Deployed:   { bg:"rgba(0,255,136,0.1)",    fg:"#00ff88", bd:"rgba(0,255,136,0.25)" },
  Backtested: { bg:"rgba(0,240,255,0.1)",    fg:"#00f0ff", bd:"rgba(0,240,255,0.25)" },
  Draft:      { bg:"rgba(255,170,0,0.1)",    fg:"#ffaa00", bd:"rgba(255,170,0,0.25)" },
  Archived:   { bg:"rgba(148,163,184,0.08)", fg:"#64748b", bd:"rgba(148,163,184,0.18)" },
};

const _CONSENSUS_AGENTS = [
  { name:"Trend",     vote:"LONG",  weight:88 },
  { name:"Momentum",  vote:"LONG",  weight:74 },
  { name:"Volume",    vote:"HOLD",  weight:55 },
  { name:"Pattern",   vote:"LONG",  weight:81 },
  { name:"Sentiment", vote:"LONG",  weight:67 },
  { name:"Macro",     vote:"HOLD",  weight:42 },
  { name:"ML-A",      vote:"LONG",  weight:92 },
  { name:"ML-B",      vote:"SHORT", weight:38 },
];

/* ── direction badge helper ───────────────────────────────────── */
function DirBadge({ dir }) {
  var isLong = dir === "LONG";
  return (
    <span style={{
      display:"inline-flex", alignItems:"center", gap:3,
      padding:"3px 8px", borderRadius:4,
      background: isLong ? "rgba(0,255,136,0.12)" : "rgba(255,51,102,0.12)",
      color: isLong ? _t.green : _t.red,
      fontSize:10, fontWeight:700, fontFamily:"var(--u2-font-mono)", letterSpacing:"0.08em",
    }}>
      <Icon name={isLong ? "ArrowUp" : "ArrowDown"} size={10} strokeWidth={3} />
      {dir}
    </span>
  );
}

/* ══════════════════════════════════════════════════════════════════
   01 · /signals
   ══════════════════════════════════════════════════════════════════ */
function SignalsScreen({ mobile, onNav }) {
  const [exchange, setExchange] = _usA("all");
  const [tf, setTf]             = _usA("all");
  const [dir, setDir]           = _usA("all");
  const [minConf, setMinConf]   = _usA(50);

  const filtered = _SIGNALS.filter(function(s) {
    return (exchange === "all" || s.exchange === exchange)
        && (tf       === "all" || s.timeframe === tf)
        && (dir      === "all" || s.direction === dir)
        && s.confidence >= minConf;
  });

  return (
    <div style={{ display:"flex", minHeight:"100vh", background:"#000" }}>
      {!mobile && <PlatformNav active="signals" onNav={onNav} />}
      <div style={{ flex:1, display:"flex", flexDirection:"column", minWidth:0 }}>
        {mobile && <MobileTopBar title="Signals" active="signals" onNav={onNav} />}
        <main style={{ flex:1, overflowY:"auto", padding: mobile ? "16px" : "28px 32px" }}>

          {/* Header */}
          <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:20 }}>
            <div>
              <h1 style={{ fontFamily:"var(--u2-font-display)", fontWeight:700, fontSize: mobile ? 20 : 26, color:"#fff", margin:0, letterSpacing:"-0.02em" }}>Live Signals</h1>
              <div style={{ color:_t.textMuted, fontSize:12, fontFamily:"var(--u2-font-mono)", marginTop:3 }}>
                <span style={{ color:_t.green, marginRight:5 }}>●</span>{filtered.length} active · refreshes every 30s
              </div>
            </div>
            <div style={{ display:"flex", gap:8 }}>
              <Button variant="secondary" size="sm" leading="RefreshCw">Refresh</Button>
              {!mobile && <Button variant="primary" size="sm" leading="Bell">Subscribe</Button>}
            </div>
          </div>

          {/* Filter bar */}
          <div style={{ display:"flex", flexWrap:"wrap", gap:10, padding:"14px 16px", background:"rgba(255,255,255,0.02)", border:"1px solid rgba(255,255,255,0.06)", borderRadius:12, marginBottom:20 }}>
            <Select value={exchange} onChange={setExchange} style={{ width: mobile ? "100%" : 160 }}
              options={[{value:"all",label:"All Exchanges"},{value:"binance",label:"Binance"},{value:"bybit",label:"Bybit"},{value:"okx",label:"OKX"},{value:"kraken",label:"Kraken"}]}
              placeholder="Exchange" />
            <Select value={tf} onChange={setTf} style={{ width: mobile ? "calc(50% - 5px)" : 140 }}
              options={[{value:"all",label:"All TF"},{value:"1m",label:"1m"},{value:"5m",label:"5m"},{value:"15m",label:"15m"},{value:"1H",label:"1H"},{value:"4H",label:"4H"},{value:"1D",label:"1D"}]}
              placeholder="Timeframe" />
            <Select value={dir} onChange={setDir} style={{ width: mobile ? "calc(50% - 5px)" : 140 }}
              options={[{value:"all",label:"All Directions"},{value:"LONG",label:"LONG"},{value:"SHORT",label:"SHORT"}]}
              placeholder="Direction" />
            {!mobile && (
              <div style={{ flex:1, minWidth:200 }}>
                <Slider value={minConf} onChange={setMinConf} min={0} max={100} color={_t.cyan} label="Min Confidence" suffix="%" />
              </div>
            )}
            {mobile && (
              <div style={{ width:"100%" }}>
                <Slider value={minConf} onChange={setMinConf} min={0} max={100} color={_t.cyan} label="Min Confidence" suffix="%" />
              </div>
            )}
          </div>

          {/* Content */}
          {filtered.length === 0 ? (
            <EmptyState icon="SlidersHorizontal" title="No signals match your filters"
              description="Try widening the exchange, timeframe, direction filters or lowering the minimum confidence."
              action={<Button variant="secondary" size="sm" onClick={function() { setExchange("all"); setTf("all"); setDir("all"); setMinConf(0); }}>Reset filters</Button>} />
          ) : mobile ? (
            <div style={{ display:"flex", flexDirection:"column", gap:12 }}>
              {filtered.map(function(s) {
                return <SignalCard key={s.id} symbol={s.symbol} direction={s.direction} confidence={s.confidence}
                  timeframe={s.timeframe} agents={s.agents} entry={s.entry} target={s.tp} stop={s.sl} ts={s.ts} />;
              })}
            </div>
          ) : (
            <div style={{ overflowX:"auto", borderRadius:12, border:"1px solid rgba(255,255,255,0.06)", background:"rgba(255,255,255,0.015)" }}>
              <table style={{ width:"100%", borderCollapse:"collapse", fontSize:13 }}>
                <thead>
                  <tr style={{ background:"rgba(15,23,42,0.9)" }}>
                    {["Symbol","Direction","Confidence","Agent Votes","Entry","TP","SL","R:R","When"].map(function(h) {
                      return <th key={h} style={{ padding:"10px 14px", textAlign:"left", color:_t.textMuted, fontWeight:500, fontSize:11, textTransform:"uppercase", letterSpacing:"0.08em", fontFamily:"var(--u2-font-mono)", borderBottom:"1px solid rgba(255,255,255,0.06)", whiteSpace:"nowrap" }}>{h}</th>;
                    })}
                  </tr>
                </thead>
                <tbody>
                  {filtered.map(function(s, i) {
                    return (
                      <tr key={s.id}
                        style={{ borderBottom: i === filtered.length - 1 ? "none" : "1px solid rgba(255,255,255,0.04)", transition:"background 100ms" }}
                        onMouseEnter={function(e) { e.currentTarget.style.background = "rgba(0,240,255,0.03)"; }}
                        onMouseLeave={function(e) { e.currentTarget.style.background = "transparent"; }}>
                        <td style={{ padding:"12px 14px", fontFamily:"var(--u2-font-display)", fontWeight:700, color:"#fff" }}>{s.symbol}</td>
                        <td style={{ padding:"12px 14px" }}><DirBadge dir={s.direction} /></td>
                        <td style={{ padding:"12px 14px" }}><ConfidenceGauge value={s.confidence} size={42} /></td>
                        <td style={{ padding:"12px 14px" }}>
                          <div style={{ display:"flex", flexWrap:"wrap", gap:3, maxWidth:210 }}>
                            {s.agents.map(function(a, ai) {
                              return (
                                <span key={ai} style={{ fontSize:9, padding:"1px 5px", borderRadius:3, fontFamily:"var(--u2-font-mono)", fontWeight:700,
                                  background: a.vote==="LONG" ? "rgba(0,255,136,0.1)" : a.vote==="SHORT" ? "rgba(255,51,102,0.1)" : "rgba(148,163,184,0.08)",
                                  color: a.vote==="LONG" ? _t.green : a.vote==="SHORT" ? _t.red : _t.textMuted }}>
                                  {a.name}
                                </span>
                              );
                            })}
                          </div>
                        </td>
                        <td style={{ padding:"12px 14px", fontFamily:"var(--u2-font-mono)", fontVariantNumeric:"tabular-nums", color:"#fff" }}>{s.entry}</td>
                        <td style={{ padding:"12px 14px", fontFamily:"var(--u2-font-mono)", fontVariantNumeric:"tabular-nums", color:_t.green }}>{s.tp}</td>
                        <td style={{ padding:"12px 14px", fontFamily:"var(--u2-font-mono)", fontVariantNumeric:"tabular-nums", color:_t.red }}>{s.sl}</td>
                        <td style={{ padding:"12px 14px", fontFamily:"var(--u2-font-mono)", fontVariantNumeric:"tabular-nums", color:_t.cyan, fontWeight:600 }}>{s.rr}:1</td>
                        <td style={{ padding:"12px 14px", color:_t.textMuted, fontFamily:"var(--u2-font-mono)", fontSize:11 }}>{s.ts}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════════
   02 · /analysis
   ══════════════════════════════════════════════════════════════════ */
function AnalysisScreen({ mobile, onNav }) {
  const [sel, setSel]         = _usA(null);
  const [drawerOpen, setDraw] = _usA(false);

  function cellBg(dir, conf) {
    if (dir === "LONG")  return "rgba(0,255,136," + (0.07 + conf / 350) + ")";
    if (dir === "SHORT") return "rgba(255,51,102," + (0.07 + conf / 350) + ")";
    return "rgba(148,163,184,0.05)";
  }
  function cellBorder(dir) {
    if (dir === "LONG")  return "rgba(0,255,136,0.22)";
    if (dir === "SHORT") return "rgba(255,51,102,0.22)";
    return "rgba(148,163,184,0.1)";
  }

  function handleCell(sym, tf, cell) {
    setSel({ sym: sym, tf: tf, cell: cell });
    setDraw(true);
  }

  var detailDecision = sel ? (sel.cell.dir === "HOLD" ? "LONG" : sel.cell.dir) : "LONG";
  var detailConf     = sel ? sel.cell.conf : 72;

  var detailPanel = (
    <div>
      <CandleChart candles={_genCandles(sel ? (sel.sym === "BTC" ? 67000 : sel.sym === "ETH" ? 3500 : 150) : 1000)} width={mobile ? 335 : 470} height={mobile ? 180 : 220} pair={(sel ? sel.sym : "BTC") + "/USDT"} interval={sel ? sel.tf : "4h"} />
      <div style={{ marginTop:16 }}>
        <ConsensusViewer agents={_CONSENSUS_AGENTS} decision={detailDecision} confidence={detailConf} />
      </div>
    </div>
  );

  return (
    <div style={{ display:"flex", minHeight:"100vh", background:"#000" }}>
      {!mobile && <PlatformNav active="analysis" onNav={onNav} />}
      <div style={{ flex:1, display:"flex", flexDirection:"column", minWidth:0 }}>
        {mobile && <MobileTopBar title="Analysis" active="analysis" onNav={onNav} />}
        <main style={{ flex:1, overflowY:"auto", padding: mobile ? "16px" : "28px 32px" }}>
          <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:20, flexWrap:"wrap", gap:10 }}>
            <div>
              <h1 style={{ fontFamily:"var(--u2-font-display)", fontWeight:700, fontSize: mobile ? 20 : 26, color:"#fff", margin:0 }}>Multi-Timeframe Matrix</h1>
              <div style={{ color:_t.textMuted, fontSize:12, marginTop:3 }}>Tap any cell for chart + agent breakdown</div>
            </div>
            <div style={{ display:"inline-flex", alignItems:"center", gap:14, padding:"6px 14px", borderRadius:8, background:"rgba(255,255,255,0.03)", border:"1px solid rgba(255,255,255,0.06)", fontSize:11, fontFamily:"var(--u2-font-mono)" }}>
              {[["LONG",_t.green,"rgba(0,255,136,0.2)"],["HOLD",_t.textMuted,"rgba(148,163,184,0.12)"],["SHORT",_t.red,"rgba(255,51,102,0.2)"]].map(function(x) {
                return (
                  <span key={x[0]} style={{ color:x[1], display:"flex", alignItems:"center", gap:5 }}>
                    <span style={{ width:10, height:10, borderRadius:3, background:x[2], display:"inline-block" }} />{x[0]}
                  </span>
                );
              })}
            </div>
          </div>

          <div style={{ overflowX:"auto" }}>
            <table style={{ borderCollapse:"separate", borderSpacing:4, minWidth: mobile ? 360 : 560 }}>
              <thead>
                <tr>
                  <th style={{ width: mobile ? 56 : 80, padding:"6px 8px", fontFamily:"var(--u2-font-mono)", fontSize:10, color:_t.textMuted, textAlign:"left", textTransform:"uppercase", letterSpacing:"0.1em" }}>Asset</th>
                  {_TFS.map(function(tf) {
                    return <th key={tf} style={{ padding:"6px 8px", fontFamily:"var(--u2-font-mono)", fontSize:10, color:_t.textMuted, textAlign:"center", textTransform:"uppercase", letterSpacing:"0.1em" }}>{tf}</th>;
                  })}
                </tr>
              </thead>
              <tbody>
                {_MATRIX.map(function(row) {
                  return (
                    <tr key={row.sym}>
                      <td style={{ padding:"4px 8px", fontFamily:"var(--u2-font-display)", fontWeight:700, color:"#fff", fontSize:14 }}>{row.sym}</td>
                      {row.cells.map(function(cell) {
                        return (
                          <td key={cell.tf} style={{ padding:2 }}>
                            <button onClick={function() { handleCell(row.sym, cell.tf, cell); }} style={{
                              display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center",
                              width: mobile ? 48 : 74, height: mobile ? 44 : 54,
                              background: cellBg(cell.dir, cell.conf),
                              border: "1px solid " + cellBorder(cell.dir),
                              borderRadius:8, cursor:"pointer", gap:2, transition:"all 150ms",
                            }}
                            onMouseEnter={function(e) { e.currentTarget.style.transform = "scale(1.06)"; }}
                            onMouseLeave={function(e) { e.currentTarget.style.transform = "scale(1)"; }}>
                              <span style={{ fontSize:9, fontWeight:700, fontFamily:"var(--u2-font-mono)", letterSpacing:"0.04em",
                                color: cell.dir==="LONG" ? _t.green : cell.dir==="SHORT" ? _t.red : _t.textMuted }}>
                                {cell.dir === "HOLD" ? "—" : cell.dir}
                              </span>
                              <span style={{ fontSize:9, color:_t.textMuted, fontFamily:"var(--u2-font-mono)" }}>{cell.conf}%</span>
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </main>
      </div>

      {/* Detail — Drawer on desktop, bottom sheet on mobile */}
      {sel && !mobile && (
        <Drawer open={drawerOpen} onClose={function() { setDraw(false); }} title={sel.sym + " / " + sel.tf + " · Analysis"} width={530}>
          {detailPanel}
        </Drawer>
      )}
      {sel && mobile && drawerOpen && (
        <div style={{ position:"fixed", inset:0, zIndex:50, background:"rgba(0,0,0,0.7)" }} onClick={function() { setDraw(false); }}>
          <div onClick={function(e) { e.stopPropagation(); }} style={{ position:"absolute", bottom:0, left:0, right:0, background:"rgba(10,10,26,0.98)", backdropFilter:"blur(20px)", borderRadius:"18px 18px 0 0", padding:20, maxHeight:"88vh", overflowY:"auto" }}>
            <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:14 }}>
              <div style={{ fontFamily:"var(--u2-font-display)", fontWeight:700, color:"#fff" }}>{sel.sym} · {sel.tf}</div>
              <IconButton name="X" onClick={function() { setDraw(false); }} />
            </div>
            {detailPanel}
          </div>
        </div>
      )}
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════════
   03 · /backtest
   ══════════════════════════════════════════════════════════════════ */
function BacktestScreen({ mobile, onNav }) {
  const [strategy, setStrategy] = _usA("");
  const [running, setRunning]   = _usA(false);
  const [results, setResults]   = _usA(false);

  function runBacktest() {
    if (!strategy) return;
    setRunning(true);
    setResults(false);
    setTimeout(function() { setRunning(false); setResults(true); }, 2400);
  }

  var eqCurve = Array.from({ length: 60 }, function(_, i) {
    return 10000 + Math.sin(i * 0.22) * 900 + i * 130 + Math.random() * 180;
  });

  var btStats = [
    { label:"Sharpe Ratio",   value:"2.14",   icon:"TrendingUp",    pos:true },
    { label:"Sortino Ratio",  value:"3.07",   icon:"TrendingUp",    pos:true },
    { label:"Max Drawdown",   value:"-8.3%",  icon:"TrendingDown",  pos:false },
    { label:"Win Rate",       value:"67.4%",  icon:"CheckCircle2",  pos:true },
    { label:"Profit Factor",  value:"2.38",   icon:"Zap",           pos:true },
    { label:"Total Trades",   value:"247",    icon:"BarChart3",     pos:null },
    { label:"Avg Duration",   value:"4.2h",   icon:"Clock",         pos:null },
    { label:"Net Return",     value:"+38.2%", icon:"DollarSign",    pos:true },
  ];

  var tradeColumns = [
    { key:"id",       label:"#",        width:40,  mono:true },
    { key:"symbol",   label:"Symbol" },
    { key:"side",     label:"Side",     render:function(r) {
      return <span style={{ fontSize:10, fontWeight:700, fontFamily:"var(--u2-font-mono)", padding:"2px 6px", borderRadius:4, background: r.side==="LONG" ? "rgba(0,255,136,0.1)" : "rgba(255,51,102,0.1)", color: r.side==="LONG" ? _t.green : _t.red }}>{r.side}</span>;
    }},
    { key:"entry",    label:"Entry",    mono:true, align:"right" },
    { key:"exit",     label:"Exit",     mono:true, align:"right" },
    { key:"pnl",      label:"P&L",      mono:true, align:"right", render:function(r) {
      return <span style={{ color: r.pnl >= 0 ? _t.green : _t.red, fontFamily:"var(--u2-font-mono)", fontVariantNumeric:"tabular-nums" }}>{r.pnl >= 0 ? "+" : ""}${Math.abs(r.pnl).toFixed(2)}</span>;
    }},
    { key:"duration", label:"Duration", mono:true },
    { key:"date",     label:"Date",     mono:true },
  ];

  return (
    <div style={{ display:"flex", minHeight:"100vh", background:"#000" }}>
      {!mobile && <PlatformNav active="backtest" onNav={onNav} />}
      <div style={{ flex:1, display:"flex", flexDirection:"column", minWidth:0 }}>
        {mobile && <MobileTopBar title="Backtest" active="backtest" onNav={onNav} />}
        <main style={{ flex:1, overflowY:"auto", padding: mobile ? "16px" : "28px 32px" }}>
          <h1 style={{ fontFamily:"var(--u2-font-display)", fontWeight:700, fontSize: mobile ? 20 : 26, color:"#fff", margin:"0 0 20px", letterSpacing:"-0.02em" }}>Strategy Backtester</h1>

          {/* Controls */}
          <Card style={{ marginBottom:20 }}>
            <div style={{ display:"flex", flexWrap:"wrap", gap:14, alignItems:"flex-end" }}>
              <div style={{ flex: mobile ? "1 1 100%" : "1 1 260px" }}>
                <Select label="Strategy" value={strategy} onChange={setStrategy} options={_STRAT_OPTS} placeholder="Choose a strategy…" />
              </div>
              {!mobile && (
                <div style={{ flex:"1 1 auto" }}>
                  <div style={{ fontSize:12, fontWeight:500, color:_t.textSecondary, marginBottom:6 }}>Date Range</div>
                  <DateRange active="30d" />
                </div>
              )}
              <Button variant="primary" size="md" leading={running ? undefined : "Play"} loading={running} onClick={runBacktest} disabled={!strategy || running}>
                {running ? "Running…" : "Run Backtest"}
              </Button>
            </div>
          </Card>

          {running && (
            <div style={{ display:"flex", flexDirection:"column", gap:14 }}>
              <Skeleton h={200} r={12} />
              <div style={{ display:"grid", gridTemplateColumns: mobile ? "repeat(2,1fr)" : "repeat(4,1fr)", gap:12 }}>
                {Array.from({ length: 8 }, function(_, i) { return <Skeleton key={i} h={88} r={12} />; })}
              </div>
              <Skeleton h={260} r={12} />
            </div>
          )}

          {!running && !results && (
            <EmptyState icon="FlaskConical" title="No backtest run yet"
              description="Select a strategy and date range, then click Run Backtest to see results."
              action={<Button variant="primary" size="sm" leading="Play" onClick={function() { setStrategy("momentum"); setTimeout(runBacktest, 60); }}>Try sample run</Button>} />
          )}

          {!running && results && (
            <React.Fragment>
              <Card title="Equity Curve" subtitle="Simulated portfolio value · 247 trades" style={{ marginBottom:20 }}>
                <div style={{ padding:"8px 0" }}>
                  <Sparkline data={eqCurve} color={_t.green} width={mobile ? 330 : 860} height={140} fill={true} />
                </div>
              </Card>
              <div style={{ display:"grid", gridTemplateColumns: mobile ? "repeat(2,1fr)" : "repeat(4,1fr)", gap:12, marginBottom:20 }}>
                {btStats.map(function(s) {
                  return (
                    <div key={s.label} style={{ padding:16, borderRadius:12, background:"rgba(255,255,255,0.03)", border:"1px solid rgba(255,255,255,0.06)" }}>
                      <div style={{ display:"flex", alignItems:"center", gap:5, color:_t.textMuted, fontSize:10, fontFamily:"var(--u2-font-mono)", textTransform:"uppercase", letterSpacing:"0.08em", marginBottom:8 }}>
                        <Icon name={s.icon} size={11} />{s.label}
                      </div>
                      <div style={{ fontFamily:"var(--u2-font-mono)", fontVariantNumeric:"tabular-nums", fontSize:22, fontWeight:600, color: s.pos === true ? _t.green : s.pos === false ? _t.red : "#fff" }}>{s.value}</div>
                    </div>
                  );
                })}
              </div>
              {!mobile && (
                <Card title="Trade Log" subtitle={_BT_TRADES.length + " trades · dense view"}>
                  <Table columns={tradeColumns} rows={_BT_TRADES} dense={true} striped={true} stickyHeader={true} />
                </Card>
              )}
              {mobile && (
                <Card title="Recent Trades">
                  <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
                    {_BT_TRADES.slice(0,6).map(function(tr) {
                      return (
                        <div key={tr.id} style={{ display:"flex", justifyContent:"space-between", alignItems:"center", padding:"10px 12px", borderRadius:8, background:"rgba(255,255,255,0.02)", border:"1px solid rgba(255,255,255,0.06)" }}>
                          <div>
                            <div style={{ fontWeight:600, color:"#fff", fontSize:13 }}>{tr.symbol}</div>
                            <div style={{ fontSize:11, color:_t.textMuted, fontFamily:"var(--u2-font-mono)" }}>{tr.date}</div>
                          </div>
                          <span style={{ color: tr.pnl >= 0 ? _t.green : _t.red, fontFamily:"var(--u2-font-mono)", fontVariantNumeric:"tabular-nums", fontWeight:600 }}>
                            {tr.pnl >= 0 ? "+" : ""}${Math.abs(tr.pnl).toFixed(2)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </Card>
              )}
            </React.Fragment>
          )}
        </main>
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════════
   04 · /strategies
   ══════════════════════════════════════════════════════════════════ */
function StrategiesScreen({ mobile, onNav }) {
  const [modalOpen, setModal]   = _usA(false);
  const [prompt, setPrompt]     = _usA("");
  const [stratName, setStratName] = _usA("");
  const [agentCfg, setAgentCfg] = _usA({ trend:true, momentum:true, volume:false, sentiment:false, ml:true, macro:false });

  return (
    <div style={{ display:"flex", minHeight:"100vh", background:"#000" }}>
      {!mobile && <PlatformNav active="strategies" onNav={onNav} />}
      <div style={{ flex:1, display:"flex", flexDirection:"column", minWidth:0 }}>
        {mobile && <MobileTopBar title="Strategies" active="strategies" onNav={onNav} />}
        <main style={{ flex:1, overflowY:"auto", padding: mobile ? "16px" : "28px 32px" }}>
          <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:20 }}>
            <div>
              <h1 style={{ fontFamily:"var(--u2-font-display)", fontWeight:700, fontSize: mobile ? 20 : 26, color:"#fff", margin:0 }}>Strategies</h1>
              <div style={{ color:_t.textMuted, fontSize:12, marginTop:3 }}>4 strategies · 1 deployed</div>
            </div>
            <Button variant="primary" size={mobile ? "sm" : "md"} leading="Plus" onClick={function() { setModal(true); }}>New Strategy</Button>
          </div>

          <div style={{ display:"grid", gridTemplateColumns: mobile ? "1fr" : "repeat(2,1fr)", gap:16 }}>
            {_STRATEGIES.map(function(s) {
              var sc = _STATUS_MAP[s.status];
              return (
                <div key={s.id} style={{ padding:20, borderRadius:14, background:"rgba(255,255,255,0.03)", border:"1px solid rgba(255,255,255,0.07)", transition:"border-color 200ms" }}
                  onMouseEnter={function(e) { e.currentTarget.style.borderColor = "rgba(255,255,255,0.14)"; }}
                  onMouseLeave={function(e) { e.currentTarget.style.borderColor = "rgba(255,255,255,0.07)"; }}>
                  <div style={{ display:"flex", alignItems:"flex-start", justifyContent:"space-between", marginBottom:10, gap:10 }}>
                    <div style={{ flex:1, minWidth:0 }}>
                      <div style={{ fontFamily:"var(--u2-font-display)", fontWeight:700, color:"#fff", fontSize:16, marginBottom:6 }}>{s.name}</div>
                      <div style={{ display:"flex", flexWrap:"wrap", gap:6 }}>
                        <Tag color={_t.purple}>{s.type}</Tag>
                        <span style={{ display:"inline-flex", alignItems:"center", padding:"2px 8px", borderRadius:999, background:sc.bg, color:sc.fg, border:"1px solid "+sc.bd, fontSize:10, fontWeight:700, fontFamily:"var(--u2-font-mono)" }}>{s.status}</span>
                      </div>
                    </div>
                    {s.pos !== null && s.perf !== "—" && (
                      <div style={{ fontFamily:"var(--u2-font-mono)", fontVariantNumeric:"tabular-nums", fontSize:18, fontWeight:700, color: s.pos ? _t.green : _t.red, flexShrink:0 }}>{s.perf}</div>
                    )}
                  </div>
                  <div style={{ fontSize:12, color:_t.textSecondary, marginBottom:14, lineHeight:1.55 }}>{s.desc}</div>
                  <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", flexWrap:"wrap", gap:8 }}>
                    <div style={{ fontSize:11, color:_t.textMuted, fontFamily:"var(--u2-font-mono)" }}>Last run: {s.lastRun}</div>
                    <div style={{ display:"flex", gap:6 }}>
                      <Button variant="ghost" size="xs" leading="Copy">Fork</Button>
                      {s.status !== "Archived" && (
                        <Button variant={s.status === "Deployed" ? "danger" : "secondary"} size="xs" leading={s.status === "Deployed" ? "Square" : "Rocket"}>
                          {s.status === "Deployed" ? "Stop" : "Deploy"}
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </main>
      </div>

      <Modal open={modalOpen} onClose={function() { setModal(false); }} title="New Strategy" size="md"
        footer={
          <React.Fragment>
            <Button variant="secondary" onClick={function() { setModal(false); }}>Cancel</Button>
            <Button variant="primary" leading="Sparkles">Create with AI</Button>
          </React.Fragment>
        }>
        <div style={{ display:"flex", flexDirection:"column", gap:16 }}>
          <TextInput label="Strategy Name" value={stratName} onChange={function(e) { setStratName(e.target.value); }} placeholder="e.g. BTC Breakout 2026" />
          <div>
            <div style={{ fontSize:12, fontWeight:500, color:_t.textSecondary, marginBottom:8 }}>Describe in natural language</div>
            <textarea value={prompt} onChange={function(e) { setPrompt(e.target.value); }}
              placeholder="e.g. Go long BTC when RSI is oversold on 4H and volume is above 20-day average. Exit at 2:1 R:R with trailing stop…"
              style={{ width:"100%", height:96, background:"rgba(255,255,255,0.03)", border:"1px solid rgba(255,255,255,0.10)", borderRadius:10, padding:"10px 12px", color:"#fff", fontSize:13, fontFamily:"var(--u2-font-sans)", outline:0, resize:"vertical", boxSizing:"border-box", lineHeight:1.5 }} />
          </div>
          <div>
            <div style={{ fontSize:12, fontWeight:500, color:_t.textSecondary, marginBottom:10 }}>Agent Configuration</div>
            <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10 }}>
              {Object.keys(agentCfg).map(function(k) {
                return (
                  <Switch key={k} checked={agentCfg[k]}
                    onChange={function(v) { setAgentCfg(function(a) { return Object.assign({}, a, { [k]: v }); }); }}
                    label={k.charAt(0).toUpperCase() + k.slice(1) + " Agent"} />
                );
              })}
            </div>
          </div>
          <Select label="Strategy Type" options={_STRAT_OPTS} placeholder="Auto-detect from description…" />
        </div>
      </Modal>
    </div>
  );
}

Object.assign(window, { SignalsScreen, AnalysisScreen, BacktestScreen, StrategiesScreen });
