/* ══════════════════════════════════════════════════════════════════
   Phase 3 · src/p3/portfolio.jsx
   PortfolioPage · PerformancePage
   ══════════════════════════════════════════════════════════════════ */
const { useState: _pfUs, useEffect: _pfUe } = React;
const {
  Button, IconButton, Badge, Pill, Chip, Tabs, Table, StatCard,
  Card, Skeleton, EmptyState, Tag, ValueCard, PlatformNav, MobileTopBar, _genCandles,
  u2tokens: _pft,
} = window;
const { PriceCell, BotStatusCard, DrawdownMeter, RiskGauge, TickerStrip, PnlSparkline } = window;

/* ── Mock data ───────────────────────────────────────────────── */
const _HOLDINGS = [
  { symbol: "BTC",  name: "Bitcoin",  amount: 0.4820,  value: 32487.09, pct: 44.2, color: "#F7931A", spark: [29000,30200,31100,30800,31900,32400,32487] },
  { symbol: "ETH",  name: "Ethereum", amount: 4.500,   value: 15805.80, pct: 21.5, color: "#627EEA", spark: [3100,3200,3350,3290,3410,3490,3512] },
  { symbol: "SOL",  name: "Solana",   amount: 42.000,  value: 6224.40,  pct: 8.5,  color: "#9945FF", spark: [130,138,145,142,146,149,148] },
  { symbol: "BNB",  name: "BNB",      amount: 8.200,   value: 4906.88,  pct: 6.7,  color: "#F0B90B", spark: [560,572,588,582,594,601,598] },
  { symbol: "USDT", name: "Tether",   amount: 14075.83,value: 14075.83, pct: 19.1, color: "#26A17B", spark: [1,1,1,1,1,1,1] },
];

const _BOTS = [
  { name: "Alpha-EW",   strategy: "Elliott + SMC", status: "live",    uptime: "8d 4h",  pnl24h: 124.50, trades24h: 7,  symbol: "BTC/USDT", pnlTotal: "+$2,840.30", winRate: "72%", dd: "-4.1%" },
  { name: "Grid-ETH",   strategy: "Grid",          status: "live",    uptime: "3d 12h", pnl24h: 48.20,  trades24h: 24, symbol: "ETH/USDT", pnlTotal: "+$640.80",  winRate: "68%", dd: "-2.8%" },
  { name: "DCA-BNB",    strategy: "DCA",           status: "paused",  uptime: "12d 0h", pnl24h: 0,      trades24h: 0,  symbol: "BNB/USDT", pnlTotal: "+$182.40",  winRate: "100%",dd: "-1.2%" },
  { name: "SMC-SOL",    strategy: "SMC",           status: "live",    uptime: "1d 6h",  pnl24h: -22.40, trades24h: 3,  symbol: "SOL/USDT", pnlTotal: "-$22.40",   winRate: "33%", dd: "-6.5%" },
  { name: "Arb-AVAX",   strategy: "Arbitrage",     status: "stopped", uptime: "0d 0h",  pnl24h: 0,      trades24h: 0,  symbol: "AVAX/USDT",pnlTotal: "+$0.00",    winRate: "—",   dd: "0.0%" },
];

const _ACTIVITY_TICKERS = [
  { symbol: "Alpha-EW → BTC LONG",  price: 67420.30, change: 1.68 },
  { symbol: "Grid-ETH sell",        price: 3512.40,  change: 0.41 },
  { symbol: "SMC-SOL SHORT closed", price: 148.20,   change: -2.11 },
  { symbol: "Alpha-EW TP hit",      price: 69400.00, change: 2.93 },
  { symbol: "Grid-ETH buy",         price: 3481.20,  change: -0.89 },
  { symbol: "DCA-BNB accumulate",   price: 596.80,   change: 0.22 },
];

function _genEquityCandles() {
  let eq = 65000;
  return Array.from({ length: 90 }, function() {
    const o = eq;
    eq = eq * (1 + (Math.random() - 0.42) * 0.016);
    const c = eq;
    const h = Math.max(o, c) * (1 + Math.random() * 0.003);
    const l = Math.min(o, c) * (1 - Math.random() * 0.003);
    return { o: +o.toFixed(2), h: +h.toFixed(2), l: +l.toFixed(2), c: +c.toFixed(2), v: +(Math.random() * 500 + 50).toFixed(0) };
  });
}

/* ── Donut chart (CSS conic-gradient) ────────────────────────── */
function _Donut({ segments, size }) {
  size = size || 140;
  let cum = 0;
  const stops = segments.map(function(s) {
    const from = cum;
    cum += s.pct;
    return s.color + " " + from.toFixed(1) + "% " + cum.toFixed(1) + "%";
  }).join(", ");
  return (
    <div style={{ width: size, height: size, borderRadius: "50%", background: "conic-gradient(" + stops + ")", position: "relative", flexShrink: 0 }}>
      <div style={{ position: "absolute", inset: "28%", borderRadius: "50%", background: "#05050e", display: "grid", placeItems: "center" }}>
        <div style={{ textAlign: "center" }}>
          <div style={{ fontSize: 14, fontFamily: "var(--u2-font-mono)", fontVariantNumeric: "tabular-nums", color: "#fff", fontWeight: 600 }}>$73.5K</div>
          <div style={{ fontSize: 9, color: "#475569", fontFamily: "var(--u2-font-mono)", textTransform: "uppercase", letterSpacing: "0.08em" }}>Total</div>
        </div>
      </div>
    </div>
  );
}

/* ── Section header ───────────────────────────────────────────── */
function _PfSection({ title, sub, actions }) {
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
      <div>
        <div style={{ fontSize: 14, fontWeight: 700, color: "#fff", fontFamily: "var(--u2-font-display)", letterSpacing: "-0.01em" }}>{title}</div>
        {sub && <div style={{ fontSize: 11, color: "#64748b", marginTop: 1, fontFamily: "var(--u2-font-mono)" }}>{sub}</div>}
      </div>
      {actions && <div style={{ display: "flex", gap: 6 }}>{actions}</div>}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   1. PORTFOLIO PAGE — Holdings overview
   ═══════════════════════════════════════════════════════════════ */
function PortfolioPage({ mobile, onNav }) {
  const [prices, setPrices] = _pfUs(function() {
    return _HOLDINGS.map(function(h) { return Object.assign({}, h, { prev: h.value }); });
  });

  _pfUe(function() {
    const id = setInterval(function() {
      setPrices(function(prev) {
        return prev.map(function(h) {
          if (h.symbol === "USDT") return h;
          return Object.assign({}, h, { prev: h.value, value: +(h.value * (1 + (Math.random() - 0.499) * 0.0005)).toFixed(2) });
        });
      });
    }, 900);
    return function() { clearInterval(id); };
  }, []);

  const totalValue = prices.reduce(function(a, h) { return a + h.value; }, 0);
  const driftedHolding = prices.find(function(h) { return h.symbol === "BTC"; });
  const driftPct = driftedHolding ? ((driftedHolding.value / totalValue) * 100 - 44.2).toFixed(1) : "0";
  const hasDrift = parseFloat(driftPct) > 2;

  const holdingCols = [
    { key: "symbol", label: "Asset", render: function(r) {
      return (
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div style={{ width: 28, height: 28, borderRadius: 8, background: r.color + "22", border: "1px solid " + r.color + "44", display: "grid", placeItems: "center" }}>
            <span style={{ fontSize: 11, fontWeight: 700, color: r.color, fontFamily: "var(--u2-font-display)" }}>{r.symbol.slice(0,2)}</span>
          </div>
          <div>
            <div style={{ fontSize: 13, fontWeight: 600, color: "#fff" }}>{r.symbol}</div>
            <div style={{ fontSize: 11, color: "#475569" }}>{r.name}</div>
          </div>
        </div>
      );
    }},
    { key: "amount", label: "Amount", mono: true, align: "right", render: function(r) { return <span style={{ fontFamily: "var(--u2-font-mono)", color: "#fff" }}>{r.amount.toLocaleString()}</span>; } },
    { key: "value",  label: "Value",  mono: true, align: "right", render: function(r) { return <PriceCell price={r.value} prev={r.prev} decimals={2} prefix="$" size="sm" />; } },
    { key: "pct",    label: "Alloc",  mono: true, align: "right", render: function(r) {
      return (
        <div style={{ display: "flex", alignItems: "center", gap: 8, justifyContent: "flex-end" }}>
          <div style={{ width: 60, height: 4, background: "rgba(255,255,255,0.06)", borderRadius: 2, overflow: "hidden" }}>
            <div style={{ width: r.pct + "%", height: "100%", background: r.color, boxShadow: "0 0 6px " + r.color + "88" }} />
          </div>
          <span style={{ fontFamily: "var(--u2-font-mono)", color: "#94a3b8", width: 40, textAlign: "right" }}>{r.pct.toFixed(1)}%</span>
        </div>
      );
    }},
    { key: "spark", label: "7D", align: "right", render: function(r) { return <PnlSparkline data={r.spark} width={80} height={24} />; } },
  ];

  if (mobile) {
    return (
      <div style={{ display: "flex", flexDirection: "column", background: "#000", overflowY: "auto" }}>
        <MobileTopBar screen="portfolio" onMenu={function() {}} />
        <div style={{ padding: "20px 16px", borderBottom: "1px solid rgba(255,255,255,0.05)" }}>
          <div style={{ fontSize: 11, color: "#64748b", fontFamily: "var(--u2-font-mono)", textTransform: "uppercase", letterSpacing: "0.1em" }}>Total Balance</div>
          <div style={{ fontSize: 36, fontFamily: "var(--u2-font-mono)", fontVariantNumeric: "tabular-nums", color: "#fff", fontWeight: 600, letterSpacing: "-0.03em", marginTop: 4 }}>
            ${totalValue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
          <Pill color="#00ff88" dot={false}>+$842.30 today · +1.16%</Pill>
        </div>
        {prices.map(function(h, i) {
          return (
            <div key={h.symbol} style={{ display: "flex", alignItems: "center", gap: 12, padding: "12px 16px", borderBottom: "1px solid rgba(255,255,255,0.04)" }}>
              <div style={{ width: 32, height: 32, borderRadius: 10, background: h.color + "22", border: "1px solid " + h.color + "44", display: "grid", placeItems: "center" }}>
                <span style={{ fontSize: 12, fontWeight: 700, color: h.color }}>{h.symbol.slice(0,2)}</span>
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 13, fontWeight: 600, color: "#fff" }}>{h.symbol}</div>
                <div style={{ fontSize: 11, color: "#475569", fontFamily: "var(--u2-font-mono)" }}>{h.amount.toLocaleString()} · {h.pct}%</div>
              </div>
              <PriceCell price={h.value} prev={h.prev} decimals={2} size="sm" />
            </div>
          );
        })}
      </div>
    );
  }

  return (
    <div style={{ display: "flex", height: "100vh", background: "#000", overflow: "hidden" }}>
      <PlatformNav active="portfolio" onNav={onNav} />
      <div style={{ flex: 1, overflowY: "auto", padding: "20px 24px", display: "flex", flexDirection: "column", gap: 20 }}>

        {/* Hero balance */}
        <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between" }}>
          <div>
            <div style={{ fontSize: 11, color: "#64748b", fontFamily: "var(--u2-font-mono)", textTransform: "uppercase", letterSpacing: "0.12em" }}>Total Portfolio Value</div>
            <div style={{ fontSize: 48, fontFamily: "var(--u2-font-mono)", fontVariantNumeric: "tabular-nums", color: "#fff", fontWeight: 500, letterSpacing: "-0.04em", lineHeight: 1, marginTop: 6 }}>
              ${totalValue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
            <div style={{ display: "flex", gap: 10, marginTop: 10, alignItems: "center" }}>
              <Pill color="#00ff88" dot={false}>▲ +$842.30 today (+1.16%)</Pill>
              <Pill color="#00f0ff" dot={false}>▲ +$8,420 total (+12.9%)</Pill>
            </div>
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <Button variant="secondary" size="sm" leading="ArrowUpRight">Deposit</Button>
            <Button variant="secondary" size="sm" leading="ArrowDownLeft">Withdraw</Button>
          </div>
        </div>

        {/* Allocation + Bot allocation */}
        <div style={{ display: "flex", gap: 16 }}>
          {/* Donut */}
          <div style={{ flex: "0 0 320px", padding: 20, borderRadius: 14, background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.06)" }}>
            <_PfSection title="Allocation" />
            <div style={{ display: "flex", gap: 20, alignItems: "center" }}>
              <_Donut segments={_HOLDINGS.map(function(h) { return { pct: h.pct, color: h.color }; })} size={140} />
              <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 8 }}>
                {_HOLDINGS.map(function(h) {
                  return (
                    <div key={h.symbol} style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <span style={{ width: 8, height: 8, borderRadius: 2, background: h.color, flexShrink: 0 }} />
                      <span style={{ fontSize: 12, color: "#94a3b8", flex: 1 }}>{h.symbol}</span>
                      <span style={{ fontSize: 12, fontFamily: "var(--u2-font-mono)", color: "#fff" }}>{h.pct.toFixed(1)}%</span>
                      <PriceCell price={h.value} prev={h.prev} decimals={0} size="sm" />
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Bot allocation */}
          <div style={{ flex: 1, padding: 20, borderRadius: 14, background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.06)" }}>
            <_PfSection title="Bot Capital Allocation" sub="Managed by active bots" actions={<Button variant="ghost" size="sm" leading="Plus">New Bot</Button>} />
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {_BOTS.filter(function(b) { return b.status !== "stopped"; }).map(function(bot, i) {
                const colors = ["#00f0ff","#00ff88","#a855f7","#ffaa00"];
                const allocPct = [28, 22, 18, 14][i] || 8;
                const allocUsd = (totalValue * allocPct / 100).toFixed(0);
                return (
                  <div key={bot.name} style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <div style={{ width: 8, height: 8, borderRadius: 2, background: colors[i] || "#94a3b8", flexShrink: 0 }} />
                    <span style={{ fontSize: 12, color: "#fff", fontWeight: 600, width: 100 }}>{bot.name}</span>
                    <span style={{ fontSize: 11, color: "#475569", flex: 1, fontFamily: "var(--u2-font-mono)" }}>{bot.strategy} · {bot.symbol}</span>
                    <div style={{ width: 120, height: 4, background: "rgba(255,255,255,0.06)", borderRadius: 2, overflow: "hidden" }}>
                      <div style={{ width: allocPct + "%", height: "100%", background: colors[i] || "#94a3b8" }} />
                    </div>
                    <span style={{ fontSize: 12, fontFamily: "var(--u2-font-mono)", color: "#fff", width: 60, textAlign: "right" }}>${parseInt(allocUsd).toLocaleString()}</span>
                    <span style={{ fontSize: 11, color: "#475569", fontFamily: "var(--u2-font-mono)", width: 36, textAlign: "right" }}>{allocPct}%</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Rebalance suggestion */}
        {hasDrift && (
          <ValueCard
            variant="glow"
            icon="BarChart2"
            tag="Rebalance Alert"
            title={"BTC allocation drifted +" + driftPct + "% above target"}
            body="BTC has outperformed and now represents more than your target allocation. Consider trimming to maintain your risk profile."
          />
        )}

        {/* Activity feed */}
        <div>
          <_PfSection title="Recent Activity" sub="Live trade feed from all bots" />
          <TickerStrip tickers={_ACTIVITY_TICKERS} />
        </div>

        {/* Holdings table */}
        <div>
          <_PfSection title="Holdings" actions={<Button variant="ghost" size="sm" leading="Download">Export</Button>} />
          <Table columns={holdingCols} rows={prices} dense />
        </div>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   2. PERFORMANCE PAGE — Portfolio analytics
   ═══════════════════════════════════════════════════════════════ */
function PerformancePage({ mobile, onNav }) {
  const [period, setPeriod]   = _pfUs("30d");
  const [equityCandles]       = _pfUs(_genEquityCandles);
  const [sparkData]           = _pfUs(function() {
    return { equity: Array.from({length:30},function(){return 60000+Math.random()*15000;}), pnl: Array.from({length:30},function(){return (Math.random()-0.35)*1200;}), sharpe: Array.from({length:30},function(){return 1.8+Math.random()*1.2;}), dd: Array.from({length:30},function(){return -Math.random()*8;}), };
  });

  const botPerfCols = [
    { key: "name",    label: "Bot", render: function(r) {
      return (
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <BotStatusCard name={r.name} strategy={r.strategy} status={r.status} uptime={r.uptime} pnl24h={r.pnl24h} trades24h={r.trades24h} symbol={r.symbol} />
        </div>
      );
    }},
    { key: "pnlTotal", label: "Total P&L", mono: true, align: "right", render: function(r) { return <span style={{ fontFamily: "var(--u2-font-mono)", color: r.pnlTotal.startsWith("+") ? "#00ff88" : "#ff3366", fontWeight: 600 }}>{r.pnlTotal}</span>; } },
    { key: "winRate",  label: "Win Rate", mono: true, align: "right" },
    { key: "dd",       label: "Max DD",   mono: true, align: "right", render: function(r) { return <span style={{ fontFamily: "var(--u2-font-mono)", color: parseFloat(r.dd) < -4 ? "#ff3366" : "#ffaa00" }}>{r.dd}</span>; } },
    { key: "status", label: "", render: function(r) {
      return <Button variant="ghost" size="xs">Configure</Button>;
    }},
  ];

  if (mobile) {
    return (
      <div style={{ display: "flex", flexDirection: "column", background: "#000", overflowY: "auto" }}>
        <MobileTopBar screen="performance" onMenu={function() {}} />
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, padding: 12 }}>
          {[
            { label: "Total Equity",  value: "$73,500",  delta: 12.9,  spark: sparkData.equity },
            { label: "Today P&L",     value: "+$842",    delta: 1.16,  spark: sparkData.pnl },
            { label: "Sharpe (90d)",  value: "2.41",     delta: 0,     spark: sparkData.sharpe },
            { label: "Max Drawdown",  value: "-6.2%",    delta: -6.2,  spark: sparkData.dd },
          ].map(function(s) { return <StatCard key={s.label} label={s.label} value={s.value} delta={s.delta || null} spark={s.spark} compact />; })}
        </div>
        <div style={{ padding: "0 12px 12px" }}>
          <DrawdownMeter current={-3.2} max={-6.2} limit={-20} />
        </div>
      </div>
    );
  }

  return (
    <div style={{ display: "flex", height: "100vh", background: "#000", overflow: "hidden" }}>
      <PlatformNav active="performance" onNav={onNav} />
      <div style={{ flex: 1, overflowY: "auto", padding: "20px 24px", display: "flex", flexDirection: "column", gap: 20 }}>

        {/* Period selector */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div>
            <div style={{ fontSize: 20, fontWeight: 700, color: "#fff", fontFamily: "var(--u2-font-display)", letterSpacing: "-0.02em" }}>Performance</div>
            <div style={{ fontSize: 12, color: "#64748b", fontFamily: "var(--u2-font-mono)", marginTop: 2 }}>Portfolio-wide · all bots</div>
          </div>
          <div style={{ display: "flex", gap: 2 }}>
            {["7d","30d","90d","180d","1Y","All"].map(function(p) {
              return (
                <button key={p} onClick={function() { setPeriod(p); }} style={{
                  padding: "5px 12px", borderRadius: 6, border: 0, fontSize: 12,
                  fontFamily: "var(--u2-font-mono)", cursor: "pointer",
                  background: period === p ? "rgba(0,240,255,0.12)" : "rgba(255,255,255,0.03)",
                  color: period === p ? "#00f0ff" : "#94a3b8",
                }}>{p}</button>
              );
            })}
          </div>
        </div>

        {/* KPI strip */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 12 }}>
          <StatCard label="Total Equity"  value="$73,500.42" delta={12.9} spark={sparkData.equity} sparkColor="#00ff88" icon="DollarSign" />
          <StatCard label="Today P&L"     value="+$842.30"   delta={1.16} spark={sparkData.pnl}    sparkColor="#00ff88" icon="TrendingUp" />
          <StatCard label="Total P&L"     value="+$8,500.42" delta={13.1} spark={sparkData.equity}  sparkColor="#00f0ff" icon="BarChart2" />
          <StatCard label="Sharpe (90d)"  value="2.41"       delta={0.31} spark={sparkData.sharpe}  sparkColor="#a855f7" icon="Activity" />
        </div>

        {/* Equity curve */}
        <div>
          <_PfSection title="Equity Curve" sub={"Portfolio vs BTC HODL · " + period} />
          <CandleChart candles={equityCandles} width={1140} height={220} pair="Portfolio Equity" interval="1D" showVolume={false} showGrid />
        </div>

        {/* Drawdown + Risk */}
        <div style={{ display: "flex", gap: 16 }}>
          <div style={{ flex: 1 }}>
            <_PfSection title="Drawdown" sub="Current vs max vs limit" />
            <DrawdownMeter current={-3.2} max={-6.2} limit={-20} />
          </div>
          <div style={{ flex: 1 }}>
            <_PfSection title="Risk Score" sub="Portfolio-level risk gauge" />
            <div style={{ display: "flex", justify: "center" }}>
              <RiskGauge value={38} label="Portfolio Risk" size={140} />
            </div>
          </div>
          <div style={{ flex: 2, padding: 16, borderRadius: 14, background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.05)" }}>
            <_PfSection title="Key Metrics" />
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              {[
                ["Sortino Ratio","3.18","#00f0ff"], ["Win Rate","68.4%","#00ff88"],
                ["Profit Factor","2.84","#00ff88"], ["Avg Win / Avg Loss","1.92×","#a855f7"],
                ["Total Trades","142","#fff"],      ["Avg Duration","24h 18m","#fff"],
              ].map(function(row) {
                return (
                  <div key={row[0]} style={{ padding: "10px 12px", borderRadius: 8, background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.04)" }}>
                    <div style={{ fontSize: 10, color: "#64748b", fontFamily: "var(--u2-font-mono)", textTransform: "uppercase", letterSpacing: "0.08em" }}>{row[0]}</div>
                    <div style={{ fontSize: 20, fontFamily: "var(--u2-font-mono)", color: row[2], fontWeight: 600, marginTop: 4 }}>{row[1]}</div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Per-bot performance */}
        <div>
          <_PfSection title="Bot Performance" sub="All-time · sorted by P&L" actions={<Button variant="ghost" size="sm" leading="Plus">New Bot</Button>} />
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {_BOTS.map(function(bot) {
              return (
                <div key={bot.name} style={{ display: "grid", gridTemplateColumns: "1fr auto auto auto auto", alignItems: "center", gap: 14, padding: "14px 16px", borderRadius: 12, background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.05)" }}>
                  <BotStatusCard name={bot.name} strategy={bot.strategy} status={bot.status} uptime={bot.uptime} pnl24h={bot.pnl24h} trades24h={bot.trades24h} symbol={bot.symbol} />
                  <div style={{ textAlign: "right" }}>
                    <div style={{ fontSize: 10, color: "#64748b", fontFamily: "var(--u2-font-mono)", textTransform: "uppercase", letterSpacing: "0.08em" }}>Total P&L</div>
                    <div style={{ fontSize: 15, fontFamily: "var(--u2-font-mono)", color: bot.pnlTotal.startsWith("+") ? "#00ff88" : "#ff3366", fontWeight: 600, marginTop: 2 }}>{bot.pnlTotal}</div>
                  </div>
                  <div style={{ textAlign: "right" }}>
                    <div style={{ fontSize: 10, color: "#64748b", fontFamily: "var(--u2-font-mono)", textTransform: "uppercase", letterSpacing: "0.08em" }}>Win Rate</div>
                    <div style={{ fontSize: 15, fontFamily: "var(--u2-font-mono)", color: "#fff", fontWeight: 600, marginTop: 2 }}>{bot.winRate}</div>
                  </div>
                  <div style={{ textAlign: "right" }}>
                    <div style={{ fontSize: 10, color: "#64748b", fontFamily: "var(--u2-font-mono)", textTransform: "uppercase", letterSpacing: "0.08em" }}>Max DD</div>
                    <div style={{ fontSize: 15, fontFamily: "var(--u2-font-mono)", color: parseFloat(bot.dd) < -4 ? "#ff3366" : "#ffaa00", fontWeight: 600, marginTop: 2 }}>{bot.dd}</div>
                  </div>
                  <Button variant="ghost" size="sm">Configure</Button>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ── Export ───────────────────────────────────────────────────── */
Object.assign(window, { PortfolioPage, PerformancePage });
