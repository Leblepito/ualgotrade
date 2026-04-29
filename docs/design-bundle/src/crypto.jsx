/* ══════════════════════════════════════════════════════════════════
   u2Algo Crypto-Domain Components (14 signature components)
   Not found in generic design systems — the trading UI vocabulary
   ══════════════════════════════════════════════════════════════════ */
const { useState: _us, useEffect: _ue, useRef: _ur, useMemo: _um, useCallback: _uc } = React;
const _t = window.u2tokens;
const { Icon: _ICN } = window;

/* ════════════════════════════════════════════════════════════════
   1. PriceCell — live animated, flash on change
   ════════════════════════════════════════════════════════════════ */
function PriceCell({ price, prev, decimals = 2, suffix = "", mono = true, size = "md" }) {
  const [flash, setFlash] = _us(null);
  const prevRef = _ur(prev ?? price);
  _ue(() => {
    if (prevRef.current !== price) {
      setFlash(price > prevRef.current ? "up" : "down");
      prevRef.current = price;
      const id = setTimeout(() => setFlash(null), 600);
      return () => clearTimeout(id);
    }
  }, [price]);
  const fs = { sm: 13, md: 15, lg: 20, xl: 28 }[size];
  const color = flash === "up" ? _t.green : flash === "down" ? _t.red : "#fff";
  return (
    <span style={{
      display: "inline-flex", alignItems: "baseline", gap: 2,
      fontFamily: mono ? "var(--u2-font-mono)" : "inherit",
      fontVariantNumeric: "tabular-nums",
      fontSize: fs, color,
      padding: flash ? "2px 6px" : "0",
      margin: flash ? "-2px -6px" : 0,
      borderRadius: 4,
      background: flash === "up" ? "rgba(0,255,136,0.12)" : flash === "down" ? "rgba(255,51,102,0.12)" : "transparent",
      transition: "color 400ms, background 600ms ease-out",
      fontWeight: 500,
    }}>
      {price.toLocaleString(undefined, { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}
      {suffix && <span style={{ fontSize: fs * 0.7, color: _t.textMuted, marginLeft: 2 }}>{suffix}</span>}
    </span>
  );
}

/* ════════════════════════════════════════════════════════════════
   2. CandleChart — lightweight OHLC wrapper (SVG)
   ════════════════════════════════════════════════════════════════ */
function CandleChart({ candles, width = 640, height = 260, showVolume = true, showGrid = true, pair = "BTC/USDT", interval = "1H" }) {
  const priceH = showVolume ? height * 0.72 : height;
  const volH = showVolume ? height - priceH - 4 : 0;
  const min = Math.min(...candles.map(c => c.l));
  const max = Math.max(...candles.map(c => c.h));
  const pad = (max - min) * 0.08;
  const y0 = min - pad, y1 = max + pad;
  const bw = width / candles.length * 0.6;
  const vMax = Math.max(...candles.map(c => c.v || 0));

  return (
    <div style={{ position: "relative", borderRadius: 12, border: "1px solid rgba(255,255,255,0.06)", background: "rgba(0,0,0,0.25)", overflow: "hidden" }}>
      <div style={{ display: "flex", justifyContent: "space-between", padding: "10px 14px", borderBottom: "1px solid rgba(255,255,255,0.05)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12 }}>
          <_ICN name="ChartCandlestick" size={14} style={{ color: _t.cyan }} />
          <span style={{ fontFamily: "var(--u2-font-display)", fontWeight: 600, color: "#fff" }}>{pair}</span>
          <span style={{ padding: "1px 6px", borderRadius: 4, background: "rgba(255,255,255,0.06)", color: _t.textMuted, fontFamily: "var(--u2-font-mono)", fontSize: 10 }}>{interval}</span>
        </div>
        <div style={{ display: "flex", gap: 10, fontSize: 11, fontFamily: "var(--u2-font-mono)", color: _t.textMuted }}>
          <span>O <span style={{ color: "#fff" }}>{candles[candles.length-1].o.toFixed(2)}</span></span>
          <span>H <span style={{ color: _t.green }}>{candles[candles.length-1].h.toFixed(2)}</span></span>
          <span>L <span style={{ color: _t.red }}>{candles[candles.length-1].l.toFixed(2)}</span></span>
          <span>C <span style={{ color: "#fff" }}>{candles[candles.length-1].c.toFixed(2)}</span></span>
        </div>
      </div>
      <svg width={width} height={height} style={{ display: "block" }}>
        {showGrid && [0.2, 0.4, 0.6, 0.8].map(r => (
          <line key={r} x1="0" x2={width} y1={r * priceH} y2={r * priceH} stroke="rgba(255,255,255,0.04)" strokeDasharray="2 4" />
        ))}
        {candles.map((c, i) => {
          const x = i * (width / candles.length) + (width / candles.length - bw) / 2;
          const yH = priceH - ((c.h - y0) / (y1 - y0)) * priceH;
          const yL = priceH - ((c.l - y0) / (y1 - y0)) * priceH;
          const yO = priceH - ((c.o - y0) / (y1 - y0)) * priceH;
          const yC = priceH - ((c.c - y0) / (y1 - y0)) * priceH;
          const up = c.c >= c.o;
          const col = up ? _t.green : _t.red;
          return (
            <g key={i}>
              <line x1={x + bw/2} x2={x + bw/2} y1={yH} y2={yL} stroke={col} strokeWidth={1} />
              <rect x={x} y={Math.min(yO, yC)} width={bw} height={Math.max(Math.abs(yC - yO), 1)} fill={col} opacity={up ? 0.95 : 0.9} />
              {showVolume && c.v != null && (
                <rect x={x} y={priceH + 4 + (volH - (c.v / vMax) * volH)} width={bw} height={(c.v / vMax) * volH}
                  fill={col} opacity="0.35" />
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

/* ════════════════════════════════════════════════════════════════
   3. OrderBookDepth
   ════════════════════════════════════════════════════════════════ */
function OrderBookDepth({ bids, asks, precision = 2, spread }) {
  const maxBid = Math.max(...bids.map(b => b.total));
  const maxAsk = Math.max(...asks.map(a => a.total));
  const maxT = Math.max(maxBid, maxAsk);
  const row = (side) => (r, i) => {
    const w = (r.total / maxT) * 100;
    const color = side === "bid" ? _t.green : _t.red;
    return (
      <div key={i} style={{ position: "relative", display: "grid", gridTemplateColumns: "1fr 1fr 1fr", padding: "3px 10px", fontSize: 12, fontFamily: "var(--u2-font-mono)", fontVariantNumeric: "tabular-nums" }}>
        <div style={{ position: "absolute", [side === "bid" ? "right" : "left"]: 0, top: 0, bottom: 0, width: `${w}%`,
          background: `${color}14`, borderLeft: side === "ask" ? `2px solid ${color}44` : "none", borderRight: side === "bid" ? `2px solid ${color}44` : "none" }} />
        <span style={{ color, position: "relative" }}>{r.price.toFixed(precision)}</span>
        <span style={{ color: "#fff", textAlign: "right", position: "relative" }}>{r.size.toFixed(4)}</span>
        <span style={{ color: _t.textMuted, textAlign: "right", position: "relative" }}>{r.total.toFixed(3)}</span>
      </div>
    );
  };
  return (
    <div style={{ borderRadius: 12, border: "1px solid rgba(255,255,255,0.06)", background: "rgba(0,0,0,0.25)", overflow: "hidden", fontSize: 12 }}>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", padding: "8px 10px", background: "rgba(255,255,255,0.02)", borderBottom: "1px solid rgba(255,255,255,0.05)", fontSize: 10, color: _t.textMuted, fontFamily: "var(--u2-font-mono)", textTransform: "uppercase", letterSpacing: "0.08em" }}>
        <span>Price</span><span style={{ textAlign: "right" }}>Size</span><span style={{ textAlign: "right" }}>Total</span>
      </div>
      <div>{asks.slice().reverse().map(row("ask"))}</div>
      <div style={{ padding: "8px 10px", textAlign: "center", background: "rgba(0,240,255,0.04)", borderTop: "1px solid rgba(255,255,255,0.04)", borderBottom: "1px solid rgba(255,255,255,0.04)", color: _t.cyan, fontFamily: "var(--u2-font-mono)", fontWeight: 600, fontSize: 13, fontVariantNumeric: "tabular-nums" }}>
        {spread} <span style={{ color: _t.textMuted, fontWeight: 400, fontSize: 10, marginLeft: 6 }}>SPREAD</span>
      </div>
      <div>{bids.map(row("bid"))}</div>
    </div>
  );
}

/* ════════════════════════════════════════════════════════════════
   4. PositionRow — long/short badge, P&L color-coded
   ════════════════════════════════════════════════════════════════ */
function PositionRow({ symbol, side, size, entry, mark, pnl, pnlPct, lev }) {
  const positive = pnl >= 0;
  return (
    <div style={{ display: "grid", gridTemplateColumns: "minmax(100px,1.2fr) 70px 1fr 1fr 1fr 1fr 80px", padding: "12px 14px",
      alignItems: "center", gap: 12, borderBottom: "1px solid rgba(255,255,255,0.04)" }}>
      <div>
        <div style={{ display: "flex", alignItems: "center", gap: 6, fontWeight: 600, color: "#fff", fontFamily: "var(--u2-font-display)" }}>
          {symbol}
          {lev && <span style={{ fontSize: 10, padding: "1px 5px", background: "rgba(255,170,0,0.12)", color: _t.yellow, borderRadius: 4, fontFamily: "var(--u2-font-mono)", fontWeight: 700 }}>{lev}×</span>}
        </div>
      </div>
      <span style={{
        display: "inline-flex", alignItems: "center", gap: 3,
        padding: "3px 8px", borderRadius: 4,
        background: side === "LONG" ? "rgba(0,255,136,0.12)" : "rgba(255,51,102,0.12)",
        color: side === "LONG" ? _t.green : _t.red,
        fontSize: 10, fontWeight: 700, letterSpacing: "0.06em",
        fontFamily: "var(--u2-font-mono)",
      }}>
        <_ICN name={side === "LONG" ? "ArrowUp" : "ArrowDown"} size={10} strokeWidth={3} />
        {side}
      </span>
      <span style={{ fontFamily: "var(--u2-font-mono)", color: "#fff", fontVariantNumeric: "tabular-nums", fontSize: 13 }}>{size}</span>
      <span style={{ fontFamily: "var(--u2-font-mono)", color: _t.textSecondary, fontVariantNumeric: "tabular-nums", fontSize: 13 }}>{entry}</span>
      <PriceCell price={mark} decimals={2} />
      <div style={{ fontFamily: "var(--u2-font-mono)", color: positive ? _t.green : _t.red, fontVariantNumeric: "tabular-nums", fontSize: 13, fontWeight: 600 }}>
        {positive ? "+" : ""}${Math.abs(pnl).toFixed(2)}
        <div style={{ fontSize: 11, opacity: 0.7 }}>{positive ? "+" : ""}{pnlPct.toFixed(2)}%</div>
      </div>
      <button style={{ padding: "6px 10px", fontSize: 11, background: "rgba(255,51,102,0.1)", color: _t.red, border: "1px solid rgba(255,51,102,0.3)", borderRadius: 6, fontWeight: 600, cursor: "pointer", fontFamily: "var(--u2-font-sans)" }}>Close</button>
    </div>
  );
}

/* ════════════════════════════════════════════════════════════════
   5. BotStatusCard — pulsing status dot, uptime counter
   ════════════════════════════════════════════════════════════════ */
function BotStatusCard({ name, strategy, status = "live", uptime = "3d 14h", pnl24h = 0, trades24h = 0, symbol = "BTC/USDT", onToggle }) {
  const statusMap = {
    live:    { color: _t.green,  label: "LIVE",    pulse: true },
    paused:  { color: _t.yellow, label: "PAUSED",  pulse: false },
    stopped: { color: _t.red,    label: "STOPPED", pulse: false },
    backtest:{ color: _t.purple, label: "BACKTEST",pulse: true },
  }[status];
  const positive = pnl24h >= 0;
  return (
    <div style={{ padding: 16, borderRadius: 14, background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.06)", position: "relative", overflow: "hidden" }}>
      {status === "live" && <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: 1, background: `linear-gradient(90deg, transparent, ${statusMap.color}, transparent)` }} />}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span style={{ position: "relative", display: "inline-flex", width: 8, height: 8 }}>
              {statusMap.pulse && <span style={{ position: "absolute", inset: 0, borderRadius: 999, background: statusMap.color, animation: "ping 2s ease-out infinite", opacity: 0.5 }} />}
              <span style={{ position: "relative", width: 8, height: 8, borderRadius: 999, background: statusMap.color, boxShadow: `0 0 8px ${statusMap.color}` }} />
            </span>
            <span style={{ fontWeight: 600, color: "#fff", fontFamily: "var(--u2-font-display)" }}>{name}</span>
            <span style={{ fontSize: 10, padding: "1px 6px", borderRadius: 4, background: `${statusMap.color}14`, color: statusMap.color, fontFamily: "var(--u2-font-mono)", fontWeight: 700 }}>{statusMap.label}</span>
          </div>
          <div style={{ marginTop: 4, fontSize: 12, color: _t.textMuted, fontFamily: "var(--u2-font-mono)" }}>{strategy} · {symbol}</div>
        </div>
        <button onClick={onToggle} style={{ width: 28, height: 28, borderRadius: 8, border: 0, background: "rgba(255,255,255,0.04)", color: "#fff", cursor: "pointer", display: "grid", placeItems: "center" }}>
          <_ICN name={status === "live" ? "Pause" : "Play"} size={13} />
        </button>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8, paddingTop: 10, borderTop: "1px solid rgba(255,255,255,0.04)" }}>
        <div><div style={{ fontSize: 10, color: _t.textMuted, fontFamily: "var(--u2-font-mono)", textTransform: "uppercase", letterSpacing: "0.08em" }}>Uptime</div><div style={{ fontSize: 13, color: "#fff", fontFamily: "var(--u2-font-mono)", fontVariantNumeric: "tabular-nums", marginTop: 2 }}>{uptime}</div></div>
        <div><div style={{ fontSize: 10, color: _t.textMuted, fontFamily: "var(--u2-font-mono)", textTransform: "uppercase", letterSpacing: "0.08em" }}>24h PnL</div><div style={{ fontSize: 13, color: positive ? _t.green : _t.red, fontFamily: "var(--u2-font-mono)", fontVariantNumeric: "tabular-nums", marginTop: 2, fontWeight: 600 }}>{positive ? "+" : ""}${pnl24h.toFixed(2)}</div></div>
        <div><div style={{ fontSize: 10, color: _t.textMuted, fontFamily: "var(--u2-font-mono)", textTransform: "uppercase", letterSpacing: "0.08em" }}>Trades</div><div style={{ fontSize: 13, color: "#fff", fontFamily: "var(--u2-font-mono)", fontVariantNumeric: "tabular-nums", marginTop: 2 }}>{trades24h}</div></div>
      </div>
    </div>
  );
}

/* ════════════════════════════════════════════════════════════════
   6. SignalCard — confidence gauge, agent consensus pills
   ════════════════════════════════════════════════════════════════ */
function SignalCard({ symbol, direction, confidence, agents = [], timeframe = "4H", entry, target, stop, ts = "2m ago" }) {
  const isLong = direction === "LONG";
  return (
    <div style={{ padding: 16, borderRadius: 14, background: "rgba(255,255,255,0.03)", border: `1px solid ${isLong ? "rgba(0,255,136,0.15)" : "rgba(255,51,102,0.15)"}`, position: "relative", overflow: "hidden" }}>
      <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: 2, background: isLong ? _t.green : _t.red, boxShadow: `0 0 12px ${isLong ? _t.green : _t.red}` }} />
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span style={{ fontFamily: "var(--u2-font-display)", fontWeight: 700, color: "#fff", fontSize: 16 }}>{symbol}</span>
            <span style={{ padding: "2px 7px", borderRadius: 4, background: isLong ? "rgba(0,255,136,0.12)" : "rgba(255,51,102,0.12)", color: isLong ? _t.green : _t.red, fontSize: 10, fontWeight: 700, fontFamily: "var(--u2-font-mono)", letterSpacing: "0.08em" }}>
              {direction}
            </span>
            <span style={{ fontSize: 10, color: _t.textMuted, fontFamily: "var(--u2-font-mono)" }}>{timeframe}</span>
          </div>
          <div style={{ fontSize: 11, color: _t.textMuted, marginTop: 3, fontFamily: "var(--u2-font-mono)" }}>{ts}</div>
        </div>
        <ConfidenceGauge value={confidence} />
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8, marginTop: 14, padding: "10px 0", borderTop: "1px solid rgba(255,255,255,0.04)", borderBottom: "1px solid rgba(255,255,255,0.04)" }}>
        <div><div style={{ fontSize: 10, color: _t.textMuted, fontFamily: "var(--u2-font-mono)", textTransform: "uppercase", letterSpacing: "0.08em" }}>Entry</div><div style={{ color: "#fff", fontFamily: "var(--u2-font-mono)", fontVariantNumeric: "tabular-nums", fontSize: 13, marginTop: 2 }}>{entry}</div></div>
        <div><div style={{ fontSize: 10, color: _t.textMuted, fontFamily: "var(--u2-font-mono)", textTransform: "uppercase", letterSpacing: "0.08em" }}>Target</div><div style={{ color: _t.green, fontFamily: "var(--u2-font-mono)", fontVariantNumeric: "tabular-nums", fontSize: 13, marginTop: 2 }}>{target}</div></div>
        <div><div style={{ fontSize: 10, color: _t.textMuted, fontFamily: "var(--u2-font-mono)", textTransform: "uppercase", letterSpacing: "0.08em" }}>Stop</div><div style={{ color: _t.red, fontFamily: "var(--u2-font-mono)", fontVariantNumeric: "tabular-nums", fontSize: 13, marginTop: 2 }}>{stop}</div></div>
      </div>
      <div style={{ marginTop: 12 }}>
        <div style={{ fontSize: 10, color: _t.textMuted, fontFamily: "var(--u2-font-mono)", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 6 }}>Agent Consensus</div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
          {agents.map((a, i) => (
            <span key={i} style={{ padding: "2px 7px", borderRadius: 4, fontSize: 10, fontWeight: 600, fontFamily: "var(--u2-font-mono)",
              background: a.vote === "LONG" ? "rgba(0,255,136,0.10)" : a.vote === "SHORT" ? "rgba(255,51,102,0.10)" : "rgba(148,163,184,0.10)",
              color: a.vote === "LONG" ? _t.green : a.vote === "SHORT" ? _t.red : _t.textMuted,
              border: `1px solid ${a.vote === "LONG" ? "rgba(0,255,136,0.18)" : a.vote === "SHORT" ? "rgba(255,51,102,0.18)" : "rgba(148,163,184,0.18)"}` }}>
              {a.name}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

function ConfidenceGauge({ value = 0, size = 52 }) {
  const r = size / 2 - 5;
  const c = 2 * Math.PI * r;
  const color = value >= 75 ? _t.green : value >= 50 ? _t.cyan : value >= 25 ? _t.yellow : _t.red;
  return (
    <div style={{ position: "relative", width: size, height: size }}>
      <svg width={size} height={size} style={{ transform: "rotate(-90deg)" }}>
        <circle cx={size/2} cy={size/2} r={r} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="4" />
        <circle cx={size/2} cy={size/2} r={r} fill="none" stroke={color} strokeWidth="4" strokeLinecap="round"
          strokeDasharray={`${(value/100) * c} ${c}`} style={{ filter: `drop-shadow(0 0 4px ${color})`, transition: "stroke-dasharray 600ms cubic-bezier(0.22,1,0.36,1)" }} />
      </svg>
      <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", fontFamily: "var(--u2-font-mono)", fontVariantNumeric: "tabular-nums", color: "#fff", fontSize: 12, fontWeight: 700 }}>{value}%</div>
    </div>
  );
}

/* ════════════════════════════════════════════════════════════════
   7. RiskGauge — circular, semantic color
   ════════════════════════════════════════════════════════════════ */
function RiskGauge({ value = 50, label = "Risk", size = 120 }) {
  const pct = Math.max(0, Math.min(100, value));
  // semicircle arc
  const r = size / 2 - 10;
  const cx = size / 2, cy = size / 2 + 8;
  const startA = Math.PI, endA = 2 * Math.PI;
  const valA = startA + (endA - startA) * (pct / 100);
  const arc = (a0, a1) => {
    const x0 = cx + r * Math.cos(a0), y0 = cy + r * Math.sin(a0);
    const x1 = cx + r * Math.cos(a1), y1 = cy + r * Math.sin(a1);
    const large = (a1 - a0) > Math.PI ? 1 : 0;
    return `M ${x0} ${y0} A ${r} ${r} 0 ${large} 1 ${x1} ${y1}`;
  };
  const color = pct < 33 ? _t.green : pct < 66 ? _t.yellow : _t.red;
  return (
    <div style={{ display: "inline-flex", flexDirection: "column", alignItems: "center", padding: 12 }}>
      <svg width={size} height={size * 0.7}>
        <defs>
          <linearGradient id="rg-grad" x1="0" x2="1">
            <stop offset="0%" stopColor={_t.green} />
            <stop offset="50%" stopColor={_t.yellow} />
            <stop offset="100%" stopColor={_t.red} />
          </linearGradient>
        </defs>
        <path d={arc(startA, endA)} fill="none" stroke="url(#rg-grad)" strokeWidth="8" strokeLinecap="round" opacity="0.18" />
        <path d={arc(startA, valA)} fill="none" stroke={color} strokeWidth="8" strokeLinecap="round" style={{ filter: `drop-shadow(0 0 6px ${color})` }} />
      </svg>
      <div style={{ marginTop: -30, textAlign: "center" }}>
        <div style={{ fontSize: 28, fontFamily: "var(--u2-font-mono)", fontVariantNumeric: "tabular-nums", color: "#fff", fontWeight: 600, letterSpacing: "-0.02em" }}>{pct}</div>
        <div style={{ fontSize: 10, color: _t.textMuted, fontFamily: "var(--u2-font-mono)", textTransform: "uppercase", letterSpacing: "0.1em" }}>{label}</div>
      </div>
    </div>
  );
}

/* ════════════════════════════════════════════════════════════════
   8. DrawdownMeter
   ════════════════════════════════════════════════════════════════ */
function DrawdownMeter({ current = -3.2, max = -12.5, limit = -20 }) {
  const pctCurrent = Math.min(100, Math.abs(current / limit) * 100);
  const pctMax = Math.min(100, Math.abs(max / limit) * 100);
  return (
    <div style={{ padding: 14, borderRadius: 12, background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.06)" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 10 }}>
        <div>
          <div style={{ fontSize: 10, color: _t.textMuted, fontFamily: "var(--u2-font-mono)", textTransform: "uppercase", letterSpacing: "0.1em" }}>Drawdown</div>
          <div style={{ fontSize: 20, fontFamily: "var(--u2-font-mono)", fontVariantNumeric: "tabular-nums", color: _t.red, fontWeight: 600, marginTop: 2 }}>{current.toFixed(2)}%</div>
        </div>
        <div style={{ textAlign: "right", fontSize: 11, fontFamily: "var(--u2-font-mono)", color: _t.textMuted }}>
          <div>MAX <span style={{ color: "#fff" }}>{max.toFixed(2)}%</span></div>
          <div>LIMIT <span style={{ color: _t.yellow }}>{limit.toFixed(2)}%</span></div>
        </div>
      </div>
      <div style={{ position: "relative", height: 8, background: "rgba(255,51,102,0.08)", borderRadius: 4, overflow: "hidden" }}>
        <div style={{ position: "absolute", inset: 0, background: "linear-gradient(90deg, rgba(0,255,136,0.25), rgba(255,170,0,0.25), rgba(255,51,102,0.25))" }} />
        <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: `${pctMax}%`, background: "rgba(255,255,255,0.10)", borderRight: "2px solid rgba(255,255,255,0.3)" }} />
        <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: `${pctCurrent}%`, background: `linear-gradient(90deg, ${_t.red}88, ${_t.red})`, boxShadow: `0 0 8px ${_t.red}66` }} />
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", marginTop: 4, fontSize: 9, fontFamily: "var(--u2-font-mono)", color: _t.textMuted }}>
        <span>0%</span><span>{(limit/2).toFixed(0)}%</span><span>{limit.toFixed(0)}%</span>
      </div>
    </div>
  );
}

/* ════════════════════════════════════════════════════════════════
   9. TickerStrip — auto-scrolling, pause-on-hover
   ════════════════════════════════════════════════════════════════ */
function TickerStrip({ tickers = [] }) {
  const [paused, setPaused] = _us(false);
  const doubled = [...tickers, ...tickers];
  return (
    <div
      style={{ position: "relative", overflow: "hidden", borderTop: "1px solid rgba(255,255,255,0.06)", borderBottom: "1px solid rgba(255,255,255,0.06)", background: "rgba(255,255,255,0.02)" }}
      onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}
    >
      <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 64, background: "linear-gradient(90deg, #000, transparent)", zIndex: 2, pointerEvents: "none" }} />
      <div style={{ position: "absolute", right: 0, top: 0, bottom: 0, width: 64, background: "linear-gradient(-90deg, #000, transparent)", zIndex: 2, pointerEvents: "none" }} />
      <div style={{ display: "flex", animation: "hero-ticker-scroll 50s linear infinite", animationPlayState: paused ? "paused" : "running" }}>
        {doubled.map((tk, i) => (
          <div key={i} style={{ display: "inline-flex", alignItems: "center", gap: 10, padding: "10px 20px", flexShrink: 0 }}>
            <span style={{ fontFamily: "var(--u2-font-display)", fontWeight: 700, color: "#fff", fontSize: 13 }}>{tk.symbol}</span>
            <span style={{ fontFamily: "var(--u2-font-mono)", fontVariantNumeric: "tabular-nums", color: "#fff", fontSize: 13 }}>${tk.price}</span>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 2, color: tk.change >= 0 ? _t.green : _t.red, fontFamily: "var(--u2-font-mono)", fontVariantNumeric: "tabular-nums", fontSize: 12, fontWeight: 600 }}>
              <_ICN name={tk.change >= 0 ? "TrendingUp" : "TrendingDown"} size={11} />
              {tk.change >= 0 ? "+" : ""}{tk.change.toFixed(2)}%
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ════════════════════════════════════════════════════════════════
   10. ConsensusViewer — 8-agent vote visualization
   ════════════════════════════════════════════════════════════════ */
function ConsensusViewer({ agents = [], decision = "LONG", confidence = 72 }) {
  const longs = agents.filter(a => a.vote === "LONG").length;
  const shorts = agents.filter(a => a.vote === "SHORT").length;
  const hold = agents.filter(a => a.vote === "HOLD").length;
  return (
    <div style={{ padding: 18, borderRadius: 14, background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.06)" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <_ICN name="BrainCircuit" size={16} style={{ color: _t.purple }} />
          <span style={{ fontFamily: "var(--u2-font-display)", fontWeight: 600, color: "#fff" }}>Agent Consensus</span>
        </div>
        <div style={{ display: "flex", gap: 4 }}>
          <span style={{ fontSize: 10, padding: "2px 7px", borderRadius: 4, background: "rgba(0,255,136,0.1)", color: _t.green, fontFamily: "var(--u2-font-mono)", fontWeight: 700 }}>{longs} LONG</span>
          <span style={{ fontSize: 10, padding: "2px 7px", borderRadius: 4, background: "rgba(148,163,184,0.1)", color: _t.textSecondary, fontFamily: "var(--u2-font-mono)", fontWeight: 700 }}>{hold} HOLD</span>
          <span style={{ fontSize: 10, padding: "2px 7px", borderRadius: 4, background: "rgba(255,51,102,0.1)", color: _t.red, fontFamily: "var(--u2-font-mono)", fontWeight: 700 }}>{shorts} SHORT</span>
        </div>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 8 }}>
        {agents.map((a, i) => {
          const color = a.vote === "LONG" ? _t.green : a.vote === "SHORT" ? _t.red : _t.textMuted;
          return (
            <div key={i} style={{ padding: 10, borderRadius: 10, background: `${color}08`, border: `1px solid ${color}22`, position: "relative" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontSize: 11, color: "#fff", fontWeight: 600 }}>{a.name}</span>
                <span style={{ width: 6, height: 6, borderRadius: 999, background: color, boxShadow: `0 0 6px ${color}` }} />
              </div>
              <div style={{ fontSize: 9, color: _t.textMuted, fontFamily: "var(--u2-font-mono)", textTransform: "uppercase", letterSpacing: "0.08em", marginTop: 2 }}>{a.vote}</div>
              <div style={{ height: 3, background: "rgba(255,255,255,0.06)", marginTop: 8, borderRadius: 2, overflow: "hidden" }}>
                <div style={{ width: `${a.weight}%`, height: "100%", background: color, boxShadow: `0 0 4px ${color}` }} />
              </div>
            </div>
          );
        })}
      </div>
      <div style={{ marginTop: 14, padding: "10px 14px", borderRadius: 10, background: `${decision === "LONG" ? "rgba(0,255,136,0.08)" : "rgba(255,51,102,0.08)"}`, border: `1px solid ${decision === "LONG" ? "rgba(0,255,136,0.2)" : "rgba(255,51,102,0.2)"}`, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div>
          <div style={{ fontSize: 10, color: _t.textMuted, fontFamily: "var(--u2-font-mono)", textTransform: "uppercase", letterSpacing: "0.1em" }}>Decision</div>
          <div style={{ fontFamily: "var(--u2-font-display)", fontWeight: 700, color: decision === "LONG" ? _t.green : _t.red, fontSize: 18, letterSpacing: "-0.01em" }}>{decision}</div>
        </div>
        <ConfidenceGauge value={confidence} size={50} />
      </div>
    </div>
  );
}

/* ════════════════════════════════════════════════════════════════
   11. ExchangeLogoPicker
   ════════════════════════════════════════════════════════════════ */
const EXCHANGES = [
  { id: "binance", name: "Binance", letter: "B", color: "#F0B90B" },
  { id: "bybit",   name: "Bybit",   letter: "Y", color: "#F7A600" },
  { id: "okx",     name: "OKX",     letter: "X", color: "#FFFFFF" },
  { id: "kraken",  name: "Kraken",  letter: "K", color: "#7C6DFA" },
];
function ExchangeLogoPicker({ value, onChange }) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 8 }}>
      {EXCHANGES.map((ex) => {
        const selected = ex.id === value;
        return (
          <button key={ex.id} onClick={() => onChange?.(ex.id)} style={{
            padding: 14, borderRadius: 12,
            background: selected ? `${ex.color}12` : "rgba(255,255,255,0.03)",
            border: `1px solid ${selected ? ex.color + "60" : "rgba(255,255,255,0.08)"}`,
            cursor: "pointer", display: "flex", flexDirection: "column", alignItems: "center", gap: 8,
            transition: "all 180ms",
            boxShadow: selected ? `0 0 18px ${ex.color}22` : "none",
          }}>
            <div style={{ width: 36, height: 36, borderRadius: 10, background: ex.color, display: "grid", placeItems: "center", fontFamily: "var(--u2-font-display)", fontWeight: 800, fontSize: 18, color: "#000" }}>{ex.letter}</div>
            <div style={{ fontSize: 12, color: selected ? "#fff" : _t.textSecondary, fontWeight: 600 }}>{ex.name}</div>
          </button>
        );
      })}
    </div>
  );
}

/* ════════════════════════════════════════════════════════════════
   12. LeverageSlider — with warning zones
   ════════════════════════════════════════════════════════════════ */
function LeverageSlider({ value = 3, onChange, max = 50 }) {
  const pct = (value / max) * 100;
  const zone = value <= 3 ? "safe" : value <= 10 ? "moderate" : value <= 25 ? "high" : "extreme";
  const zoneColor = { safe: _t.green, moderate: _t.cyan, high: _t.yellow, extreme: _t.red }[zone];
  const zoneLabel = { safe: "SAFE", moderate: "MODERATE", high: "HIGH RISK", extreme: "EXTREME" }[zone];
  return (
    <div style={{ padding: 14, borderRadius: 12, background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.06)" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 12 }}>
        <div>
          <div style={{ fontSize: 10, color: _t.textMuted, fontFamily: "var(--u2-font-mono)", textTransform: "uppercase", letterSpacing: "0.1em" }}>Leverage</div>
          <div style={{ fontSize: 28, fontFamily: "var(--u2-font-mono)", fontVariantNumeric: "tabular-nums", color: zoneColor, fontWeight: 600, letterSpacing: "-0.03em" }}>{value}×</div>
        </div>
        <span style={{ padding: "3px 8px", borderRadius: 4, fontSize: 10, fontWeight: 700, fontFamily: "var(--u2-font-mono)", background: `${zoneColor}18`, color: zoneColor, border: `1px solid ${zoneColor}33` }}>{zoneLabel}</span>
      </div>
      <div style={{ position: "relative", height: 14, display: "flex", alignItems: "center" }}>
        <div style={{ position: "absolute", left: 0, right: 0, height: 5, borderRadius: 3, background: "linear-gradient(90deg, rgba(0,255,136,0.25) 0%, rgba(0,255,136,0.25) 6%, rgba(0,240,255,0.25) 6%, rgba(0,240,255,0.25) 20%, rgba(255,170,0,0.25) 20%, rgba(255,170,0,0.25) 50%, rgba(255,51,102,0.30) 50%, rgba(255,51,102,0.30) 100%)" }} />
        <div style={{ position: "absolute", left: 0, width: `${pct}%`, height: 5, borderRadius: 3, background: `linear-gradient(90deg, ${_t.green}, ${zoneColor})`, boxShadow: `0 0 10px ${zoneColor}66` }} />
        <input type="range" min="1" max={max} step="1" value={value} onChange={(e) => onChange?.(Number(e.target.value))}
          style={{ position: "absolute", inset: 0, opacity: 0, width: "100%", cursor: "pointer" }} />
        <div style={{ position: "absolute", left: `calc(${pct}% - 10px)`, width: 20, height: 20, borderRadius: 999, background: "#fff", border: `3px solid ${zoneColor}`, boxShadow: `0 0 12px ${zoneColor}99`, pointerEvents: "none" }} />
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", marginTop: 6, fontSize: 10, fontFamily: "var(--u2-font-mono)", color: _t.textMuted }}>
        <span>1×</span><span>10×</span><span>25×</span><span>{max}×</span>
      </div>
      {value > 10 && (
        <div style={{ marginTop: 10, display: "flex", gap: 8, padding: "8px 10px", borderRadius: 8, background: `${zoneColor}10`, border: `1px solid ${zoneColor}33` }}>
          <_ICN name="AlertTriangle" size={14} style={{ color: zoneColor, flexShrink: 0, marginTop: 1 }} />
          <div style={{ fontSize: 11, color: _t.textSecondary, lineHeight: 1.5 }}>
            {value > 25 ? "Extreme leverage. Liquidation risk on minor price moves." : "High leverage amplifies losses. Ensure stops are tight."}
          </div>
        </div>
      )}
    </div>
  );
}

/* ════════════════════════════════════════════════════════════════
   13. KillSwitchBanner — dismissible, persistent
   ════════════════════════════════════════════════════════════════ */
function KillSwitchBanner({ reason = "Manual trigger", triggeredAt = "14:32 UTC", trader = "account-admin", onDismiss, onResume }) {
  return (
    <div style={{
      position: "relative", padding: "14px 18px", borderRadius: 12,
      background: "linear-gradient(90deg, rgba(255,51,102,0.18), rgba(255,51,102,0.06) 45%, rgba(255,170,0,0.06) 70%, transparent)",
      border: "1px solid rgba(255,51,102,0.4)",
      boxShadow: "0 0 30px rgba(255,51,102,0.15), inset 0 0 60px rgba(255,51,102,0.08)",
      overflow: "hidden",
    }}>
      <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: 2, background: `linear-gradient(90deg, ${_t.red}, transparent 60%)`, animation: "live-dot 2s ease-in-out infinite" }} />
      <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
        <div style={{ width: 40, height: 40, borderRadius: 10, background: "rgba(255,51,102,0.15)", border: "1px solid rgba(255,51,102,0.3)", display: "grid", placeItems: "center", color: _t.red, flexShrink: 0 }}>
          <_ICN name="Siren" size={20} strokeWidth={2} />
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span style={{ fontFamily: "var(--u2-font-display)", fontWeight: 700, color: "#fff", fontSize: 15, letterSpacing: "-0.01em" }}>KILL SWITCH ENGAGED</span>
            <span style={{ fontSize: 10, padding: "2px 6px", background: "rgba(255,51,102,0.2)", color: _t.red, borderRadius: 4, fontFamily: "var(--u2-font-mono)", fontWeight: 700 }}>ACTIVE</span>
          </div>
          <div style={{ fontSize: 12, color: _t.textSecondary, marginTop: 3 }}>
            All bots suspended. Reason: <span style={{ color: "#fff" }}>{reason}</span> · {triggeredAt} · by <span style={{ fontFamily: "var(--u2-font-mono)", color: _t.yellow }}>{trader}</span>
          </div>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <button onClick={onResume} style={{ padding: "8px 14px", borderRadius: 8, border: "1px solid rgba(255,255,255,0.15)", background: "rgba(255,255,255,0.04)", color: "#fff", fontSize: 12, fontWeight: 600, cursor: "pointer" }}>Resume trading</button>
          <button onClick={onDismiss} aria-label="Dismiss" style={{ width: 32, height: 32, borderRadius: 8, border: 0, background: "rgba(255,255,255,0.04)", color: _t.textSecondary, cursor: "pointer", display: "grid", placeItems: "center" }}>
            <_ICN name="X" size={14} />
          </button>
        </div>
      </div>
    </div>
  );
}

/* ════════════════════════════════════════════════════════════════
   14. PnlSparkline — 24h mini-chart for table rows
   ════════════════════════════════════════════════════════════════ */
function PnlSparkline({ data = [], width = 100, height = 28 }) {
  if (!data.length) return null;
  const positive = data[data.length - 1] >= data[0];
  const color = positive ? _t.green : _t.red;
  const min = Math.min(...data), max = Math.max(...data);
  const r = max - min || 1;
  const pts = data.map((v, i) => [i / (data.length - 1) * width, height - ((v - min) / r) * height]);
  const d = pts.map((p, i) => `${i === 0 ? "M" : "L"}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ");
  const fillD = d + ` L${width},${height} L0,${height} Z`;
  const id = "pnl-" + Math.random().toString(36).slice(2, 7);
  return (
    <svg width={width} height={height} style={{ display: "block" }}>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.35" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={fillD} fill={`url(#${id})`} />
      <path d={d} fill="none" stroke={color} strokeWidth="1.5" strokeLinecap="round" />
      <circle cx={pts[pts.length - 1][0]} cy={pts[pts.length - 1][1]} r="2" fill={color} style={{ filter: `drop-shadow(0 0 3px ${color})` }} />
    </svg>
  );
}

/* ── export ─────────────────────────────────────────────────── */
Object.assign(window, {
  PriceCell, CandleChart, OrderBookDepth, PositionRow, BotStatusCard, SignalCard, ConfidenceGauge,
  RiskGauge, DrawdownMeter, TickerStrip, ConsensusViewer, ExchangeLogoPicker, LeverageSlider,
  KillSwitchBanner, PnlSparkline,
});
