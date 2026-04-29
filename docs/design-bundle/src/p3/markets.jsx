/* ══════════════════════════════════════════════════════════════════
   Phase 3 · src/p3/markets.jsx
   MarketsPage · SignalsPage
   ══════════════════════════════════════════════════════════════════ */
const { useState: _mkUs, useEffect: _mkUe } = React;
const {
  Button, IconButton, Pill, Chip, Tabs, Combobox, Slider,
  EmptyState, Banner, SegmentedToggle, ValueCard,
  PlatformNav, MobileTopBar, _genCandles,
  u2tokens: _mkt,
} = window;
const { PriceCell, TickerStrip, PnlSparkline, SignalCard, ConsensusViewer } = window;

/* ── Mock markets data ───────────────────────────────────────── */
const _INIT_COINS = [
  { rank:1,  sym:"BTC",   name:"Bitcoin",  price:67420.30,  ch24:2.41,  ch7:8.2,  vol:2840000000,  mcap:1320000000000, fund:0.0100, spark:[59000,61000,63200,62100,64800,66200,67420] },
  { rank:2,  sym:"ETH",   name:"Ethereum", price:3512.40,   ch24:1.12,  ch7:4.8,  vol:1420000000,  mcap:422000000000,  fund:0.0080, spark:[3100,3200,3280,3310,3390,3480,3512] },
  { rank:3,  sym:"BNB",   name:"BNB",      price:598.40,    ch24:0.53,  ch7:2.1,  vol:780000000,   mcap:92000000000,   fund:0.0100, spark:[570,578,585,582,590,596,598] },
  { rank:4,  sym:"SOL",   name:"Solana",   price:148.20,    ch24:-0.82, ch7:-1.4, vol:920000000,   mcap:68000000000,   fund:-0.0020,spark:[152,150,148,149,147,149,148] },
  { rank:5,  sym:"XRP",   name:"Ripple",   price:0.6120,    ch24:3.41,  ch7:9.8,  vol:1860000000,  mcap:34000000000,   fund:null,   spark:[0.54,0.56,0.58,0.57,0.59,0.61,0.612] },
  { rank:6,  sym:"DOGE",  name:"Dogecoin", price:0.1842,    ch24:5.82,  ch7:12.4, vol:1240000000,  mcap:26000000000,   fund:0.0100, spark:[0.156,0.160,0.168,0.165,0.174,0.180,0.184] },
  { rank:7,  sym:"ADA",   name:"Cardano",  price:0.4820,    ch24:3.65,  ch7:6.1,  vol:420000000,   mcap:17000000000,   fund:null,   spark:[0.44,0.45,0.46,0.46,0.47,0.48,0.482] },
  { rank:8,  sym:"AVAX",  name:"Avalanche",price:34.82,     ch24:-1.19, ch7:-3.2, vol:380000000,   mcap:14400000000,   fund:0.0050, spark:[37,36,35.5,35,35.8,35.2,34.82] },
  { rank:9,  sym:"DOT",   name:"Polkadot", price:8.34,      ch24:-0.36, ch7:1.2,  vol:290000000,   mcap:11200000000,   fund:null,   spark:[8.1,8.2,8.3,8.25,8.28,8.35,8.34] },
  { rank:10, sym:"LINK",  name:"Chainlink",price:18.50,     ch24:2.66,  ch7:7.3,  vol:340000000,   mcap:11000000000,   fund:0.0100, spark:[16.8,17.2,17.6,17.4,17.9,18.2,18.5] },
  { rank:11, sym:"MATIC", name:"Polygon",  price:0.8920,    ch24:-1.44, ch7:-2.8, vol:210000000,   mcap:8200000000,    fund:0.0050, spark:[0.94,0.92,0.91,0.90,0.91,0.90,0.892] },
  { rank:12, sym:"UNI",   name:"Uniswap",  price:12.40,     ch24:1.84,  ch7:4.2,  vol:180000000,   mcap:7400000000,    fund:null,   spark:[11.4,11.6,11.9,11.8,12.1,12.3,12.4] },
  { rank:13, sym:"LTC",   name:"Litecoin", price:84.20,     ch24:0.92,  ch7:2.1,  vol:420000000,   mcap:6200000000,    fund:null,   spark:[80,81,82,82,83,84,84.2] },
  { rank:14, sym:"ATOM",  name:"Cosmos",   price:11.24,     ch24:1.26,  ch7:3.4,  vol:160000000,   mcap:4400000000,    fund:0.0100, spark:[10.4,10.6,10.9,10.8,11.0,11.2,11.24] },
  { rank:15, sym:"NEAR",  name:"NEAR",     price:6.82,      ch24:4.21,  ch7:11.2, vol:280000000,   mcap:7200000000,    fund:0.0100, spark:[5.9,6.1,6.4,6.3,6.5,6.7,6.82] },
];

const _TICKER_ITEMS = _INIT_COINS.slice(0,10).map(function(c) {
  return { symbol: c.sym + "/USDT", price: c.price, change: c.ch24 };
});

const _SIGNALS = [
  { symbol:"BTC/USDT",  direction:"LONG",  confidence:84, timeframe:"4H", entry:"67,420", target:"71,500", stop:"65,800", ts:"3m ago",
    agents:[{name:"Trend",vote:"LONG"},{name:"Momentum",vote:"LONG"},{name:"Volume",vote:"LONG"},{name:"Pattern",vote:"LONG"},{name:"Sentiment",vote:"LONG"},{name:"Macro",vote:"HOLD"},{name:"ML-A",vote:"LONG"},{name:"ML-B",vote:"SHORT"}] },
  { symbol:"ETH/USDT",  direction:"LONG",  confidence:71, timeframe:"1H", entry:"3,512",  target:"3,750",  stop:"3,380",  ts:"7m ago",
    agents:[{name:"Trend",vote:"LONG"},{name:"Momentum",vote:"LONG"},{name:"Volume",vote:"HOLD"},{name:"Pattern",vote:"LONG"},{name:"Sentiment",vote:"HOLD"},{name:"Macro",vote:"LONG"},{name:"ML-A",vote:"LONG"},{name:"ML-B",vote:"HOLD"}] },
  { symbol:"SOL/USDT",  direction:"SHORT", confidence:65, timeframe:"15m",entry:"148.20", target:"138.50", stop:"153.40", ts:"12m ago",
    agents:[{name:"Trend",vote:"SHORT"},{name:"Momentum",vote:"SHORT"},{name:"Volume",vote:"SHORT"},{name:"Pattern",vote:"HOLD"},{name:"Sentiment",vote:"SHORT"},{name:"Macro",vote:"HOLD"},{name:"ML-A",vote:"SHORT"},{name:"ML-B",vote:"LONG"}] },
  { symbol:"BNB/USDT",  direction:"LONG",  confidence:79, timeframe:"4H", entry:"598.40", target:"635.00", stop:"581.00", ts:"18m ago",
    agents:[{name:"Trend",vote:"LONG"},{name:"Momentum",vote:"LONG"},{name:"Volume",vote:"LONG"},{name:"Pattern",vote:"LONG"},{name:"Sentiment",vote:"HOLD"},{name:"Macro",vote:"LONG"},{name:"ML-A",vote:"LONG"},{name:"ML-B",vote:"HOLD"}] },
  { symbol:"AVAX/USDT", direction:"SHORT", confidence:58, timeframe:"1H", entry:"34.82",  target:"31.50",  stop:"36.20",  ts:"24m ago",
    agents:[{name:"Trend",vote:"SHORT"},{name:"Momentum",vote:"HOLD"},{name:"Volume",vote:"SHORT"},{name:"Pattern",vote:"SHORT"},{name:"Sentiment",vote:"SHORT"},{name:"Macro",vote:"HOLD"},{name:"ML-A",vote:"HOLD"},{name:"ML-B",vote:"SHORT"}] },
  { symbol:"NEAR/USDT", direction:"LONG",  confidence:76, timeframe:"4H", entry:"6.82",   target:"7.80",   stop:"6.42",   ts:"31m ago",
    agents:[{name:"Trend",vote:"LONG"},{name:"Momentum",vote:"LONG"},{name:"Volume",vote:"LONG"},{name:"Pattern",vote:"LONG"},{name:"Sentiment",vote:"LONG"},{name:"Macro",vote:"HOLD"},{name:"ML-A",vote:"LONG"},{name:"ML-B",vote:"SHORT"}] },
];

const _CONSENSUS_AGENTS = [
  { name:"Trend",     vote:"LONG",  weight:85 },
  { name:"Momentum",  vote:"LONG",  weight:78 },
  { name:"Volume",    vote:"LONG",  weight:62 },
  { name:"Pattern",   vote:"LONG",  weight:71 },
  { name:"Sentiment", vote:"HOLD",  weight:55 },
  { name:"Macro",     vote:"LONG",  weight:68 },
  { name:"ML-Alpha",  vote:"LONG",  weight:82 },
  { name:"ML-Beta",   vote:"SHORT", weight:44 },
];

function _fmtVol(n) {
  if (n >= 1e9) return "$" + (n / 1e9).toFixed(2) + "B";
  if (n >= 1e6) return "$" + (n / 1e6).toFixed(0) + "M";
  return "$" + n.toLocaleString();
}
function _fmtMcap(n) {
  if (n >= 1e12) return "$" + (n / 1e12).toFixed(2) + "T";
  if (n >= 1e9)  return "$" + (n / 1e9).toFixed(1) + "B";
  return "$" + n.toLocaleString();
}

/* ═══════════════════════════════════════════════════════════════
   1. MARKETS PAGE — Screener
   ═══════════════════════════════════════════════════════════════ */
function MarketsPage({ mobile, onNav }) {
  const [coins, setCoins]     = _mkUs(function() { return _INIT_COINS.map(function(c) { return Object.assign({}, c, { prev: c.price }); }); });
  const [filter, setFilter]   = _mkUs("all");
  const [query, setQuery]     = _mkUs("");
  const [minPrice, setMin]    = _mkUs(0);
  const [sortKey, setSortKey] = _mkUs("rank");
  const [sortAsc, setSortAsc] = _mkUs(true);

  /* price ticks */
  _mkUe(function() {
    const id = setInterval(function() {
      setCoins(function(prev) {
        return prev.map(function(c) {
          const newPrice = +(c.price * (1 + (Math.random() - 0.499) * 0.0003)).toFixed(c.price > 1000 ? 2 : c.price > 1 ? 3 : 4);
          return Object.assign({}, c, { prev: c.price, price: newPrice });
        });
      });
    }, 1200);
    return function() { clearInterval(id); };
  }, []);

  function toggleSort(k) {
    if (sortKey === k) { setSortAsc(function(v) { return !v; }); }
    else { setSortKey(k); setSortAsc(false); }
  }

  const filtered = coins.filter(function(c) {
    if (query && !c.sym.toLowerCase().includes(query.toLowerCase()) && !c.name.toLowerCase().includes(query.toLowerCase())) return false;
    if (c.price < minPrice) return false;
    if (filter === "gainers") return c.ch24 > 0;
    if (filter === "losers")  return c.ch24 < 0;
    return true;
  }).sort(function(a, b) {
    const v = sortAsc ? 1 : -1;
    if (sortKey === "rank")  return (a.rank - b.rank) * v;
    if (sortKey === "price") return (a.price - b.price) * v;
    if (sortKey === "ch24")  return (a.ch24 - b.ch24) * v;
    if (sortKey === "vol")   return (a.vol - b.vol) * v;
    if (sortKey === "mcap")  return (a.mcap - b.mcap) * v;
    return 0;
  });

  function _SortTh({ label, k, align }) {
    const active = sortKey === k;
    return (
      <th onClick={function() { toggleSort(k); }} style={{
        textAlign: align || "left",
        padding: "10px 14px",
        color: active ? "#00f0ff" : "#64748b",
        fontWeight: 500, fontSize: 11,
        textTransform: "uppercase", letterSpacing: "0.08em",
        fontFamily: "var(--u2-font-mono)",
        borderBottom: "1px solid rgba(255,255,255,0.06)",
        cursor: "pointer", userSelect: "none",
        background: "rgba(15,23,42,0.95)",
        whiteSpace: "nowrap",
      }}>
        {label} {active ? (sortAsc ? "↑" : "↓") : ""}
      </th>
    );
  }

  if (mobile) {
    return (
      <div style={{ display: "flex", flexDirection: "column", background: "#000", overflowY: "auto" }}>
        <MobileTopBar screen="markets" onMenu={function() {}} />
        <div style={{ overflowX: "hidden" }}>
          <TickerStrip tickers={_TICKER_ITEMS} />
        </div>
        <div style={{ padding: "8px 12px" }}>
          <input
            value={query} onChange={function(e) { setQuery(e.target.value); }}
            placeholder="Search…"
            style={{ width: "100%", padding: "10px 14px", background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.10)", borderRadius: 10, color: "#fff", outline: 0, fontSize: 14, fontFamily: "var(--u2-font-sans)", boxSizing: "border-box" }}
          />
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 0 }}>
          {filtered.map(function(c) {
            return (
              <div key={c.sym} style={{ display: "flex", alignItems: "center", gap: 12, padding: "12px 16px", borderBottom: "1px solid rgba(255,255,255,0.04)" }}>
                <span style={{ fontSize: 11, color: "#475569", fontFamily: "var(--u2-font-mono)", width: 20 }}>#{c.rank}</span>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 13, fontWeight: 600, color: "#fff" }}>{c.sym}</div>
                  <div style={{ fontSize: 11, color: "#475569" }}>{c.name}</div>
                </div>
                <div style={{ textAlign: "right" }}>
                  <PriceCell price={c.price} prev={c.prev} decimals={c.price > 100 ? 2 : c.price > 1 ? 3 : 4} size="sm" />
                  <div style={{ fontSize: 11, color: c.ch24 >= 0 ? "#00ff88" : "#ff3366", fontFamily: "var(--u2-font-mono)", marginTop: 2 }}>
                    {c.ch24 >= 0 ? "+" : ""}{c.ch24.toFixed(2)}%
                  </div>
                </div>
                <PnlSparkline data={c.spark} width={60} height={24} />
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div style={{ display: "flex", height: "100vh", background: "#000", overflow: "hidden" }}>
      <PlatformNav active="markets" onNav={onNav} />
      <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>
        {/* Ticker strip */}
        <TickerStrip tickers={_TICKER_ITEMS} />

        {/* Filter row */}
        <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 16px", borderBottom: "1px solid rgba(255,255,255,0.05)", flexShrink: 0, flexWrap: "wrap" }}>
          <SegmentedToggle
            options={[
              { value:"all",     label:"All" },
              { value:"gainers", label:"Gainers" },
              { value:"losers",  label:"Losers" },
              { value:"volume",  label:"Top Volume" },
            ]}
            value={filter}
            onChange={setFilter}
          />
          <div style={{ flex: 1 }} />
          <Slider value={minPrice} onChange={setMin} min={0} max={10000} step={100} label="Min price" suffix="" style={{ width: 200 }} />
          {/* search */}
          <div style={{ position: "relative" }}>
            <window.Icon name="Search" size={14} style={{ position: "absolute", left: 10, top: "50%", transform: "translateY(-50%)", color: "#475569" }} />
            <input
              value={query} onChange={function(e) { setQuery(e.target.value); }}
              placeholder="Search coin or symbol…"
              style={{ padding: "8px 12px 8px 32px", background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.10)", borderRadius: 10, color: "#fff", outline: 0, fontSize: 13, fontFamily: "var(--u2-font-sans)", width: 220 }}
            />
          </div>
        </div>

        {/* Table */}
        <div style={{ flex: 1, overflowY: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
            <thead style={{ position: "sticky", top: 0, zIndex: 5 }}>
              <tr>
                <_SortTh label="#"        k="rank"  />
                <th style={{ textAlign:"left",  padding:"10px 14px", color:"#64748b", fontWeight:500, fontSize:11, textTransform:"uppercase", letterSpacing:"0.08em", fontFamily:"var(--u2-font-mono)", borderBottom:"1px solid rgba(255,255,255,0.06)", background:"rgba(15,23,42,0.95)" }}>Asset</th>
                <_SortTh label="Price"    k="price" align="right" />
                <_SortTh label="24h %"    k="ch24"  align="right" />
                <th style={{ textAlign:"right", padding:"10px 14px", color:"#64748b", fontWeight:500, fontSize:11, textTransform:"uppercase", letterSpacing:"0.08em", fontFamily:"var(--u2-font-mono)", borderBottom:"1px solid rgba(255,255,255,0.06)", background:"rgba(15,23,42,0.95)" }}>7d</th>
                <_SortTh label="Volume"   k="vol"   align="right" />
                <_SortTh label="Mkt Cap"  k="mcap"  align="right" />
                <th style={{ textAlign:"right", padding:"10px 14px", color:"#64748b", fontWeight:500, fontSize:11, textTransform:"uppercase", letterSpacing:"0.08em", fontFamily:"var(--u2-font-mono)", borderBottom:"1px solid rgba(255,255,255,0.06)", background:"rgba(15,23,42,0.95)" }}>Funding</th>
                <th style={{ textAlign:"right", padding:"10px 14px", color:"#64748b", fontWeight:500, fontSize:11, textTransform:"uppercase", letterSpacing:"0.08em", fontFamily:"var(--u2-font-mono)", borderBottom:"1px solid rgba(255,255,255,0.06)", background:"rgba(15,23,42,0.95)", width:100 }}>7D Chart</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 && (
                <tr><td colSpan={9} style={{ padding: 40 }}>
                  <EmptyState icon="Search" title="No coins match" description="Try adjusting your filters or search query." />
                </td></tr>
              )}
              {filtered.map(function(c, i) {
                const fundColor = c.fund == null ? "#475569" : c.fund > 0 ? "#00ff88" : "#ff3366";
                return (
                  <tr key={c.sym}
                    onClick={function() { onNav("trading"); }}
                    style={{ cursor: "pointer", background: i % 2 === 1 ? "rgba(255,255,255,0.01)" : "transparent", transition: "background 100ms" }}
                    onMouseEnter={function(e) { e.currentTarget.style.background = "rgba(0,240,255,0.04)"; }}
                    onMouseLeave={function(e) { e.currentTarget.style.background = i % 2 === 1 ? "rgba(255,255,255,0.01)" : "transparent"; }}
                  >
                    <td style={{ padding:"10px 14px", color:"#475569", fontFamily:"var(--u2-font-mono)", fontSize:12, borderBottom:"1px solid rgba(255,255,255,0.03)" }}>{c.rank}</td>
                    <td style={{ padding:"10px 14px", borderBottom:"1px solid rgba(255,255,255,0.03)" }}>
                      <div style={{ display:"flex", alignItems:"center", gap:10 }}>
                        <div style={{ width:32, height:32, borderRadius:8, background:"rgba(255,255,255,0.06)", display:"grid", placeItems:"center" }}>
                          <span style={{ fontSize:12, fontWeight:700, color:"#fff", fontFamily:"var(--u2-font-display)" }}>{c.sym.slice(0,2)}</span>
                        </div>
                        <div>
                          <div style={{ fontWeight:600, color:"#fff" }}>{c.sym}</div>
                          <div style={{ fontSize:11, color:"#475569" }}>{c.name}</div>
                        </div>
                      </div>
                    </td>
                    <td style={{ padding:"10px 14px", textAlign:"right", borderBottom:"1px solid rgba(255,255,255,0.03)" }}>
                      <PriceCell price={c.price} prev={c.prev} decimals={c.price > 1000 ? 2 : c.price > 1 ? 3 : 4} size="md" />
                    </td>
                    <td style={{ padding:"10px 14px", textAlign:"right", fontFamily:"var(--u2-font-mono)", fontVariantNumeric:"tabular-nums", color: c.ch24 >= 0 ? "#00ff88" : "#ff3366", fontWeight:600, fontSize:13, borderBottom:"1px solid rgba(255,255,255,0.03)" }}>
                      {c.ch24 >= 0 ? "+" : ""}{c.ch24.toFixed(2)}%
                    </td>
                    <td style={{ padding:"10px 14px", textAlign:"right", fontFamily:"var(--u2-font-mono)", fontVariantNumeric:"tabular-nums", color: c.ch7 >= 0 ? "#00ff88" : "#ff3366", fontSize:12, borderBottom:"1px solid rgba(255,255,255,0.03)" }}>
                      {c.ch7 >= 0 ? "+" : ""}{c.ch7.toFixed(1)}%
                    </td>
                    <td style={{ padding:"10px 14px", textAlign:"right", fontFamily:"var(--u2-font-mono)", color:"#94a3b8", fontSize:12, borderBottom:"1px solid rgba(255,255,255,0.03)" }}>{_fmtVol(c.vol)}</td>
                    <td style={{ padding:"10px 14px", textAlign:"right", fontFamily:"var(--u2-font-mono)", color:"#94a3b8", fontSize:12, borderBottom:"1px solid rgba(255,255,255,0.03)" }}>{_fmtMcap(c.mcap)}</td>
                    <td style={{ padding:"10px 14px", textAlign:"right", fontFamily:"var(--u2-font-mono)", color:fundColor, fontSize:12, fontWeight:600, borderBottom:"1px solid rgba(255,255,255,0.03)" }}>
                      {c.fund != null ? (c.fund > 0 ? "+" : "") + c.fund.toFixed(4) + "%" : "—"}
                    </td>
                    <td style={{ padding:"10px 14px", textAlign:"right", borderBottom:"1px solid rgba(255,255,255,0.03)" }}>
                      <PnlSparkline data={c.spark} width={90} height={28} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Footer */}
        <div style={{ padding: "8px 16px", borderTop: "1px solid rgba(255,255,255,0.05)", display:"flex", alignItems:"center", gap:8, fontSize:11, color:"#475569", fontFamily:"var(--u2-font-mono)", flexShrink:0 }}>
          <window.Icon name="RefreshCw" size={11} />
          <span>Live prices · updates every 2s</span>
          <span style={{ marginLeft: "auto" }}>{filtered.length} assets</span>
        </div>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   2. SIGNALS PAGE — AI signal feed
   ═══════════════════════════════════════════════════════════════ */
function SignalsPage({ mobile, onNav }) {
  const [filter, setFilter]     = _mkUs("all");
  const [minConf, setMinConf]   = _mkUs(50);
  const [sym, setSym]           = _mkUs("");

  const symOptions = ["BTC/USDT","ETH/USDT","SOL/USDT","BNB/USDT","AVAX/USDT","NEAR/USDT"].map(function(s) { return { value: s, label: s }; });

  const filtered = _SIGNALS.filter(function(s) {
    if (filter === "bullish"  && s.direction !== "LONG")  return false;
    if (filter === "bearish"  && s.direction !== "SHORT") return false;
    if (filter === "highconf" && s.confidence < 75)       return false;
    if (s.confidence < minConf) return false;
    if (sym && s.symbol !== sym) return false;
    return true;
  });

  const topSignals = _SIGNALS.slice().sort(function(a,b) { return b.confidence - a.confidence; }).slice(0,3);

  if (mobile) {
    return (
      <div style={{ display: "flex", flexDirection: "column", background: "#000", overflowY: "auto" }}>
        <MobileTopBar screen="signals" onMenu={function() {}} />
        {/* ConsensusViewer scrolls horizontally on mobile */}
        <div style={{ overflowX: "auto", padding: "10px 12px" }}>
          <div style={{ minWidth: 600 }}>
            <ConsensusViewer agents={_CONSENSUS_AGENTS} decision="LONG" confidence={74} />
          </div>
        </div>
        <div style={{ display: "flex", gap: 4, padding: "0 12px 8px", overflowX: "auto" }}>
          {["all","bullish","bearish","highconf"].map(function(f) {
            const labels = { all:"All", bullish:"Bullish", bearish:"Bearish", highconf:"High Conf" };
            return (
              <button key={f} onClick={function() { setFilter(f); }} style={{
                padding:"5px 12px", borderRadius:6, border:0, fontSize:11, fontFamily:"var(--u2-font-mono)", cursor:"pointer", flexShrink:0,
                background: filter===f ? "rgba(0,240,255,0.12)" : "rgba(255,255,255,0.04)",
                color: filter===f ? "#00f0ff" : "#94a3b8",
              }}>{labels[f]}</button>
            );
          })}
        </div>
        <div style={{ padding: "0 12px", display: "flex", flexDirection: "column", gap: 10 }}>
          {filtered.length === 0 ? (
            <EmptyState icon="Radio" title="No signals match" description="Try widening filters or lowering minimum confidence." action={<button onClick={function() { setFilter("all"); setMinConf(0); setSym(""); }} style={{ padding:"8px 16px", borderRadius:8, border:0, background:"rgba(0,240,255,0.12)", color:"#00f0ff", cursor:"pointer", fontSize:13 }}>Reset filters</button>} />
          ) : filtered.map(function(s) {
            return <SignalCard key={s.symbol+s.direction} symbol={s.symbol} direction={s.direction} confidence={s.confidence} agents={s.agents} timeframe={s.timeframe} entry={s.entry} target={s.target} stop={s.stop} ts={s.ts} />;
          })}
        </div>
      </div>
    );
  }

  return (
    <div style={{ display: "flex", height: "100vh", background: "#000", overflow: "hidden" }}>
      <PlatformNav active="signals" onNav={onNav} />
      <div style={{ flex: 1, display: "flex", overflow: "hidden" }}>

        {/* ── Main feed ───────────────────────────────────── */}
        <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>
          {/* Sticky ConsensusViewer */}
          <div style={{ padding: "12px 16px", borderBottom: "1px solid rgba(255,255,255,0.05)", flexShrink: 0 }}>
            <ConsensusViewer agents={_CONSENSUS_AGENTS} decision="LONG" confidence={74} />
          </div>

          {/* Filter row */}
          <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 16px", borderBottom: "1px solid rgba(255,255,255,0.05)", flexShrink: 0 }}>
            <SegmentedToggle
              options={[
                { value:"all",      label:"All" },
                { value:"bullish",  label:"Bullish" },
                { value:"bearish",  label:"Bearish" },
                { value:"highconf", label:"High Confidence" },
              ]}
              value={filter}
              onChange={setFilter}
            />
            <Combobox
              value={sym}
              onChange={setSym}
              options={symOptions}
              placeholder="All symbols…"
            />
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginLeft: "auto" }}>
              <span style={{ fontSize: 11, color: "#64748b", fontFamily: "var(--u2-font-mono)", whiteSpace: "nowrap" }}>Min confidence</span>
              <Slider value={minConf} onChange={setMinConf} min={0} max={100} step={5} suffix="%" style={{ width: 120 }} />
              <span style={{ fontSize: 12, fontFamily: "var(--u2-font-mono)", color: "#fff", width: 36 }}>{minConf}%</span>
            </div>
          </div>

          {/* Signal feed */}
          <div style={{ flex: 1, overflowY: "auto", padding: "12px 16px", display: "flex", flexDirection: "column", gap: 10 }}>
            {filtered.length === 0 ? (
              <EmptyState icon="Radio" title="No signals match your filters" description="Try widening your filters or lowering minimum confidence. New signals arrive every 30 seconds." action={<Button variant="secondary" size="sm" onClick={function() { setFilter("all"); setMinConf(0); setSym(""); }}>Clear filters</Button>} />
            ) : filtered.map(function(s) {
              return (
                <div key={s.symbol + s.direction}>
                  <SignalCard symbol={s.symbol} direction={s.direction} confidence={s.confidence} agents={s.agents} timeframe={s.timeframe} entry={s.entry} target={s.target} stop={s.stop} ts={s.ts} />
                  <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 6 }}>
                    <Button variant="primary" size="sm" leading="Zap">Deploy as Bot</Button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* ── Right rail: Today's plan ─────────────────── */}
        <div style={{ width: 300, flexShrink: 0, borderLeft: "1px solid rgba(255,255,255,0.05)", display: "flex", flexDirection: "column", overflow: "hidden" }}>
          <div style={{ padding: "12px 16px", borderBottom: "1px solid rgba(255,255,255,0.05)", flexShrink: 0 }}>
            <div style={{ fontSize: 14, fontWeight: 700, color: "#fff", fontFamily: "var(--u2-font-display)", letterSpacing: "-0.01em" }}>Today's Plan</div>
            <div style={{ fontSize: 11, color: "#64748b", marginTop: 2, fontFamily: "var(--u2-font-mono)" }}>Top 3 by confidence</div>
          </div>
          <div style={{ flex: 1, overflowY: "auto", padding: "12px 14px", display: "flex", flexDirection: "column", gap: 12 }}>
            {topSignals.map(function(s, i) {
              return (
                <ValueCard
                  key={s.symbol + i}
                  variant="glow"
                  icon={s.direction === "LONG" ? "TrendingUp" : "TrendingDown"}
                  tag={"#" + (i+1) + " · " + s.confidence + "% conf"}
                  title={s.symbol + " " + s.direction}
                  body={"Entry " + s.entry + " · TP " + s.target + " · SL " + s.stop + " · " + s.timeframe}
                />
              );
            })}
            <div style={{ marginTop: "auto", paddingTop: 12, borderTop: "1px solid rgba(255,255,255,0.05)" }}>
              <div style={{ fontSize: 11, color: "#64748b", fontFamily: "var(--u2-font-mono)", marginBottom: 8 }}>No signals match? Try adjusting your strategy agents in</div>
              <Button variant="secondary" size="sm" full leading="Layers" onClick={function() { onNav("backtest"); }}>Strategies</Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ── Export ───────────────────────────────────────────────────── */
Object.assign(window, { MarketsPage, SignalsPage });
