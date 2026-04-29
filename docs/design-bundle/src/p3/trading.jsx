/* ══════════════════════════════════════════════════════════════════
   Phase 3 · src/p3/trading.jsx
   TradingPage · AnalysisPage · BacktestPage · IndicatorsPage
   ══════════════════════════════════════════════════════════════════ */
const { useState: _trUs, useEffect: _trUe, useRef: _trUr } = React;
const {
  Button, IconButton, Badge, Pill, Chip, Tabs,
  Select, Combobox, NumericInput, Slider, Switch, DateRange,
  Table, StatCard, Card, Skeleton, EmptyState, Banner, Tag,
  SegmentedToggle, PlatformNav, MobileTopBar, _genCandles,
  u2tokens: _trt,
} = window;
const { PriceCell, CandleChart, OrderBookDepth, PositionRow, LeverageSlider, KillSwitchBanner, ExchangeLogoPicker } = window;

/* ── Mock data ───────────────────────────────────────────────── */
const _WATCHLIST_BASE = [
  { sym: "BTC/USDT",   price: 67420.30, chg: 2.41,  dec: 2 },
  { sym: "ETH/USDT",   price: 3512.40,  chg: 1.12,  dec: 2 },
  { sym: "SOL/USDT",   price: 148.20,   chg: -0.82, dec: 2 },
  { sym: "BNB/USDT",   price: 598.40,   chg: 0.53,  dec: 2 },
  { sym: "AVAX/USDT",  price: 34.82,    chg: -1.19, dec: 3 },
  { sym: "ADA/USDT",   price: 0.4820,   chg: 3.65,  dec: 4 },
  { sym: "DOT/USDT",   price: 8.340,    chg: -0.36, dec: 3 },
  { sym: "LINK/USDT",  price: 18.50,    chg: 2.66,  dec: 3 },
  { sym: "MATIC/USDT", price: 0.8920,   chg: -1.44, dec: 4 },
  { sym: "ATOM/USDT",  price: 11.24,    chg: 1.26,  dec: 3 },
];

function _genBook(mid) {
  const bids = Array.from({ length: 14 }, function(_, i) {
    const price = mid - (i + 1) * 0.10 - Math.random() * 0.08;
    const size  = +(Math.random() * 3 + 0.05).toFixed(3);
    const total = +(size * (14 - i)).toFixed(3);
    return { price: +price.toFixed(2), size, total };
  });
  const asks = Array.from({ length: 14 }, function(_, i) {
    const price = mid + (i + 1) * 0.10 + Math.random() * 0.08;
    const size  = +(Math.random() * 3 + 0.05).toFixed(3);
    const total = +(size * (14 - i)).toFixed(3);
    return { price: +price.toFixed(2), size, total };
  });
  return { bids, asks };
}

const _OPEN_POSITIONS = [
  { symbol: "BTC/USDT", side: "LONG",  size: "0.125 BTC", entry: "65,840.00", mark: 67420.30, pnl: 197.50, pnlPct: 2.40, lev: 5 },
  { symbol: "ETH/USDT", side: "LONG",  size: "1.500 ETH", entry: "3,412.00",  mark: 3512.40,  pnl: 150.60, pnlPct: 2.94, lev: 3 },
  { symbol: "SOL/USDT", side: "SHORT", size: "8.000 SOL", entry: "151.40",    mark: 148.20,   pnl: 25.60,  pnlPct: 2.11, lev: 2 },
];

const _OPEN_ORDERS = [
  { sym: "BTC/USDT", type: "Limit",   side: "BUY",  price: "65,000.00", qty: "0.050 BTC", status: "Open" },
  { sym: "ETH/USDT", type: "Stop",    side: "SELL", price: "3,350.00",  qty: "1.000 ETH", status: "Open" },
  { sym: "SOL/USDT", type: "Limit",   side: "BUY",  price: "142.00",    qty: "5.000 SOL", status: "Open" },
];

const _RECENT_TRADES = Array.from({ length: 20 }, function(_, i) {
  const up  = Math.random() > 0.48;
  const p   = 67420 + (Math.random() - 0.5) * 40;
  const qty = (Math.random() * 1.5 + 0.01).toFixed(3);
  const ago = (i + 1) * 12;
  return { price: +p.toFixed(2), qty, side: up ? "BUY" : "SELL", time: ago + "s" };
});

const _STRATEGIES_OPT = [
  { value: "ew-smc",   label: "Elliott + SMC · BTC/USDT · 4H" },
  { value: "grid-eth", label: "Grid · ETH/USDT · 1H" },
  { value: "dca-bnb",  label: "DCA · BNB/USDT · 1D" },
];

const _BT_TRADES = [
  { entry: "2024-11-12 08:30", exit: "2024-11-13 14:20", sym: "BTC/USDT", side: "LONG", pnl: "+$842.30", pct: "+1.68%", dur: "29h 50m", agent: "Elliott" },
  { entry: "2024-11-15 10:00", exit: "2024-11-15 22:40", sym: "ETH/USDT", side: "SHORT", pnl: "-$210.50", pct: "-0.42%", dur: "12h 40m", agent: "SMC" },
  { entry: "2024-11-18 06:15", exit: "2024-11-20 09:30", sym: "BTC/USDT", side: "LONG", pnl: "+$1,240.00", pct: "+2.48%", dur: "51h 15m", agent: "Momentum" },
  { entry: "2024-11-22 14:00", exit: "2024-11-23 08:50", sym: "SOL/USDT", side: "LONG", pnl: "+$380.20", pct: "+0.76%", dur: "18h 50m", agent: "Elliott" },
  { entry: "2024-11-25 20:30", exit: "2024-11-26 11:10", sym: "BNB/USDT", side: "SHORT", pnl: "-$95.40", pct: "-0.19%", dur: "14h 40m", agent: "SMC" },
];

const _IND_CATALOG = [
  { grp: "Trend",      items: ["Moving Average", "Bollinger Bands", "Ichimoku", "ADX", "VWAP", "Supertrend"] },
  { grp: "Momentum",   items: ["RSI (14)", "MACD", "Stochastic", "CCI", "ROC", "Williams %R"] },
  { grp: "Volume",     items: ["OBV", "Volume Profile", "VWAP", "MFI", "A/D Line", "CMF"] },
  { grp: "Volatility", items: ["ATR", "Keltner Channel", "Donchian", "Historical Vol", "Chaikin"] },
  { grp: "Custom",     items: ["Elliott Wave Counter", "SMC Structure", "Liquidity Pools", "Order Flow"] },
];

const _ACTIVE_INDS = [
  { name: "RSI (14)",   params: [{ k: "Period", val: 14, min: 2, max: 100 }] },
  { name: "MACD",       params: [{ k: "Fast", val: 12, min: 2, max: 50 }, { k: "Slow", val: 26, min: 2, max: 100 }, { k: "Signal", val: 9, min: 2, max: 30 }] },
  { name: "Bollinger",  params: [{ k: "Period", val: 20, min: 5, max: 100 }, { k: "Std Dev", val: 2, min: 1, max: 5 }] },
];

const _ANALYSIS_INDS = [
  { name: "RSI (14)",       vals: ["58.3", "62.1", "71.4"],  colors: ["#94a3b8", "#94a3b8", "#ffaa00"] },
  { name: "MACD",           vals: ["Bull ↑", "Bull ↑", "Neutral"], colors: ["#00ff88", "#00ff88", "#94a3b8"] },
  { name: "BB Position",    vals: ["Mid", "Upper 40%", "Upper 72%"], colors: ["#94a3b8", "#ffaa00", "#ff3366"] },
  { name: "EW Count",       vals: ["Wave 3", "Wave 5", "Wave 5"],  colors: ["#00ff88", "#ffaa00", "#ffaa00"] },
  { name: "SMC Structure",  vals: ["BoS ↑", "BoS ↑", "CHoCH ↓"],  colors: ["#00ff88", "#00ff88", "#ff3366"] },
  { name: "Market Regime",  vals: ["Bull Trend", "Bull Trend", "Transition"], colors: ["#00ff88", "#00ff88", "#ffaa00"] },
];

/* ── Section header ───────────────────────────────────────────── */
function _SectionHead({ title, sub, actions }) {
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "12px 16px", borderBottom: "1px solid rgba(255,255,255,0.05)" }}>
      <div>
        <div style={{ fontSize: 15, fontWeight: 700, color: "#fff", fontFamily: "var(--u2-font-display)", letterSpacing: "-0.01em" }}>{title}</div>
        {sub && <div style={{ fontSize: 11, color: "#64748b", marginTop: 2, fontFamily: "var(--u2-font-mono)" }}>{sub}</div>}
      </div>
      {actions && <div style={{ display: "flex", gap: 6 }}>{actions}</div>}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   1. TRADING PAGE
   ═══════════════════════════════════════════════════════════════ */
function TradingPage({ mobile, onNav }) {
  const [prices, setPrices]     = _trUs(function() { return _WATCHLIST_BASE.map(function(w) { return Object.assign({}, w, { prev: w.price }); }); });
  const [activeSym, setActive]  = _trUs("BTC/USDT");
  const [tf, setTf]             = _trUs("1h");
  const [rightTab, setRightTab] = _trUs("orderbook");
  const [drawerOpen, setDrawer] = _trUs(true);
  const [killActive, setKill]   = _trUs(false);
  const [leverage, setLeverage] = _trUs(3);
  const [orderType, setOrderType] = _trUs("limit");
  const [orderSide, setOrderSide] = _trUs("buy");
  const [candles]               = _trUs(function() { return _genCandles(60, 67420, 0.008); });
  const [book]                  = _trUs(function() { return _genBook(67420); });

  /* live price ticks */
  _trUe(function() {
    const id = setInterval(function() {
      setPrices(function(prev) {
        return prev.map(function(p) {
          return Object.assign({}, p, { prev: p.price, price: +(p.price * (1 + (Math.random() - 0.499) * 0.0004)).toFixed(p.dec) });
        });
      });
    }, 800);
    return function() { clearInterval(id); };
  }, []);

  const activePriceRow = prices.find(function(p) { return p.sym === activeSym; }) || prices[0];

  /* ── MOBILE ─────────────────────────────────────────────── */
  if (mobile) {
    return (
      <div style={{ display: "flex", flexDirection: "column", height: "100%", background: "#000", overflowY: "auto" }}>
        <MobileTopBar screen="trading" onMenu={function() {}} />
        {/* pair header */}
        <div style={{ padding: "10px 14px", borderBottom: "1px solid rgba(255,255,255,0.06)", display: "flex", alignItems: "center", gap: 10 }}>
          <span style={{ fontFamily: "var(--u2-font-display)", fontWeight: 700, color: "#fff", fontSize: 14 }}>{activeSym}</span>
          <PriceCell price={activePriceRow.price} prev={activePriceRow.prev} size="md" decimals={activePriceRow.dec} />
          <Pill color={activePriceRow.chg >= 0 ? "#00ff88" : "#ff3366"} dot={false}>{activePriceRow.chg >= 0 ? "+" : ""}{activePriceRow.chg.toFixed(2)}%</Pill>
        </div>
        <div style={{ padding: 4 }}>
          <CandleChart candles={candles} width={335} height={200} pair={activeSym} interval={tf.toUpperCase()} showVolume />
        </div>
        {/* TF strip */}
        <div style={{ display: "flex", gap: 2, padding: "4px 8px", overflowX: "auto" }}>
          {["1m","5m","15m","1h","4h","1D"].map(function(t) {
            return (
              <button key={t} onClick={function() { setTf(t); }} style={{
                padding: "4px 10px", borderRadius: 6, border: 0, fontSize: 11, fontFamily: "var(--u2-font-mono)", cursor: "pointer",
                background: tf === t ? "rgba(0,240,255,0.12)" : "rgba(255,255,255,0.04)",
                color: tf === t ? "#00f0ff" : "#94a3b8", flexShrink: 0,
              }}>{t}</button>
            );
          })}
        </div>
        {/* positions */}
        <div style={{ padding: 8 }}>
          <div style={{ fontSize: 11, color: "#64748b", fontFamily: "var(--u2-font-mono)", textTransform: "uppercase", letterSpacing: "0.1em", marginBottom: 6 }}>Open Positions</div>
          {_OPEN_POSITIONS.map(function(p, i) { return <PositionRow key={i} {...p} />; })}
        </div>
      </div>
    );
  }

  /* ── DESKTOP ────────────────────────────────────────────── */
  return (
    <div style={{ display: "flex", height: "100vh", background: "#000", overflow: "hidden" }}>
      <PlatformNav active="trading" onNav={onNav} />
      <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>
        {/* Kill switch banner */}
        {killActive && (
          <div style={{ padding: "8px 12px" }}>
            <KillSwitchBanner reason="Manual trigger" triggeredAt="14:32 UTC" trader="account-admin"
              onDismiss={function() { setKill(false); }} onResume={function() { setKill(false); }} />
          </div>
        )}
        {/* Pair header */}
        <div style={{
          display: "flex", alignItems: "center", gap: 12, padding: "10px 16px",
          borderBottom: "1px solid rgba(255,255,255,0.06)", flexShrink: 0,
        }}>
          <span style={{ fontFamily: "var(--u2-font-display)", fontWeight: 700, color: "#fff", fontSize: 16, letterSpacing: "-0.01em" }}>{activeSym}</span>
          <PriceCell price={activePriceRow.price} prev={activePriceRow.prev} size="xl" decimals={activePriceRow.dec} />
          <Pill color={activePriceRow.chg >= 0 ? "#00ff88" : "#ff3366"} dot={false}>{activePriceRow.chg >= 0 ? "+" : ""}{activePriceRow.chg.toFixed(2)}%</Pill>
          <Chip>Funding: 0.0100%</Chip>
          <Chip>Vol 24h: $2.84B</Chip>
          <div style={{ marginLeft: "auto", display: "flex", gap: 8, alignItems: "center" }}>
            <Button variant="success" size="sm" leading="TrendingUp">Long</Button>
            <Button variant="danger"  size="sm" leading="TrendingDown">Short</Button>
            <IconButton name={killActive ? "ShieldOff" : "Shield"} size="md" variant={killActive ? "primary" : "ghost"} label="Kill Switch" onClick={function() { setKill(true); }} />
          </div>
        </div>

        {/* 3-col body */}
        <div style={{ flex: 1, display: "flex", overflow: "hidden" }}>

          {/* ── Left: Watchlist ─────────────────────────────── */}
          <div style={{ width: 240, flexShrink: 0, display: "flex", flexDirection: "column", borderRight: "1px solid rgba(255,255,255,0.05)", overflow: "hidden" }}>
            <div style={{ padding: "8px 10px", borderBottom: "1px solid rgba(255,255,255,0.04)", display: "flex", gap: 4, flexWrap: "wrap" }}>
              {["Spot","Futures","Top","Watchlist"].map(function(f, fi) {
                return <Chip key={f} selected={fi === 0}>{f}</Chip>;
              })}
            </div>
            <div style={{ overflowY: "auto", flex: 1 }}>
              {prices.map(function(p) {
                const on = activeSym === p.sym;
                return (
                  <div key={p.sym} onClick={function() { setActive(p.sym); }} style={{
                    display: "flex", alignItems: "center", justifyContent: "space-between",
                    padding: "9px 12px", cursor: "pointer",
                    background: on ? "rgba(0,240,255,0.05)" : "transparent",
                    borderLeft: "2px solid " + (on ? "#00f0ff" : "transparent"),
                    transition: "all 100ms",
                  }}
                  onMouseEnter={function(e) { if (!on) e.currentTarget.style.background = "rgba(255,255,255,0.03)"; }}
                  onMouseLeave={function(e) { if (!on) e.currentTarget.style.background = "transparent"; }}
                  >
                    <div>
                      <div style={{ fontSize: 12, fontWeight: 600, color: "#fff", fontFamily: "var(--u2-font-sans)" }}>{p.sym.split("/")[0]}</div>
                      <div style={{ fontSize: 10, color: "#475569", fontFamily: "var(--u2-font-mono)" }}>/{p.sym.split("/")[1]}</div>
                    </div>
                    <div style={{ textAlign: "right" }}>
                      <PriceCell price={p.price} prev={p.prev} decimals={p.dec} size="sm" />
                      <div style={{ fontSize: 10, color: p.chg >= 0 ? "#00ff88" : "#ff3366", fontFamily: "var(--u2-font-mono)", marginTop: 2 }}>
                        {p.chg >= 0 ? "+" : ""}{p.chg.toFixed(2)}%
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* ── Center: Chart ───────────────────────────────── */}
          <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>
            {/* Timeframe tabs + indicators */}
            <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 12px", borderBottom: "1px solid rgba(255,255,255,0.04)", flexShrink: 0, flexWrap: "wrap" }}>
              <div style={{ display: "flex", gap: 2 }}>
                {["1m","5m","15m","1h","4h","1D","1W"].map(function(t) {
                  return (
                    <button key={t} onClick={function() { setTf(t); }} style={{
                      padding: "5px 10px", borderRadius: 6, border: 0, fontSize: 11,
                      fontFamily: "var(--u2-font-mono)", cursor: "pointer",
                      background: tf === t ? "rgba(0,240,255,0.12)" : "rgba(255,255,255,0.03)",
                      color: tf === t ? "#00f0ff" : "#94a3b8", fontWeight: tf === t ? 600 : 400,
                    }}>{t}</button>
                  );
                })}
              </div>
              <div style={{ width: 1, height: 18, background: "rgba(255,255,255,0.08)" }} />
              {["MA","BB","RSI","MACD","Vol","VWAP"].map(function(ind) {
                return <Chip key={ind}>{ind}</Chip>;
              })}
            </div>
            {/* Chart area */}
            <div style={{ flex: 1, padding: "8px", overflow: "hidden", display: "flex", alignItems: "flex-start" }}>
              <CandleChart candles={candles} width={615} height={340} pair={activeSym} interval={tf.toUpperCase()} showVolume showGrid />
            </div>
          </div>

          {/* ── Right: Order Book / Trades / Positions ────── */}
          <div style={{ width: 320, flexShrink: 0, display: "flex", flexDirection: "column", borderLeft: "1px solid rgba(255,255,255,0.05)", overflow: "hidden" }}>
            <div style={{ borderBottom: "1px solid rgba(255,255,255,0.05)", flexShrink: 0 }}>
              <Tabs tabs={[
                { value: "orderbook", label: "Order Book" },
                { value: "trades",    label: "Trades" },
                { value: "position",  label: "New Order" },
              ]} value={rightTab} onChange={setRightTab} />
            </div>
            <div style={{ flex: 1, overflowY: "auto", padding: 8 }}>
              {rightTab === "orderbook" && (
                <OrderBookDepth bids={book.bids} asks={book.asks} precision={2} spread="0.90" />
              )}
              {rightTab === "trades" && (
                <div>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", padding: "6px 10px", fontSize: 10, color: "#64748b", fontFamily: "var(--u2-font-mono)", textTransform: "uppercase", letterSpacing: "0.08em", borderBottom: "1px solid rgba(255,255,255,0.05)" }}>
                    <span>Price</span><span style={{ textAlign: "right" }}>Qty</span><span style={{ textAlign: "right" }}>Time</span>
                  </div>
                  {_RECENT_TRADES.map(function(tr, i) {
                    return (
                      <div key={i} style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", padding: "4px 10px", fontSize: 12, fontFamily: "var(--u2-font-mono)", fontVariantNumeric: "tabular-nums" }}>
                        <span style={{ color: tr.side === "BUY" ? "#00ff88" : "#ff3366" }}>{tr.price.toFixed(2)}</span>
                        <span style={{ textAlign: "right", color: "#fff" }}>{tr.qty}</span>
                        <span style={{ textAlign: "right", color: "#475569" }}>{tr.time}</span>
                      </div>
                    );
                  })}
                </div>
              )}
              {rightTab === "position" && (
                <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                  {/* Order side */}
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 4 }}>
                    <button onClick={function() { setOrderSide("buy"); }} style={{ padding: "10px", borderRadius: 8, border: "1px solid", cursor: "pointer", fontWeight: 700, fontSize: 13, transition: "all 150ms", background: orderSide === "buy" ? "rgba(0,255,136,0.15)" : "rgba(255,255,255,0.03)", borderColor: orderSide === "buy" ? "#00ff88" : "rgba(255,255,255,0.08)", color: orderSide === "buy" ? "#00ff88" : "#94a3b8" }}>Long / Buy</button>
                    <button onClick={function() { setOrderSide("sell"); }} style={{ padding: "10px", borderRadius: 8, border: "1px solid", cursor: "pointer", fontWeight: 700, fontSize: 13, transition: "all 150ms", background: orderSide === "sell" ? "rgba(255,51,102,0.15)" : "rgba(255,255,255,0.03)", borderColor: orderSide === "sell" ? "#ff3366" : "rgba(255,255,255,0.08)", color: orderSide === "sell" ? "#ff3366" : "#94a3b8" }}>Short / Sell</button>
                  </div>
                  {/* Order type */}
                  <div style={{ display: "flex", gap: 4 }}>
                    {["limit","market","stop"].map(function(t) {
                      return <button key={t} onClick={function() { setOrderType(t); }} style={{ flex: 1, padding: "6px", borderRadius: 6, border: 0, fontSize: 11, fontFamily: "var(--u2-font-mono)", cursor: "pointer", textTransform: "capitalize", background: orderType === t ? "rgba(0,240,255,0.10)" : "rgba(255,255,255,0.03)", color: orderType === t ? "#00f0ff" : "#94a3b8" }}>{t}</button>;
                    })}
                  </div>
                  {/* Inputs */}
                  <NumericInput label="Price (USDT)" value={67420} step={10} suffix="USDT" />
                  <NumericInput label="Quantity" value={0.01} step={0.001} suffix="BTC" />
                  <LeverageSlider value={leverage} onChange={setLeverage} max={50} />
                  <div style={{ padding: "10px 12px", borderRadius: 8, background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.06)", fontSize: 12, fontFamily: "var(--u2-font-mono)", display: "flex", flexDirection: "column", gap: 6 }}>
                    <div style={{ display: "flex", justifyContent: "space-between" }}><span style={{ color: "#64748b" }}>Cost</span><span style={{ color: "#fff" }}>$134.84</span></div>
                    <div style={{ display: "flex", justifyContent: "space-between" }}><span style={{ color: "#64748b" }}>Margin</span><span style={{ color: "#fff" }}>$26.97</span></div>
                    <div style={{ display: "flex", justifyContent: "space-between" }}><span style={{ color: "#64748b" }}>Liq. Price</span><span style={{ color: "#ff3366" }}>$54,008.20</span></div>
                  </div>
                  <Button variant={orderSide === "buy" ? "success" : "danger"} size="md" full>{orderSide === "buy" ? "Place Long" : "Place Short"}</Button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* ── Bottom: Positions drawer ─────────────────────── */}
        <div style={{ borderTop: "1px solid rgba(255,255,255,0.06)", flexShrink: 0, background: "rgba(6,8,20,0.6)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "8px 14px", borderBottom: "1px solid rgba(255,255,255,0.04)" }}>
            <Tabs tabs={[
              { value: "positions", label: "Positions", count: _OPEN_POSITIONS.length },
              { value: "orders",    label: "Orders",    count: _OPEN_ORDERS.length },
            ]} value="positions" onChange={function() {}} />
            <IconButton name={drawerOpen ? "ChevronDown" : "ChevronUp"} size="sm" onClick={function() { setDrawer(function(v) { return !v; }); }} label="Toggle drawer" />
          </div>
          {drawerOpen && (
            <div style={{ overflowX: "auto", maxHeight: 200 }}>
              <div style={{ display: "grid", gridTemplateColumns: "minmax(100px,1.2fr) 70px 1fr 1fr 1fr 1fr 80px", padding: "6px 14px", fontSize: 10, color: "#64748b", fontFamily: "var(--u2-font-mono)", textTransform: "uppercase", letterSpacing: "0.08em", borderBottom: "1px solid rgba(255,255,255,0.04)" }}>
                <span>Symbol</span><span>Side</span><span>Size</span><span>Entry</span><span>Mark</span><span>PnL</span><span></span>
              </div>
              {_OPEN_POSITIONS.map(function(p, i) { return <PositionRow key={i} {...p} />; })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   2. ANALYSIS PAGE — Multi-timeframe workbench
   ═══════════════════════════════════════════════════════════════ */
function AnalysisPage({ mobile, onNav }) {
  const [sym, setSym]  = _trUs("BTC/USDT");
  const [tfs, setTfs]  = _trUs(["4h","1h","15m"]);
  const [candles]      = _trUs(function() { return [_genCandles(60, 67420, 0.01), _genCandles(60, 67420, 0.008), _genCandles(60, 67420, 0.006)]; });
  const [commentary]   = _trUs("BTC/USDT showing strong bullish structure across all timeframes. The 4H chart is in Wave 3 with significant momentum. SMC confirms Buy-Side Liquidity above $68,400 as the primary target. 1H aligns with the higher-timeframe bias — price swept the equal lows at $66,950 and is now reclaiming structure. The 15M entry window is forming a Bullish Order Block at $67,180–67,240. Consensus: 6/8 agents bullish. Recommended entry: $67,200 limit. TP: $69,400 · SL: $66,950 · R:R 2.4.");

  const symOptions = ["BTC/USDT","ETH/USDT","SOL/USDT","BNB/USDT"].map(function(s) { return { value: s, label: s }; });
  const tfOptions  = ["1m","5m","15m","1h","4h","1D","1W"].map(function(s) { return { value: s, label: s }; });

  if (mobile) {
    return (
      <div style={{ display: "flex", flexDirection: "column", background: "#000", overflowY: "auto" }}>
        <MobileTopBar screen="analysis" onMenu={function() {}} />
        <div style={{ padding: "8px" }}>
          <Select value={sym} onChange={setSym} options={symOptions} />
        </div>
        {candles.map(function(c, i) {
          return (
            <div key={i} style={{ padding: "0 8px 8px" }}>
              <div style={{ fontSize: 10, color: "#64748b", fontFamily: "var(--u2-font-mono)", textTransform: "uppercase", marginBottom: 4, letterSpacing: "0.1em" }}>{tfs[i]} · Primary</div>
              <CandleChart candles={c} width={337} height={160} pair={sym} interval={tfs[i].toUpperCase()} showVolume />
            </div>
          );
        })}
      </div>
    );
  }

  return (
    <div style={{ display: "flex", height: "100vh", background: "#000", overflow: "hidden" }}>
      <PlatformNav active="analysis" onNav={onNav} />
      <div style={{ flex: 1, display: "flex", overflow: "hidden" }}>
        {/* Main */}
        <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>
          {/* Symbol + TF pickers */}
          <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 16px", borderBottom: "1px solid rgba(255,255,255,0.05)", flexShrink: 0 }}>
            <Select value={sym} onChange={setSym} options={symOptions} style={{ width: 160 }} />
            <div style={{ width: 1, height: 20, background: "rgba(255,255,255,0.08)" }} />
            {tfs.map(function(tf, i) {
              const labels = ["Primary TF", "Secondary TF", "Entry TF"];
              return (
                <div key={i} style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <span style={{ fontSize: 10, color: "#475569", fontFamily: "var(--u2-font-mono)", textTransform: "uppercase", letterSpacing: "0.08em" }}>{labels[i]}</span>
                  <Select value={tf} onChange={function(v) { setTfs(function(prev) { const n = prev.slice(); n[i] = v; return n; }); }} options={tfOptions} style={{ width: 90 }} />
                </div>
              );
            })}
            <div style={{ marginLeft: "auto", display: "flex", gap: 6 }}>
              <Button variant="secondary" size="sm" leading="Bookmark">Save Setup</Button>
              {/* TradeSetupController integration: onSave → POST /api/setups {sym, tfs, indicators} */}
            </div>
          </div>

          {/* 3-up chart grid */}
          <div style={{ display: "flex", gap: 0, padding: "8px", flex: "0 0 auto" }}>
            {candles.map(function(c, i) {
              const labels = ["Primary · " + tfs[0], "Secondary · " + tfs[1], "Entry · " + tfs[2]];
              return (
                <div key={i} style={{ flex: 1, borderRight: i < 2 ? "1px solid rgba(255,255,255,0.05)" : 0, padding: "0 6px" }}>
                  <div style={{ fontSize: 10, color: "#64748b", fontFamily: "var(--u2-font-mono)", textTransform: "uppercase", letterSpacing: "0.1em", marginBottom: 6 }}>{labels[i]}</div>
                  <CandleChart candles={c} width={295} height={220} pair={sym} interval={tfs[i].toUpperCase()} showVolume />
                </div>
              );
            })}
          </div>

          {/* Indicator readouts */}
          <div style={{ flex: 1, overflowY: "auto", padding: "0 8px 8px" }}>
            <div style={{ borderRadius: 10, border: "1px solid rgba(255,255,255,0.06)", overflow: "hidden" }}>
              <div style={{ display: "grid", gridTemplateColumns: "200px 1fr 1fr 1fr", padding: "8px 14px", fontSize: 10, color: "#64748b", fontFamily: "var(--u2-font-mono)", textTransform: "uppercase", letterSpacing: "0.08em", background: "rgba(255,255,255,0.02)", borderBottom: "1px solid rgba(255,255,255,0.05)" }}>
                <span>Indicator</span>
                {tfs.map(function(tf, i) { return <span key={i} style={{ textAlign: "right" }}>{tf}</span>; })}
              </div>
              {_ANALYSIS_INDS.map(function(ind, i) {
                return (
                  <div key={i} style={{ display: "grid", gridTemplateColumns: "200px 1fr 1fr 1fr", padding: "9px 14px", borderBottom: i < _ANALYSIS_INDS.length - 1 ? "1px solid rgba(255,255,255,0.04)" : 0, background: i % 2 === 1 ? "rgba(255,255,255,0.01)" : "transparent" }}>
                    <span style={{ fontSize: 12, color: "#94a3b8" }}>{ind.name}</span>
                    {ind.vals.map(function(v, j) {
                      return <span key={j} style={{ textAlign: "right", fontSize: 12, fontFamily: "var(--u2-font-mono)", color: ind.colors[j], fontWeight: 600 }}>{v}</span>;
                    })}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right rail: AI commentary */}
        <div style={{ width: 280, flexShrink: 0, borderLeft: "1px solid rgba(255,255,255,0.05)", display: "flex", flexDirection: "column", overflow: "hidden" }}>
          <_SectionHead title="AI Commentary" sub="Consensus engine" />
          <div style={{ flex: 1, overflowY: "auto", padding: 14 }}>
            <div style={{ fontSize: 13, lineHeight: 1.7, color: "#94a3b8" }}>{commentary}</div>
            <div style={{ marginTop: 16, padding: "10px 12px", borderRadius: 8, background: "rgba(0,240,255,0.06)", border: "1px solid rgba(0,240,255,0.15)" }}>
              <div style={{ fontSize: 10, color: "#64748b", fontFamily: "var(--u2-font-mono)", textTransform: "uppercase", letterSpacing: "0.1em", marginBottom: 8 }}>Trade Parameters</div>
              {[["Entry","$67,200","#fff"],["Target","$69,400","#00ff88"],["Stop","$66,950","#ff3366"],["R:R","2.4×","#00f0ff"]].map(function(row) {
                return (
                  <div key={row[0]} style={{ display: "flex", justifyContent: "space-between", marginBottom: 6, fontSize: 12, fontFamily: "var(--u2-font-mono)" }}>
                    <span style={{ color: "#64748b" }}>{row[0]}</span>
                    <span style={{ color: row[2], fontWeight: 600 }}>{row[1]}</span>
                  </div>
                );
              })}
            </div>
          </div>
          <div style={{ padding: 14, borderTop: "1px solid rgba(255,255,255,0.05)" }}>
            <Button variant="primary" size="md" full leading="BookmarkCheck">Save as Setup</Button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   3. BACKTEST PAGE
   ═══════════════════════════════════════════════════════════════ */
function BacktestPage({ mobile, onNav }) {
  const [strategy, setStrategy] = _trUs("ew-smc");
  const [capital, setCapital]   = _trUs(10000);
  const [ran, setRan]           = _trUs(false);
  const [running, setRunning]   = _trUs(false);
  const [walkFwd, setWalkFwd]   = _trUs(false);
  const [exchange, setExchange] = _trUs("binance");
  const [equityCandles]         = _trUs(function() {
    let eq = 10000;
    return Array.from({ length: 90 }, function() {
      const o = eq;
      eq = eq * (1 + (Math.random() - 0.42) * 0.018);
      const c = eq;
      const h = Math.max(o,c) * (1 + Math.random() * 0.003);
      const l = Math.min(o,c) * (1 - Math.random() * 0.003);
      return { o: +o.toFixed(2), h: +h.toFixed(2), l: +l.toFixed(2), c: +c.toFixed(2), v: +(Math.random() * 500 + 50).toFixed(0) };
    });
  });

  function runBacktest() {
    setRunning(true);
    setTimeout(function() { setRunning(false); setRan(true); }, 1400);
  }

  const _btCols = [
    { key: "entry", label: "Entry" },
    { key: "exit",  label: "Exit" },
    { key: "sym",   label: "Symbol" },
    { key: "side",  label: "Side",  render: function(r) { return <span style={{ color: r.side === "LONG" ? "#00ff88" : "#ff3366", fontFamily: "var(--u2-font-mono)", fontWeight: 700 }}>{r.side}</span>; } },
    { key: "pnl",   label: "P&L",   mono: true, render: function(r) { return <span style={{ color: r.pnl.startsWith("+") ? "#00ff88" : "#ff3366", fontFamily: "var(--u2-font-mono)" }}>{r.pnl}</span>; } },
    { key: "pct",   label: "%",     mono: true, render: function(r) { return <span style={{ color: r.pct.startsWith("+") ? "#00ff88" : "#ff3366", fontFamily: "var(--u2-font-mono)" }}>{r.pct}</span>; } },
    { key: "dur",   label: "Duration", mono: true },
    { key: "agent", label: "Agent" },
  ];

  const _months = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
  const _btHeat  = Array.from({ length: 12 }, function() { return (Math.random() - 0.38) * 12; });

  if (mobile) {
    return (
      <div style={{ display: "flex", flexDirection: "column", background: "#000", overflowY: "auto" }}>
        <MobileTopBar screen="backtest" onMenu={function() {}} />
        <div style={{ padding: 12, display: "flex", flexDirection: "column", gap: 10 }}>
          <Select value={strategy} onChange={setStrategy} options={_STRATEGIES_OPT} label="Strategy" />
          <NumericInput label="Capital (USDT)" value={capital} onChange={setCapital} step={1000} prefix="$" />
          <Button variant="primary" size="md" full loading={running} onClick={runBacktest}>Run Backtest</Button>
        </div>
        {ran && (
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, padding: "0 12px 12px" }}>
            {[["Return","+ 24.8%","#00ff88"],["Sharpe","2.41","#00f0ff"],["Max DD","-6.2%","#ff3366"],["Win Rate","68.4%","#00ff88"]].map(function(s) {
              return (
                <div key={s[0]} style={{ padding: 12, borderRadius: 10, background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.06)" }}>
                  <div style={{ fontSize: 10, color: "#64748b", fontFamily: "var(--u2-font-mono)", textTransform: "uppercase", letterSpacing: "0.08em" }}>{s[0]}</div>
                  <div style={{ fontSize: 22, fontFamily: "var(--u2-font-mono)", color: s[2], fontWeight: 600, marginTop: 4 }}>{s[1]}</div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  return (
    <div style={{ display: "flex", height: "100vh", background: "#000", overflow: "hidden" }}>
      <PlatformNav active="backtest" onNav={onNav} />
      <div style={{ flex: 1, display: "flex", flexDirection: "column", overflowY: "auto" }}>
        {/* Controls */}
        <div style={{ display: "flex", alignItems: "flex-end", gap: 12, padding: "14px 20px", borderBottom: "1px solid rgba(255,255,255,0.05)", flexShrink: 0, flexWrap: "wrap" }}>
          <Select value={strategy} onChange={setStrategy} options={_STRATEGIES_OPT} label="Strategy" style={{ width: 280 }} />
          <DateRange presets={["7d","30d","90d","180d","1Y","All"]} active="90d" />
          <NumericInput label="Capital" value={capital} onChange={setCapital} step={1000} prefix="$" />
          <div style={{ marginTop: "auto" }}>
            <Switch checked={walkFwd} onChange={setWalkFwd} label="Walk-forward" />
          </div>
          <div style={{ marginLeft: "auto", marginTop: "auto" }}>
            <Button variant="primary" size="md" leading="Play" loading={running} onClick={runBacktest} glow>Run Backtest</Button>
          </div>
        </div>

        {!ran && !running && (
          <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center" }}>
            <EmptyState icon="FlaskConical" title="No backtest run yet" description="Select a strategy and date range, then click Run Backtest." action={<Button variant="primary" onClick={runBacktest}>Run now</Button>} />
          </div>
        )}

        {running && (
          <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 16 }}>
            <div style={{ fontSize: 13, color: "#64748b", fontFamily: "var(--u2-font-mono)" }}>Running 90-day backtest on Elliott + SMC…</div>
            <div style={{ width: 400, height: 4, background: "rgba(255,255,255,0.06)", borderRadius: 4, overflow: "hidden" }}>
              <div style={{ width: "60%", height: "100%", background: "linear-gradient(90deg,#00f0ff,#0080ff)", animation: "shimmer 1.5s infinite" }} />
            </div>
          </div>
        )}

        {ran && (
          <div style={{ padding: "16px 20px", display: "flex", flexDirection: "column", gap: 16 }}>
            {/* KPI strip */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(6,1fr)", gap: 10 }}>
              {[
                { label: "Net Return",  value: "24.8%",  delta: 24.8,  icon: "TrendingUp" },
                { label: "Sharpe",      value: "2.41",   delta: 0,     icon: "BarChart2" },
                { label: "Sortino",     value: "3.18",   delta: 0,     icon: "BarChart2" },
                { label: "Max DD",      value: "-6.2%",  delta: -6.2,  icon: "TrendingDown" },
                { label: "Win Rate",    value: "68.4%",  delta: 0,     icon: "Target" },
                { label: "Total Trades",value: "142",    delta: 0,     icon: "List" },
              ].map(function(s) {
                return <StatCard key={s.label} label={s.label} value={s.value} delta={s.delta !== 0 ? s.delta : null} icon={s.icon} compact />;
              })}
            </div>

            {/* Equity curve */}
            <div>
              <div style={{ fontSize: 12, color: "#64748b", fontFamily: "var(--u2-font-mono)", textTransform: "uppercase", letterSpacing: "0.1em", marginBottom: 6 }}>
                Equity Curve{walkFwd && <span style={{ marginLeft: 8, color: "#ffaa00" }}>· Walk-forward split at day 63</span>}
              </div>
              <div style={{ position: "relative" }}>
                <CandleChart candles={equityCandles} width={1130} height={200} pair="Portfolio Equity vs BTC HODL" interval="1D" showVolume={false} showGrid />
                {walkFwd && (
                  <div style={{ position: "absolute", top: 0, bottom: 0, left: "70%", width: 2, background: "rgba(255,170,0,0.6)", borderLeft: "2px dashed rgba(255,170,0,0.4)" }}>
                    <span style={{ position: "absolute", top: 8, left: 6, fontSize: 10, color: "#ffaa00", fontFamily: "var(--u2-font-mono)", whiteSpace: "nowrap" }}>Out-of-sample →</span>
                  </div>
                )}
              </div>
            </div>

            {/* Heatmap + Exchange selector + Trade journal */}
            <div style={{ display: "flex", gap: 12 }}>
              <div style={{ width: 240, flexShrink: 0 }}>
                <div style={{ fontSize: 12, color: "#64748b", fontFamily: "var(--u2-font-mono)", textTransform: "uppercase", letterSpacing: "0.1em", marginBottom: 6 }}>Monthly Returns</div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 3 }}>
                  {_months.map(function(m, i) {
                    const v = _btHeat[i];
                    return (
                      <div key={m} style={{
                        padding: "8px 4px", borderRadius: 6, textAlign: "center",
                        background: v >= 0 ? "rgba(0,255,136," + Math.min(0.4, v / 12 * 0.4 + 0.08) + ")" : "rgba(255,51,102," + Math.min(0.4, Math.abs(v) / 12 * 0.4 + 0.08) + ")",
                        border: "1px solid " + (v >= 0 ? "rgba(0,255,136,0.2)" : "rgba(255,51,102,0.2)"),
                      }}>
                        <div style={{ fontSize: 9, color: "#94a3b8", fontFamily: "var(--u2-font-mono)", marginBottom: 2 }}>{m}</div>
                        <div style={{ fontSize: 11, fontFamily: "var(--u2-font-mono)", color: v >= 0 ? "#00ff88" : "#ff3366", fontWeight: 600 }}>{v >= 0 ? "+" : ""}{v.toFixed(1)}%</div>
                      </div>
                    );
                  })}
                </div>
                <div style={{ marginTop: 12 }}>
                  <div style={{ fontSize: 12, color: "#64748b", fontFamily: "var(--u2-font-mono)", textTransform: "uppercase", letterSpacing: "0.1em", marginBottom: 6 }}>Data Source</div>
                  <ExchangeLogoPicker value={exchange} onChange={setExchange} />
                </div>
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 12, color: "#64748b", fontFamily: "var(--u2-font-mono)", textTransform: "uppercase", letterSpacing: "0.1em", marginBottom: 6 }}>Trade Journal</div>
                <Table columns={_btCols} rows={_BT_TRADES} dense stickyHeader />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   4. INDICATORS PAGE — Chart workbench
   ═══════════════════════════════════════════════════════════════ */
function IndicatorsPage({ mobile, onNav }) {
  const [sym, setSym]         = _trUs("BTC/USDT");
  const [tf, setTf]           = _trUs("1h");
  const [activeInds, setInds] = _trUs(_ACTIVE_INDS.map(function(ind) { return Object.assign({}, ind, { params: ind.params.map(function(p) { return Object.assign({}, p); }) }); }));
  const [openGrps, setOpen]   = _trUs(["Trend","Momentum"]);
  const [selInd, setSel]      = _trUs("RSI (14)");
  const [candles]             = _trUs(function() { return _genCandles(80, 67420, 0.01); });

  function toggleGrp(g) {
    setOpen(function(prev) { return prev.includes(g) ? prev.filter(function(x) { return x !== g; }) : prev.concat(g); });
  }
  function addInd(name) {
    if (!activeInds.find(function(i) { return i.name === name; })) {
      setInds(function(prev) { return prev.concat({ name: name, params: [{ k: "Period", val: 14, min: 2, max: 100 }] }); });
    }
    setSel(name);
  }
  function updateParam(indName, paramK, val) {
    setInds(function(prev) { return prev.map(function(ind) {
      if (ind.name !== indName) return ind;
      return Object.assign({}, ind, { params: ind.params.map(function(p) { return p.k === paramK ? Object.assign({}, p, { val: val }) : p; }) });
    }); });
  }

  const selIndData = activeInds.find(function(i) { return i.name === selInd; });

  if (mobile) {
    return (
      <div style={{ display: "flex", flexDirection: "column", background: "#000", overflowY: "auto" }}>
        <MobileTopBar screen="indicators" onMenu={function() {}} />
        <div style={{ padding: 8 }}>
          <CandleChart candles={candles} width={337} height={220} pair={sym} interval={tf.toUpperCase()} showVolume />
        </div>
        <div style={{ padding: "8px 12px", display: "flex", flexWrap: "wrap", gap: 6 }}>
          {activeInds.map(function(ind) { return <Chip key={ind.name} selected>{ind.name}</Chip>; })}
        </div>
      </div>
    );
  }

  return (
    <div style={{ display: "flex", height: "100vh", background: "#000", overflow: "hidden" }}>
      <PlatformNav active="indicators" onNav={onNav} />
      <div style={{ flex: 1, display: "flex", overflow: "hidden" }}>

        {/* ── Left dock: Catalog ─────────────────────────── */}
        <div style={{ width: 200, flexShrink: 0, borderRight: "1px solid rgba(255,255,255,0.05)", display: "flex", flexDirection: "column", overflow: "hidden" }}>
          <_SectionHead title="Indicators" />
          <div style={{ overflowY: "auto", flex: 1 }}>
            {_IND_CATALOG.map(function(cat) {
              const open = openGrps.includes(cat.grp);
              return (
                <div key={cat.grp}>
                  <button onClick={function() { toggleGrp(cat.grp); }} style={{ width: "100%", display: "flex", alignItems: "center", justifyContent: "space-between", padding: "8px 12px", background: "rgba(255,255,255,0.02)", border: 0, borderBottom: "1px solid rgba(255,255,255,0.04)", color: "#fff", fontSize: 12, fontWeight: 600, cursor: "pointer" }}>
                    {cat.grp}
                    <window.Icon name={open ? "ChevronUp" : "ChevronDown"} size={12} style={{ color: "#475569" }} />
                  </button>
                  {open && cat.items.map(function(item) {
                    const active = !!activeInds.find(function(i) { return i.name === item; });
                    return (
                      <button key={item} onClick={function() { addInd(item); }} style={{
                        width: "100%", display: "flex", alignItems: "center", justifyContent: "space-between",
                        padding: "7px 14px", background: active ? "rgba(0,240,255,0.05)" : "transparent",
                        border: 0, borderBottom: "1px solid rgba(255,255,255,0.025)",
                        color: active ? "#00f0ff" : "#94a3b8", fontSize: 12, cursor: "pointer", textAlign: "left",
                      }}>
                        {item}
                        {active && <window.Icon name="Check" size={11} style={{ color: "#00f0ff" }} />}
                      </button>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>

        {/* ── Center: Chart ───────────────────────────────── */}
        <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>
          {/* Controls */}
          <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 12px", borderBottom: "1px solid rgba(255,255,255,0.05)", flexShrink: 0 }}>
            <Select value={sym} onChange={setSym} options={["BTC/USDT","ETH/USDT","SOL/USDT"].map(function(s) { return { value: s, label: s }; })} style={{ width: 150 }} />
            <Select value={tf} onChange={setTf} options={["1m","5m","15m","1h","4h","1D"].map(function(s) { return { value: s, label: s }; })} style={{ width: 80 }} />
            <div style={{ flex: 1, display: "flex", gap: 4, flexWrap: "wrap" }}>
              {activeInds.map(function(ind) {
                return (
                  <Chip key={ind.name} selected={selInd === ind.name} onClick={function() { setSel(ind.name); }} onRemove={function() { setInds(function(prev) { return prev.filter(function(i) { return i.name !== ind.name; }); }); }}>
                    {ind.name}
                  </Chip>
                );
              })}
            </div>
            <Button variant="secondary" size="sm" leading="Bookmark">Save Setup</Button>
            <Button variant="ghost" size="sm" leading="Share2">Share</Button>
          </div>
          {/* Chart */}
          <div style={{ flex: 1, padding: 8, overflow: "hidden" }}>
            <CandleChart candles={candles} width={700} height={390} pair={sym} interval={tf.toUpperCase()} showVolume showGrid />
          </div>
        </div>

        {/* ── Right dock: Config ─────────────────────────── */}
        <div style={{ width: 260, flexShrink: 0, borderLeft: "1px solid rgba(255,255,255,0.05)", display: "flex", flexDirection: "column", overflow: "hidden" }}>
          <_SectionHead title="Config" sub={selInd || "Select an indicator"} />
          <div style={{ flex: 1, overflowY: "auto", padding: 14, display: "flex", flexDirection: "column", gap: 14 }}>
            {selIndData ? selIndData.params.map(function(p) {
              return (
                <div key={p.k}>
                  <Slider label={p.k} value={p.val} min={p.min} max={p.max} step={1} suffix="" onChange={function(v) { updateParam(selInd, p.k, v); }} />
                </div>
              );
            }) : (
              <div style={{ fontSize: 12, color: "#475569" }}>Click an indicator in the catalog or on the chart to configure it.</div>
            )}
            {selIndData && (
              <div style={{ display: "flex", gap: 6, fontSize: 12, fontFamily: "var(--u2-font-mono)", color: "#64748b", borderTop: "1px solid rgba(255,255,255,0.05)", paddingTop: 12, flexDirection: "column" }}>
                <div style={{ fontWeight: 600, color: "#94a3b8", marginBottom: 4 }}>Style</div>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                  <span>Color</span>
                  <div style={{ width: 20, height: 20, borderRadius: 4, background: "#00f0ff", border: "1px solid rgba(255,255,255,0.1)", cursor: "pointer" }} />
                </div>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                  <span>Thickness</span>
                  <Slider value={2} min={1} max={5} step={1} onChange={function() {}} style={{ width: 100 }} />
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ── Export ───────────────────────────────────────────────────── */
Object.assign(window, { TradingPage, AnalysisPage, BacktestPage, IndicatorsPage });
