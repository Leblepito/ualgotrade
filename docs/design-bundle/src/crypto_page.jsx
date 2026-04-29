/* Crypto domain components showcase */
const { PriceCell: _PC, CandleChart: _CC, OrderBookDepth: _OB, PositionRow: _PR,
  BotStatusCard: _BS, SignalCard: _SC, RiskGauge: _RG, DrawdownMeter: _DD,
  TickerStrip: _TS, ConsensusViewer: _CV, ExchangeLogoPicker: _EL, LeverageSlider: _LS,
  KillSwitchBanner: _KS, PnlSparkline: _PS } = window;

function _genCandles(n = 40, start = 67800) {
  const out = []; let p = start;
  for (let i = 0; i < n; i++) {
    const o = p;
    const c = p + (Math.random() - 0.48) * 120;
    const h = Math.max(o, c) + Math.random() * 60;
    const l = Math.min(o, c) - Math.random() * 60;
    out.push({ o, c, h, l, v: Math.random() * 100 + 20 });
    p = c;
  }
  return out;
}

function CryptoPage() {
  const [price, setPrice] = React.useState(67842.30);
  const [ex, setEx] = React.useState("binance");
  const [lev, setLev] = React.useState(3);
  const [killed, setKilled] = React.useState(true);
  React.useEffect(() => {
    const id = setInterval(() => setPrice((p) => +(p + (Math.random() - 0.5) * 40).toFixed(2)), 1800);
    return () => clearInterval(id);
  }, []);

  const candles = React.useMemo(() => _genCandles(42), []);
  const tickers = [
    { symbol: "BTC", price: "67,842.30", change: 2.34 },
    { symbol: "ETH", price: "3,521.18",  change: -0.87 },
    { symbol: "SOL", price: "178.45",     change: 5.12 },
    { symbol: "BNB", price: "612.90",     change: 1.05 },
    { symbol: "XRP", price: "0.6234",     change: -1.42 },
    { symbol: "ADA", price: "0.4821",     change: 3.78 },
    { symbol: "AVAX",price: "38.92",      change: -0.33 },
    { symbol: "LINK",price: "18.23",      change: 4.56 },
  ];
  const asks = [
    { price: 67850.20, size: 0.3420, total: 1.234 }, { price: 67848.10, size: 0.8811, total: 0.892 },
    { price: 67846.50, size: 1.2042, total: 0.550 }, { price: 67844.80, size: 0.5620, total: 0.246 },
    { price: 67843.90, size: 0.2104, total: 0.124 },
  ];
  const bids = [
    { price: 67841.80, size: 0.3210, total: 0.321 }, { price: 67840.20, size: 0.8820, total: 1.203 },
    { price: 67838.60, size: 1.1200, total: 2.323 }, { price: 67836.10, size: 0.4420, total: 2.765 },
    { price: 67834.50, size: 2.1800, total: 4.945 },
  ];
  const agents = [
    { name: "Momentum",   vote: "LONG",  weight: 82 }, { name: "Elliott",    vote: "LONG",  weight: 71 },
    { name: "SMC",        vote: "LONG",  weight: 68 }, { name: "Volume",     vote: "HOLD",  weight: 45 },
    { name: "Sentiment",  vote: "LONG",  weight: 77 }, { name: "Regime",     vote: "HOLD",  weight: 52 },
    { name: "Liquidity",  vote: "SHORT", weight: 38 }, { name: "OnChain",    vote: "LONG",  weight: 64 },
  ];

  const sub = (title, k) => (
    <h3 className="pg-subhead">{title}{k && <span className="pg-subhead-kicker">{k}</span>}</h3>
  );
  const wrap = { padding: 20, borderRadius: 16, background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.05)", marginBottom: 30 };

  return (
    <div className="pg-page">
      <h2 className="pg-section-title">Crypto Domain Components<span className="kicker">14 signatures</span></h2>
      <p className="pg-section-sub">Components that would never ship in a generic design system — they encode the trading UI vocabulary. Every one is live: ticker scrolls, prices flash, gauges animate.</p>

      {sub("PriceCell", "flashes green/red on change · live-updating demo")}
      <div style={wrap}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 20, alignItems: "center" }}>
          <div><div style={{ fontSize: 10, color: "#64748b", fontFamily: "var(--u2-font-mono)", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 6 }}>xl</div><_PC price={price} size="xl" suffix="USDT" /></div>
          <div><div style={{ fontSize: 10, color: "#64748b", fontFamily: "var(--u2-font-mono)", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 6 }}>lg</div><_PC price={price} size="lg" /></div>
          <div><div style={{ fontSize: 10, color: "#64748b", fontFamily: "var(--u2-font-mono)", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 6 }}>md</div><_PC price={price} size="md" /></div>
          <div><div style={{ fontSize: 10, color: "#64748b", fontFamily: "var(--u2-font-mono)", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 6 }}>sm</div><_PC price={price} size="sm" /></div>
        </div>
      </div>

      {sub("TickerStrip", "auto-scroll · pause-on-hover")}
      <div style={{ marginBottom: 30 }}><_TS tickers={tickers} /></div>

      <div style={{ display: "grid", gridTemplateColumns: "1.3fr 1fr", gap: 16, marginBottom: 30 }}>
        <div>{sub("CandleChart", "with volume subpane")}<div style={wrap}><_CC candles={candles} width={560} height={240} pair="BTC/USDT" interval="1H" /></div></div>
        <div>{sub("OrderBookDepth", "cumulative depth overlay")}<div style={wrap}><_OB bids={bids} asks={asks} precision={2} spread="2.30" /></div></div>
      </div>

      {sub("PositionRow", "long/short badge · color-coded P&L · tabular")}
      <div style={{ ...wrap, padding: 0 }}>
        <_PR symbol="BTC/USDT" side="LONG"  size="0.32" entry="67,120.50" mark={price} pnl={231.14} pnlPct={0.34} lev={5} />
        <_PR symbol="ETH/USDT" side="LONG"  size="4.10" entry="3,480.00"  mark={3521.18} pnl={168.82} pnlPct={1.18} lev={3} />
        <_PR symbol="SOL/USDT" side="SHORT" size="28.0" entry="182.50"    mark={178.45} pnl={113.40} pnlPct={2.22} lev={10} />
        <_PR symbol="ARB/USDT" side="LONG"  size="850"  entry="1.124"     mark={1.091} pnl={-28.05} pnlPct={-2.94} lev={2} />
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 16, marginTop: 30 }}>
        <div>{sub("BotStatusCard")}<_BS name="EW-SMC Alpha" strategy="Elliott+SMC" status="live" uptime="3d 14h" pnl24h={234.18} trades24h={12} symbol="BTC/USDT" /></div>
        <div>{sub("",null)}<_BS name="Grid Beta" strategy="Grid 20-level" status="paused" uptime="1d 02h" pnl24h={-45.20} trades24h={3} symbol="ETH/USDT" /></div>
        <div>{sub("",null)}<_BS name="DCA Conservative" strategy="DCA weekly" status="live" uptime="14d" pnl24h={88.40} trades24h={1} symbol="SOL/USDT" /></div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginTop: 30 }}>
        <div>{sub("SignalCard", "confidence gauge · agent pills")}<_SC symbol="BTC/USDT" direction="LONG" confidence={78} timeframe="4H" entry="67,820" target="69,400" stop="66,950" ts="2m ago"
          agents={[{name:"Momentum",vote:"LONG"},{name:"Elliott",vote:"LONG"},{name:"SMC",vote:"LONG"},{name:"Volume",vote:"HOLD"},{name:"Sentiment",vote:"LONG"},{name:"Regime",vote:"LONG"}]} /></div>
        <div>{sub("ConsensusViewer", "8-agent votes")}<_CV agents={agents} decision="LONG" confidence={72} /></div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1.2fr 1fr", gap: 16, marginTop: 30 }}>
        <div>{sub("RiskGauge")}<div style={{ ...wrap, display: "flex", justifyContent: "center" }}><_RG value={42} label="Portfolio Risk" size={150} /></div></div>
        <div>{sub("DrawdownMeter")}<_DD current={-3.2} max={-8.7} limit={-20} /></div>
        <div>{sub("PnlSparkline", "24h mini-chart")}
          <div style={wrap}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "6px 0", borderBottom: "1px solid rgba(255,255,255,0.04)" }}>
              <span style={{ fontFamily: "var(--u2-font-display)", color: "#fff", fontSize: 13 }}>BTC</span>
              <_PS data={[100,102,98,104,107,110,112,108,115,118,114,120]} /></div>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "6px 0", borderBottom: "1px solid rgba(255,255,255,0.04)" }}>
              <span style={{ fontFamily: "var(--u2-font-display)", color: "#fff", fontSize: 13 }}>ETH</span>
              <_PS data={[100,98,95,92,90,88,85]} /></div>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "6px 0" }}>
              <span style={{ fontFamily: "var(--u2-font-display)", color: "#fff", fontSize: 13 }}>SOL</span>
              <_PS data={[100,104,102,108,112,115,118]} /></div>
          </div>
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginTop: 30 }}>
        <div>{sub("ExchangeLogoPicker")}<div style={wrap}><_EL value={ex} onChange={setEx} /></div></div>
        <div>{sub("LeverageSlider", "warning zones")}<_LS value={lev} onChange={setLev} max={50} /></div>
      </div>

      <div style={{ marginTop: 30 }}>
        {sub("KillSwitchBanner", "critical · persistent")}
        {killed
          ? <_KS reason="Daily loss threshold reached" triggeredAt="14:32 UTC" trader="risk-bot-1" onDismiss={() => setKilled(false)} />
          : <div style={{ padding: "20px 14px", textAlign: "center", borderRadius: 12, background: "rgba(0,255,136,0.04)", border: "1px dashed rgba(0,255,136,0.18)", color: "#94a3b8", fontSize: 13 }}>Banner dismissed. <button onClick={() => setKilled(true)} style={{ color: "#00f0ff", background: 0, border: 0, cursor: "pointer", textDecoration: "underline", fontSize: 13 }}>Trigger again</button></div>}
      </div>
    </div>
  );
}
window.CryptoPage = CryptoPage;
