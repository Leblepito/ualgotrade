/* ══════════════════════════════════════════════════════════════════
   Phase 3 · Screens 05–08
   05 /portfolio · 06 /markets · 07 /settings · 08 /swarm
   ══════════════════════════════════════════════════════════════════ */
const { useState: _usB, useEffect: _ueB, useRef: _urB } = React;
const {
  Button, IconButton, Badge, Pill, Chip,
  TextInput, Select, Slider, Switch,
  Modal, Tabs, Table,
  StatCard, Sparkline, EmptyState,
  Card, Avatar, Tag, KpiTile,
  ProgressBar, DateRange, Icon,
  PlatformNav, MobileTopBar,
  u2tokens: _t,
} = window;
const {
  PriceCell, PnlSparkline, ConsensusViewer,
  LeverageSlider, DrawdownMeter,
  KillSwitchBanner, BotStatusCard,
  ExchangeLogoPicker,
} = window;

/* ── portfolio mock data ──────────────────────────────────────── */
var _ALLOC = [
  { label:"BTC Momentum", pct:35, color:"#00f0ff" },
  { label:"ETH Mean Rev",  pct:25, color:"#a855f7" },
  { label:"SOL Scalper",   pct:20, color:"#00ff88" },
  { label:"Multi Trend",   pct:15, color:"#ffaa00" },
  { label:"Cash",          pct:5,  color:"#475569" },
];

var _HOLDINGS = [
  { asset:"BTC",  qty:2.145,  avgCost:58420, mark:67420, pnl:+19305, pct:+15.4, spark:[1,2,1.5,3,2.5,4,3.8,5,4.2,5.8,5.5,6.2,5.9,7,6.8] },
  { asset:"ETH",  qty:18.5,   avgCost:3100,  mark:3512,  pnl:+7622,  pct:+13.3, spark:[3,2.8,3.5,3.2,4,3.8,4.5,4.2,5,4.8,5.5,5.2,6,5.8,6.5] },
  { asset:"SOL",  qty:240,    avgCost:138,   mark:148.2, pnl:+2448,  pct:+7.4,  spark:[1,1.2,1.5,1.3,2,1.8,2.5,2.2,3,2.8,3.5,3.2,4,3.8,4.5] },
  { asset:"BNB",  qty:45,     avgCost:562,   mark:598.4, pnl:+1638,  pct:+6.5,  spark:[0.5,0.8,0.6,1,0.9,1.2,1.1,1.5,1.4,1.8,1.6,2,1.9,2.2,2.4] },
  { asset:"AVAX", qty:380,    avgCost:38.2,  mark:34.82, pnl:-1284,  pct:-8.8,  spark:[5,4.8,4.5,4.2,3.9,3.6,3.3,3,2.8,2.6,2.4,2.2,2,1.8,1.6] },
  { asset:"ADA",  qty:12400,  avgCost:0.51,  mark:0.482, pnl:-347,   pct:-5.5,  spark:[2,1.9,1.8,1.7,1.6,1.5,1.4,1.3,1.2,1.1,1,0.9,0.8,0.7,0.6] },
];

var _CORR_SYMS = ["BTC","ETH","SOL","BNB","ADA","AVAX"];
var _CORR = [
  [1.00, 0.82, 0.71, 0.75, 0.64, 0.69],
  [0.82, 1.00, 0.78, 0.72, 0.68, 0.74],
  [0.71, 0.78, 1.00, 0.65, 0.59, 0.83],
  [0.75, 0.72, 0.65, 1.00, 0.61, 0.63],
  [0.64, 0.68, 0.59, 0.61, 1.00, 0.58],
  [0.69, 0.74, 0.83, 0.63, 0.58, 1.00],
];

var _EQ_30  = Array.from({length:30},  function(_,i){ return 1080000 + Math.sin(i*0.4)*48000 + i*3400 + Math.random()*18000; });
var _EQ_90  = Array.from({length:90},  function(_,i){ return 920000  + Math.sin(i*0.2)*75000 + i*2200 + Math.random()*28000; });
var _EQ_365 = Array.from({length:365}, function(_,i){ return 720000  + Math.sin(i*0.1)*96000 + i*1380 + Math.random()*36000; });
var _EQ_SETS = { "30d": _EQ_30, "90d": _EQ_90, "1y": _EQ_365 };

/* ── markets mock data ────────────────────────────────────────── */
var _INIT_COINS = [
  { rank:1,  sym:"BTC",   name:"Bitcoin",   basePrice:67420,   ch24:+2.54, ch7:+8.2,  vol:"$28.4B",  mcap:"$1.33T" },
  { rank:2,  sym:"ETH",   name:"Ethereum",  basePrice:3512,    ch24:+1.83, ch7:+5.7,  vol:"$12.1B",  mcap:"$422B"  },
  { rank:3,  sym:"BNB",   name:"BNB",       basePrice:598.4,   ch24:-0.72, ch7:+3.1,  vol:"$1.8B",   mcap:"$89B"   },
  { rank:4,  sym:"SOL",   name:"Solana",    basePrice:148.2,   ch24:+3.11, ch7:+12.4, vol:"$4.2B",   mcap:"$68B"   },
  { rank:5,  sym:"ADA",   name:"Cardano",   basePrice:0.4820,  ch24:-1.24, ch7:-2.1,  vol:"$620M",   mcap:"$17B"   },
  { rank:6,  sym:"AVAX",  name:"Avalanche", basePrice:34.82,   ch24:+4.20, ch7:+9.8,  vol:"$840M",   mcap:"$14B"   },
  { rank:7,  sym:"DOT",   name:"Polkadot",  basePrice:7.14,    ch24:-0.48, ch7:+1.3,  vol:"$380M",   mcap:"$9.8B"  },
  { rank:8,  sym:"MATIC", name:"Polygon",   basePrice:0.896,   ch24:+1.92, ch7:+4.6,  vol:"$590M",   mcap:"$8.9B"  },
  { rank:9,  sym:"LINK",  name:"Chainlink", basePrice:14.58,   ch24:+2.77, ch7:+7.2,  vol:"$510M",   mcap:"$8.7B"  },
  { rank:10, sym:"UNI",   name:"Uniswap",   basePrice:9.24,    ch24:-0.35, ch7:+2.8,  vol:"$220M",   mcap:"$6.1B"  },
  { rank:11, sym:"ATOM",  name:"Cosmos",    basePrice:8.42,    ch24:+1.14, ch7:-1.2,  vol:"$180M",   mcap:"$3.3B"  },
  { rank:12, sym:"LTC",   name:"Litecoin",  basePrice:84.20,   ch24:+0.68, ch7:+3.4,  vol:"$420M",   mcap:"$6.3B"  },
];

/* ── swarm mock data ──────────────────────────────────────────── */
var _SWARM_AGENTS = [
  { id:1, name:"Trend-A",    strategy:"Trend Following", status:"live",    pnl:+842,  trades:14, uptime:"6d 2h",  conf:88, votes:[1,1,1,0,1,1,1] },
  { id:2, name:"Momentum-B", strategy:"Momentum",        status:"live",    pnl:+1204, trades:22, uptime:"6d 2h",  conf:74, votes:[1,1,0,1,1,0,1] },
  { id:3, name:"Volume-C",   strategy:"Volume Profile",  status:"paused",  pnl:+312,  trades:8,  uptime:"4d 18h", conf:55, votes:[0,1,0,0,1,0,0] },
  { id:4, name:"Pattern-D",  strategy:"Pattern Recog.",  status:"live",    pnl:+670,  trades:11, uptime:"6d 2h",  conf:81, votes:[1,0,1,1,0,1,1] },
  { id:5, name:"Sentiment-E",strategy:"NLP Sentiment",   status:"live",    pnl:+490,  trades:9,  uptime:"5d 14h", conf:67, votes:[1,1,1,0,1,1,0] },
  { id:6, name:"Macro-F",    strategy:"Macro Signals",   status:"stopped", pnl:-128,  trades:4,  uptime:"2d 6h",  conf:42, votes:[0,0,1,0,0,0,0] },
  { id:7, name:"ML-G",       strategy:"Neural Net",      status:"live",    pnl:+1580, trades:31, uptime:"6d 2h",  conf:92, votes:[1,1,1,1,1,1,1] },
  { id:8, name:"ML-H",       strategy:"Gradient Boost",  status:"live",    pnl:+388,  trades:7,  uptime:"3d 9h",  conf:63, votes:[0,1,1,0,1,1,0] },
];

var _SWARM_CONSENSUS_AGENTS = [
  { name:"Trend-A",    vote:"LONG",  weight:88 },
  { name:"Momentum-B", vote:"LONG",  weight:74 },
  { name:"Volume-C",   vote:"HOLD",  weight:55 },
  { name:"Pattern-D",  vote:"LONG",  weight:81 },
  { name:"Sentiment-E",vote:"LONG",  weight:67 },
  { name:"Macro-F",    vote:"HOLD",  weight:42 },
  { name:"ML-G",       vote:"LONG",  weight:92 },
  { name:"ML-H",       vote:"SHORT", weight:63 },
];

var _SIGNAL_QUEUE = [
  { sym:"BTC/USDT", dir:"LONG",  conf:84, agents:"6/8", ts:"0:14" },
  { sym:"ETH/USDT", dir:"LONG",  conf:71, agents:"5/8", ts:"1:32" },
  { sym:"SOL/USDT", dir:"SHORT", conf:65, agents:"5/8", ts:"3:08" },
  { sym:"BNB/USDT", dir:"LONG",  conf:79, agents:"6/8", ts:"4:45" },
  { sym:"AVAX/USDT",dir:"SHORT", conf:58, agents:"5/8", ts:"6:20" },
  { sym:"ADA/USDT", dir:"LONG",  conf:62, agents:"5/8", ts:"7:55" },
  { sym:"BTC/USDT", dir:"LONG",  conf:77, agents:"6/8", ts:"9:12" },
  { sym:"ETH/USDT", dir:"SHORT", conf:68, agents:"5/8", ts:"10:44" },
];

/* ── SVG Donut helper ─────────────────────────────────────────── */
function _Donut(props) {
  var slices = props.slices;
  var size   = props.size || 160;
  var r = size / 2 - 20;
  var cx = size / 2, cy = size / 2;
  var cumA = -Math.PI / 2;
  var segs = slices.map(function(s) {
    var angle = (s.pct / 100) * 2 * Math.PI;
    var sa = cumA; cumA += angle;
    var ea = cumA;
    var x0 = cx + r * Math.cos(sa), y0 = cy + r * Math.sin(sa);
    var x1 = cx + r * Math.cos(ea), y1 = cy + r * Math.sin(ea);
    var lg = angle > Math.PI ? 1 : 0;
    return Object.assign({}, s, { d: "M "+x0+" "+y0+" A "+r+" "+r+" 0 "+lg+" 1 "+x1+" "+y1 });
  });
  return (
    <svg width={size} height={size}>
      {segs.map(function(s, i) {
        return <path key={i} d={s.d} fill="none" stroke={s.color} strokeWidth="24" opacity="0.9" />;
      })}
      <circle cx={cx} cy={cy} r={r - 12} fill="rgba(0,0,0,0.75)" />
      <text x={cx} y={cy - 5} textAnchor="middle" fill="#fff" fontFamily="var(--u2-font-mono)" fontSize="15" fontWeight="700">$1.24M</text>
      <text x={cx} y={cy + 13} textAnchor="middle" fill="#64748b" fontFamily="var(--u2-font-mono)" fontSize="10">Total AUM</text>
    </svg>
  );
}

/* ── correlation color ────────────────────────────────────────── */
function _corrColor(v) {
  if (v >= 0.85) return "rgba(0,240,255,0.6)";
  if (v >= 0.70) return "rgba(0,240,255,0.35)";
  if (v >= 0.50) return "rgba(0,240,255,0.18)";
  if (v >= 0.20) return "rgba(148,163,184,0.12)";
  if (v >= 0)    return "rgba(148,163,184,0.06)";
  if (v >= -0.3) return "rgba(255,51,102,0.15)";
  return "rgba(255,51,102,0.35)";
}

/* ══════════════════════════════════════════════════════════════════
   05 · /portfolio
   ══════════════════════════════════════════════════════════════════ */
function PortfolioScreen({ mobile, onNav }) {
  const [eqRange, setEqRange] = _usB("30d");

  var holdingCols = [
    { key:"asset",   label:"Asset",    render: function(r) { return <span style={{ fontFamily:"var(--u2-font-display)", fontWeight:700, color:"#fff" }}>{r.asset}</span>; } },
    { key:"qty",     label:"Qty",      mono:true, align:"right" },
    { key:"avgCost", label:"Avg Cost", mono:true, align:"right", render: function(r) { return <span style={{ fontFamily:"var(--u2-font-mono)", fontVariantNumeric:"tabular-nums" }}>${r.avgCost.toLocaleString()}</span>; } },
    { key:"mark",    label:"Mark",     mono:true, align:"right", render: function(r) { return <PriceCell price={r.mark} decimals={r.mark < 1 ? 4 : 2} />; } },
    { key:"pnl",     label:"Unr. PnL", mono:true, align:"right", render: function(r) {
      return <span style={{ color: r.pnl >= 0 ? _t.green : _t.red, fontFamily:"var(--u2-font-mono)", fontVariantNumeric:"tabular-nums", fontWeight:600 }}>
        {r.pnl >= 0 ? "+" : ""}${Math.abs(r.pnl).toLocaleString()} <span style={{ fontSize:11, opacity:0.75 }}>({r.pct >= 0 ? "+" : ""}{r.pct}%)</span>
      </span>;
    }},
    { key:"spark",   label:"7D",       render: function(r) { return <PnlSparkline data={r.spark} width={80} height={24} />; } },
  ];

  return (
    <div style={{ display:"flex", minHeight:"100vh", background:"#000" }}>
      {!mobile && <PlatformNav active="portfolio" onNav={onNav} />}
      <div style={{ flex:1, display:"flex", flexDirection:"column", minWidth:0 }}>
        {mobile && <MobileTopBar title="Portfolio" active="portfolio" onNav={onNav} />}
        <main style={{ flex:1, overflowY:"auto", padding: mobile ? "16px" : "28px 32px" }}>
          <h1 style={{ fontFamily:"var(--u2-font-display)", fontWeight:700, fontSize: mobile ? 20 : 26, color:"#fff", margin:"0 0 20px", letterSpacing:"-0.02em" }}>Portfolio</h1>

          {/* KPI strip */}
          <div style={{ display:"grid", gridTemplateColumns: mobile ? "repeat(2,1fr)" : "repeat(4,1fr)", gap:12, marginBottom:20 }}>
            <KpiTile label="Total Equity"   value="$1.24M"  spark={_EQ_30}  sparkColor={_t.cyan}  />
            <KpiTile label="24h PnL"        value="+$4,820" spark={Array.from({length:24},function(_,i){return 100+Math.sin(i*0.6)*40+i*8;})} sparkColor={_t.green} delta={+0.39} />
            <KpiTile label="7d PnL"         value="+$28.4K" spark={Array.from({length:7}, function(_,i){return 800+i*400+Math.random()*200;})} sparkColor={_t.green} delta={+2.34} />
            <KpiTile label="30d PnL"        value="+$142K"  spark={_EQ_30}  sparkColor={_t.green} delta={+12.9} />
          </div>

          {/* Allocation + equity curve */}
          <div style={{ display:"grid", gridTemplateColumns: mobile ? "1fr" : "300px 1fr", gap:16, marginBottom:20 }}>
            <Card title="Allocation">
              <div style={{ display:"flex", justifyContent:"center", marginBottom:12 }}>
                <_Donut slices={_ALLOC} size={mobile ? 150 : 170} />
              </div>
              <div style={{ display:"flex", flexDirection:"column", gap:7 }}>
                {_ALLOC.map(function(sl) {
                  return (
                    <div key={sl.label} style={{ display:"flex", alignItems:"center", justifyContent:"space-between" }}>
                      <div style={{ display:"flex", alignItems:"center", gap:8 }}>
                        <span style={{ width:10, height:10, borderRadius:3, background:sl.color, display:"inline-block", boxShadow:"0 0 8px "+sl.color+"66" }} />
                        <span style={{ fontSize:12, color:"#fff" }}>{sl.label}</span>
                      </div>
                      <span style={{ fontSize:12, fontFamily:"var(--u2-font-mono)", color:_t.textSecondary }}>{sl.pct}%</span>
                    </div>
                  );
                })}
              </div>
            </Card>
            <Card title="Performance" actions={
              <div style={{ display:"inline-flex", gap:2, padding:3, background:"rgba(255,255,255,0.03)", border:"1px solid rgba(255,255,255,0.06)", borderRadius:8 }}>
                {["30d","90d","1y"].map(function(r) {
                  return <button key={r} onClick={function() { setEqRange(r); }} style={{ padding:"4px 10px", borderRadius:6, border:0, background: eqRange===r ? "rgba(0,240,255,0.12)" : "transparent", color: eqRange===r ? _t.cyan : _t.textMuted, fontSize:11, fontWeight:600, cursor:"pointer" }}>{r}</button>;
                })}
              </div>
            }>
              <div style={{ padding:"8px 0" }}>
                <Sparkline data={_EQ_SETS[eqRange]} color={_t.green} width={mobile ? 300 : 560} height={130} fill={true} />
              </div>
            </Card>
          </div>

          {/* Holdings table */}
          <Card title="Holdings" subtitle="Open positions" style={{ marginBottom:20 }}>
            {mobile ? (
              <div style={{ display:"flex", flexDirection:"column", gap:10 }}>
                {_HOLDINGS.map(function(h) {
                  return (
                    <div key={h.asset} style={{ display:"flex", justifyContent:"space-between", alignItems:"center", padding:"12px 14px", borderRadius:10, background:"rgba(255,255,255,0.02)", border:"1px solid rgba(255,255,255,0.06)" }}>
                      <div>
                        <div style={{ fontWeight:700, color:"#fff", fontSize:15, fontFamily:"var(--u2-font-display)" }}>{h.asset}</div>
                        <div style={{ fontSize:11, color:_t.textMuted, fontFamily:"var(--u2-font-mono)", marginTop:2 }}>Qty: {h.qty}</div>
                      </div>
                      <div style={{ textAlign:"right" }}>
                        <PriceCell price={h.mark} decimals={h.mark < 1 ? 4 : 2} />
                        <div style={{ fontSize:12, color: h.pnl>=0 ? _t.green : _t.red, fontFamily:"var(--u2-font-mono)", fontVariantNumeric:"tabular-nums", marginTop:2, fontWeight:600 }}>
                          {h.pnl>=0?"+":""}{h.pct}%
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <Table columns={holdingCols} rows={_HOLDINGS} dense={false} striped={true} />
            )}
          </Card>

          {/* Correlation matrix */}
          {!mobile && (
            <Card title="Correlation Matrix" subtitle="30-day rolling · –1 to +1">
              <div style={{ overflowX:"auto" }}>
                <table style={{ borderCollapse:"separate", borderSpacing:3 }}>
                  <thead>
                    <tr>
                      <th style={{ width:54 }} />
                      {_CORR_SYMS.map(function(s) {
                        return <th key={s} style={{ padding:"4px 8px", fontSize:11, fontFamily:"var(--u2-font-mono)", color:_t.textMuted, textAlign:"center", fontWeight:500 }}>{s}</th>;
                      })}
                    </tr>
                  </thead>
                  <tbody>
                    {_CORR.map(function(row, ri) {
                      return (
                        <tr key={ri}>
                          <td style={{ fontSize:11, fontFamily:"var(--u2-font-mono)", color:"#fff", fontWeight:600, paddingRight:8 }}>{_CORR_SYMS[ri]}</td>
                          {row.map(function(v, ci) {
                            return (
                              <td key={ci} style={{ padding:0 }}>
                                <div style={{ width:54, height:34, display:"grid", placeItems:"center", borderRadius:6, background: _corrColor(v), fontSize:11, fontFamily:"var(--u2-font-mono)", fontVariantNumeric:"tabular-nums", color: ri===ci ? "#fff" : v > 0.6 ? _t.cyan : _t.textSecondary, fontWeight: ri===ci ? 700 : 400 }}>
                                  {ri===ci ? "—" : v.toFixed(2)}
                                </div>
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <div style={{ display:"flex", gap:20, marginTop:14, fontSize:11, fontFamily:"var(--u2-font-mono)" }}>
                {[["Strong",_t.cyan],["Moderate","rgba(0,240,255,0.5)"],["Weak",_t.textMuted],["Inverse",_t.red]].map(function(x) {
                  return <span key={x[0]} style={{ display:"flex", alignItems:"center", gap:5, color:_t.textMuted }}><span style={{ width:12, height:12, borderRadius:3, background:x[1], display:"inline-block" }} />{x[0]}</span>;
                })}
              </div>
            </Card>
          )}
        </main>
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════════
   06 · /markets
   ══════════════════════════════════════════════════════════════════ */
function MarketsScreen({ mobile, onNav }) {
  const [coins, setCoins]     = _usB(function() {
    return _INIT_COINS.map(function(c) { return Object.assign({}, c, { price: c.basePrice, prev: c.basePrice, watchlist: false }); });
  });
  const [query, setQuery]     = _usB("");
  const [sortKey, setSortKey] = _usB("rank");
  const [sortDir, setSortDir] = _usB("asc");

  _ueB(function() {
    var iv = setInterval(function() {
      setCoins(function(prev) {
        return prev.map(function(c) {
          var delta = (Math.random() - 0.496) * 0.003;
          return Object.assign({}, c, { prev: c.price, price: c.price * (1 + delta) });
        });
      });
    }, 1800);
    return function() { clearInterval(iv); };
  }, []);

  function toggleSort(key) {
    if (sortKey === key) { setSortDir(function(d) { return d === "asc" ? "desc" : "asc"; }); }
    else { setSortKey(key); setSortDir("asc"); }
  }

  function toggleWatch(sym) {
    setCoins(function(prev) {
      return prev.map(function(c) { return c.sym === sym ? Object.assign({}, c, { watchlist: !c.watchlist }) : c; });
    });
  }

  var filtered = coins.filter(function(c) {
    return !query || c.sym.toLowerCase().includes(query.toLowerCase()) || c.name.toLowerCase().includes(query.toLowerCase());
  }).sort(function(a, b) {
    var va = a[sortKey], vb = b[sortKey];
    return sortDir === "asc" ? (va > vb ? 1 : -1) : (va < vb ? 1 : -1);
  });

  function SortTh(props) {
    var k = props.k, label = props.label, align = props.align;
    var active = sortKey === k;
    return (
      <th onClick={function() { toggleSort(k); }} style={{ padding: mobile ? "8px 10px" : "10px 14px", textAlign: align || "left", color: active ? _t.cyan : _t.textMuted, fontWeight:500, fontSize:11, textTransform:"uppercase", letterSpacing:"0.08em", fontFamily:"var(--u2-font-mono)", borderBottom:"1px solid rgba(255,255,255,0.06)", cursor:"pointer", whiteSpace:"nowrap", userSelect:"none" }}>
        <span style={{ display:"inline-flex", alignItems:"center", gap:4 }}>
          {label}
          {active && <Icon name={sortDir === "asc" ? "ChevronUp" : "ChevronDown"} size={11} />}
        </span>
      </th>
    );
  }

  function fmtPrice(p) {
    if (p >= 10000) return "$" + p.toFixed(0).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    if (p >= 100)   return "$" + p.toFixed(2);
    if (p >= 1)     return "$" + p.toFixed(3);
    return "$" + p.toFixed(4);
  }

  return (
    <div style={{ display:"flex", minHeight:"100vh", background:"#000" }}>
      {!mobile && <PlatformNav active="markets" onNav={onNav} />}
      <div style={{ flex:1, display:"flex", flexDirection:"column", minWidth:0 }}>
        {mobile && <MobileTopBar title="Markets" active="markets" onNav={onNav} />}
        <main style={{ flex:1, overflowY:"auto", padding: mobile ? "16px" : "28px 32px" }}>
          <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:20, gap:12, flexWrap:"wrap" }}>
            <div>
              <h1 style={{ fontFamily:"var(--u2-font-display)", fontWeight:700, fontSize: mobile ? 20 : 26, color:"#fff", margin:0 }}>Markets</h1>
              <div style={{ color:_t.textMuted, fontSize:12, fontFamily:"var(--u2-font-mono)", marginTop:3 }}>
                <span style={{ color:_t.green, marginRight:5 }}>●</span>Live prices · updates every 2s
              </div>
            </div>
            <div style={{ width: mobile ? "100%" : 280 }}>
              <TextInput value={query} onChange={function(e) { setQuery(e.target.value); }} placeholder="Search coin or symbol…" leading="Search" />
            </div>
          </div>

          <div style={{ overflowX:"auto", borderRadius:12, border:"1px solid rgba(255,255,255,0.06)", background:"rgba(255,255,255,0.015)" }}>
            <table style={{ width:"100%", borderCollapse:"collapse", fontSize:13 }}>
              <thead style={{ background:"rgba(15,23,42,0.9)" }}>
                <tr>
                  <SortTh k="rank"   label="#" />
                  <SortTh k="sym"    label="Asset" />
                  {!mobile && <th style={{ padding:"10px 14px", color:_t.textMuted, fontSize:11, fontFamily:"var(--u2-font-mono)", borderBottom:"1px solid rgba(255,255,255,0.06)", fontWeight:500, textTransform:"uppercase", letterSpacing:"0.08em" }}>Price</th>}
                  <SortTh k="ch24"   label="24h%" align="right" />
                  {!mobile && <SortTh k="ch7" label="7d%" align="right" />}
                  {!mobile && <th style={{ padding:"10px 14px", color:_t.textMuted, fontSize:11, fontFamily:"var(--u2-font-mono)", borderBottom:"1px solid rgba(255,255,255,0.06)", fontWeight:500, textTransform:"uppercase", letterSpacing:"0.08em", textAlign:"right" }}>Volume</th>}
                  {!mobile && <th style={{ padding:"10px 14px", color:_t.textMuted, fontSize:11, fontFamily:"var(--u2-font-mono)", borderBottom:"1px solid rgba(255,255,255,0.06)", fontWeight:500, textTransform:"uppercase", letterSpacing:"0.08em", textAlign:"right" }}>Mkt Cap</th>}
                  <th style={{ padding:"10px 14px", borderBottom:"1px solid rgba(255,255,255,0.06)", width:44 }} />
                </tr>
              </thead>
              <tbody>
                {filtered.map(function(c, i) {
                  return (
                    <tr key={c.sym}
                      style={{ borderBottom: i === filtered.length-1 ? "none" : "1px solid rgba(255,255,255,0.04)", transition:"background 100ms" }}
                      onMouseEnter={function(e) { e.currentTarget.style.background = "rgba(255,255,255,0.02)"; }}
                      onMouseLeave={function(e) { e.currentTarget.style.background = "transparent"; }}>
                      <td style={{ padding: mobile ? "10px 10px" : "12px 14px", fontFamily:"var(--u2-font-mono)", color:_t.textMuted, fontSize:11 }}>{c.rank}</td>
                      <td style={{ padding: mobile ? "10px 10px" : "12px 14px" }}>
                        <div style={{ display:"flex", alignItems:"center", gap:10 }}>
                          <div style={{ width:30, height:30, borderRadius:999, background:"linear-gradient(135deg,rgba(0,240,255,0.2),rgba(168,85,247,0.2))", display:"grid", placeItems:"center", fontFamily:"var(--u2-font-display)", fontWeight:800, fontSize:11, color:"#fff", flexShrink:0 }}>{c.sym.slice(0,2)}</div>
                          <div>
                            <div style={{ fontWeight:600, color:"#fff", fontSize:13, fontFamily:"var(--u2-font-display)" }}>{c.sym}</div>
                            {!mobile && <div style={{ fontSize:11, color:_t.textMuted }}>{c.name}</div>}
                          </div>
                        </div>
                      </td>
                      {!mobile && <td style={{ padding:"12px 14px" }}><PriceCell price={c.price} prev={c.prev} decimals={c.price < 1 ? 4 : 2} /></td>}
                      <td style={{ padding: mobile ? "10px 10px" : "12px 14px", textAlign:"right" }}>
                        {mobile && <div style={{ fontFamily:"var(--u2-font-mono)", fontVariantNumeric:"tabular-nums", color:"#fff", fontSize:12, marginBottom:2 }}>{fmtPrice(c.price)}</div>}
                        <span style={{ fontFamily:"var(--u2-font-mono)", fontVariantNumeric:"tabular-nums", color: c.ch24 >= 0 ? _t.green : _t.red, fontSize:12, fontWeight:600 }}>
                          {c.ch24 >= 0 ? "+" : ""}{c.ch24.toFixed(2)}%
                        </span>
                      </td>
                      {!mobile && <td style={{ padding:"12px 14px", textAlign:"right", fontFamily:"var(--u2-font-mono)", fontVariantNumeric:"tabular-nums", color: c.ch7 >= 0 ? _t.green : _t.red, fontSize:12 }}>{c.ch7 >= 0 ? "+" : ""}{c.ch7.toFixed(1)}%</td>}
                      {!mobile && <td style={{ padding:"12px 14px", textAlign:"right", fontFamily:"var(--u2-font-mono)", color:_t.textSecondary, fontSize:12 }}>{c.vol}</td>}
                      {!mobile && <td style={{ padding:"12px 14px", textAlign:"right", fontFamily:"var(--u2-font-mono)", color:_t.textSecondary, fontSize:12 }}>{c.mcap}</td>}
                      <td style={{ padding: mobile ? "10px 8px" : "12px 14px", textAlign:"center" }}>
                        <button onClick={function() { toggleWatch(c.sym); }} style={{ background:"transparent", border:0, cursor:"pointer", color: c.watchlist ? _t.yellow : _t.textMuted, transition:"color 150ms" }}>
                          <Icon name={c.watchlist ? "Star" : "Star"} size={15} style={{ fill: c.watchlist ? _t.yellow : "none" }} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </main>
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════════
   07 · /settings
   ══════════════════════════════════════════════════════════════════ */
function SettingsScreen({ mobile, onNav }) {
  const [settingsTab, setSettingsTab] = _usB("profile");
  const [exchange, setExchange]       = _usB("binance");
  const [leverage, setLeverage]       = _usB(3);
  const [notifs, setNotifs]           = _usB({ email:true, telegram:false, inapp:true, sms:false, discord:false });
  const [twoFA, setTwoFA]             = _usB(false);
  const [killSwitch, setKillSwitch]   = _usB(false);
  const [posSize, setPosSize]         = _usB(10);

  var settingsTabs = [
    { value:"profile",  label:"Profile",      icon:"User" },
    { value:"apikeys",  label:"API Keys",      icon:"Key" },
    { value:"notifs",   label:"Notifications", icon:"Bell" },
    { value:"risk",     label:"Risk Limits",   icon:"ShieldAlert" },
    { value:"billing",  label:"Billing",       icon:"CreditCard" },
  ];

  var invoices = [
    { id:"INV-2026-04", date:"Apr 1, 2026",  amount:"$49.00", status:"Paid" },
    { id:"INV-2026-03", date:"Mar 1, 2026",  amount:"$49.00", status:"Paid" },
    { id:"INV-2026-02", date:"Feb 1, 2026",  amount:"$49.00", status:"Paid" },
    { id:"INV-2026-01", date:"Jan 1, 2026",  amount:"$49.00", status:"Paid" },
  ];

  function setNotif(k, v) { setNotifs(function(n) { return Object.assign({}, n, { [k]: v }); }); }

  return (
    <div style={{ display:"flex", minHeight:"100vh", background:"#000" }}>
      {!mobile && <PlatformNav active="settings" onNav={onNav} />}
      <div style={{ flex:1, display:"flex", flexDirection:"column", minWidth:0 }}>
        {mobile && <MobileTopBar title="Settings" active="settings" onNav={onNav} />}
        <main style={{ flex:1, overflowY:"auto", padding: mobile ? "16px" : "28px 32px" }}>
          <h1 style={{ fontFamily:"var(--u2-font-display)", fontWeight:700, fontSize: mobile ? 20 : 26, color:"#fff", margin:"0 0 20px", letterSpacing:"-0.02em" }}>Settings</h1>

          <div style={{ overflowX:"auto", marginBottom:24 }}>
            <Tabs tabs={settingsTabs} value={settingsTab} onChange={setSettingsTab} variant="underline" />
          </div>

          {settingsTab === "profile" && (
            <div style={{ maxWidth:520, display:"flex", flexDirection:"column", gap:20 }}>
              <div style={{ display:"flex", alignItems:"center", gap:16, padding:20, borderRadius:14, background:"rgba(255,255,255,0.03)", border:"1px solid rgba(255,255,255,0.06)" }}>
                <Avatar name="Alex Chen" size={64} color={_t.cyan} />
                <div style={{ flex:1 }}>
                  <div style={{ fontWeight:700, color:"#fff", fontSize:16, fontFamily:"var(--u2-font-display)" }}>Alex Chen</div>
                  <div style={{ fontSize:12, color:_t.textMuted, marginTop:2 }}>alex@example.com</div>
                </div>
                <Button variant="secondary" size="sm" leading="Upload">Change photo</Button>
              </div>
              <TextInput label="Display Name" value="Alex Chen" placeholder="Your name" />
              <TextInput label="Email Address" value="alex@example.com" type="email" placeholder="Email" />
              <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", padding:"14px 16px", borderRadius:12, background:"rgba(255,255,255,0.03)", border:"1px solid rgba(255,255,255,0.06)" }}>
                <div>
                  <div style={{ fontWeight:600, color:"#fff", fontSize:14 }}>Two-Factor Authentication</div>
                  <div style={{ fontSize:12, color:_t.textMuted, marginTop:2 }}>Protect your account with 2FA</div>
                </div>
                <Switch checked={twoFA} onChange={setTwoFA} />
              </div>
              <Button variant="primary" size="md" leading="Save">Save Changes</Button>
            </div>
          )}

          {settingsTab === "apikeys" && (
            <div style={{ display:"flex", flexDirection:"column", gap:20 }}>
              <div>
                <div style={{ fontSize:13, fontWeight:500, color:_t.textSecondary, marginBottom:12 }}>Connected Exchange</div>
                <ExchangeLogoPicker value={exchange} onChange={setExchange} />
              </div>
              <div style={{ display:"flex", flexDirection:"column", gap:10, maxWidth:560 }}>
                {[["Binance","API Key","••••••••••••••••XYZK"],["Binance","Secret Key","••••••••••••••••ABCD"]].map(function(item, i) {
                  return (
                    <div key={i} style={{ display:"flex", alignItems:"center", gap:12, padding:"12px 16px", borderRadius:12, background:"rgba(255,255,255,0.03)", border:"1px solid rgba(255,255,255,0.06)" }}>
                      <div style={{ flex:1 }}>
                        <div style={{ fontSize:11, color:_t.textMuted, fontFamily:"var(--u2-font-mono)", textTransform:"uppercase", letterSpacing:"0.08em", marginBottom:3 }}>{item[0]} · {item[1]}</div>
                        <div style={{ fontFamily:"var(--u2-font-mono)", color:"#fff", fontSize:13 }}>{item[2]}</div>
                      </div>
                      <div style={{ display:"flex", gap:6 }}>
                        <Button variant="ghost" size="xs" leading="Eye">Show</Button>
                        <Button variant="danger" size="xs" leading="Trash2">Revoke</Button>
                      </div>
                    </div>
                  );
                })}
                <Button variant="secondary" size="sm" leading="Plus">Add New Key Pair</Button>
              </div>
            </div>
          )}

          {settingsTab === "notifs" && (
            <div style={{ maxWidth:520, display:"flex", flexDirection:"column", gap:12 }}>
              {[
                { k:"email",    label:"Email Alerts",      desc:"Signal notifications to your inbox" },
                { k:"telegram", label:"Telegram Bot",       desc:"Real-time signals via @u2AlgoBot" },
                { k:"inapp",    label:"In-App Notifications",desc:"Bell icon in the platform" },
                { k:"sms",      label:"SMS Alerts",         desc:"Critical signals to your phone" },
                { k:"discord",  label:"Discord Webhook",    desc:"Post to your trading channel" },
              ].map(function(n) {
                return (
                  <div key={n.k} style={{ display:"flex", alignItems:"center", justifyContent:"space-between", padding:"14px 16px", borderRadius:12, background:"rgba(255,255,255,0.03)", border:"1px solid rgba(255,255,255,0.06)" }}>
                    <div>
                      <div style={{ fontWeight:600, color:"#fff", fontSize:14 }}>{n.label}</div>
                      <div style={{ fontSize:12, color:_t.textMuted, marginTop:2 }}>{n.desc}</div>
                    </div>
                    <Switch checked={notifs[n.k]} onChange={function(v) { setNotif(n.k, v); }} />
                  </div>
                );
              })}
            </div>
          )}

          {settingsTab === "risk" && (
            <div style={{ maxWidth:560, display:"flex", flexDirection:"column", gap:16 }}>
              <LeverageSlider value={leverage} onChange={setLeverage} max={50} />
              <DrawdownMeter current={-3.2} max={-12.5} limit={-20} />
              <Card title="Position Sizing" subtitle="Max % of portfolio per trade">
                <Slider value={posSize} onChange={setPosSize} min={1} max={50} color={posSize > 20 ? _t.yellow : _t.cyan} label="Max Position Size" suffix="%" marks={["1%","10%","25%","50%"]} />
              </Card>
              <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", padding:"16px 18px", borderRadius:12, background:"rgba(255,51,102,0.06)", border:"1px solid rgba(255,51,102,0.2)" }}>
                <div>
                  <div style={{ fontWeight:700, color:"#fff", fontSize:14 }}>Kill Switch</div>
                  <div style={{ fontSize:12, color:_t.textMuted, marginTop:2 }}>Instantly halt all active bots</div>
                </div>
                <Switch checked={killSwitch} onChange={setKillSwitch} />
              </div>
            </div>
          )}

          {settingsTab === "billing" && (
            <div style={{ maxWidth:560, display:"flex", flexDirection:"column", gap:20 }}>
              <div style={{ padding:20, borderRadius:14, background:"linear-gradient(135deg,rgba(0,240,255,0.08),rgba(168,85,247,0.06))", border:"1px solid rgba(0,240,255,0.2)" }}>
                <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:12 }}>
                  <div>
                    <div style={{ fontFamily:"var(--u2-font-display)", fontWeight:700, color:"#fff", fontSize:18 }}>Pro Plan</div>
                    <div style={{ fontSize:12, color:_t.textMuted, marginTop:2 }}>$49/month · renews May 1, 2026</div>
                  </div>
                  <span style={{ padding:"4px 12px", borderRadius:999, background:"rgba(0,240,255,0.12)", color:_t.cyan, fontSize:11, fontWeight:700, fontFamily:"var(--u2-font-mono)", border:"1px solid rgba(0,240,255,0.25)" }}>ACTIVE</span>
                </div>
                <div style={{ display:"flex", gap:8 }}>
                  <Button variant="primary" size="sm" leading="Zap">Upgrade to Elite</Button>
                  <Button variant="ghost" size="sm">Cancel plan</Button>
                </div>
              </div>
              <Card title="Invoice History">
                <Table columns={[
                  { key:"id",     label:"Invoice",    mono:true },
                  { key:"date",   label:"Date",       mono:true },
                  { key:"amount", label:"Amount",     mono:true, align:"right" },
                  { key:"status", label:"Status",     align:"right", render:function(r) {
                    return <span style={{ fontSize:10, padding:"2px 8px", borderRadius:999, background:"rgba(0,255,136,0.1)", color:_t.green, border:"1px solid rgba(0,255,136,0.25)", fontFamily:"var(--u2-font-mono)", fontWeight:700 }}>{r.status}</span>;
                  }},
                ]} rows={invoices} dense={true} />
              </Card>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════════
   08 · /swarm
   ══════════════════════════════════════════════════════════════════ */
function SwarmScreen({ mobile, onNav }) {
  const [swarmHalted, setSwarmHalted] = _usB(false);
  const [agents, setAgents]           = _usB(_SWARM_AGENTS);

  function toggleAgent(id) {
    setAgents(function(prev) {
      return prev.map(function(a) {
        if (a.id !== id) return a;
        var next = a.status === "live" ? "paused" : a.status === "paused" ? "live" : a.status;
        return Object.assign({}, a, { status: next });
      });
    });
  }

  var statusDot = { live:"#00ff88", paused:"#ffaa00", stopped:"#ff3366", backtest:"#a855f7" };

  return (
    <div style={{ display:"flex", minHeight:"100vh", background:"#000" }}>
      {!mobile && <PlatformNav active="swarm" onNav={onNav} />}
      <div style={{ flex:1, display:"flex", flexDirection:"column", minWidth:0 }}>
        {mobile && <MobileTopBar title="Swarm" active="swarm" onNav={onNav} />}
        <main style={{ flex:1, overflowY:"auto", padding: mobile ? "16px" : "28px 32px" }}>

          {/* Kill switch banner */}
          {swarmHalted && (
            <div style={{ marginBottom:20 }}>
              <KillSwitchBanner reason="Manual trigger" triggeredAt="14:32 UTC" trader="alex"
                onResume={function() { setSwarmHalted(false); }}
                onDismiss={function() { setSwarmHalted(false); }} />
            </div>
          )}

          <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:20, flexWrap:"wrap", gap:10 }}>
            <div>
              <h1 style={{ fontFamily:"var(--u2-font-display)", fontWeight:700, fontSize: mobile ? 20 : 26, color:"#fff", margin:0, letterSpacing:"-0.02em" }}>Agent Swarm</h1>
              <div style={{ color:_t.textMuted, fontSize:12, fontFamily:"var(--u2-font-mono)", marginTop:3 }}>
                {agents.filter(function(a) { return a.status === "live"; }).length} / {agents.length} agents active
              </div>
            </div>
            <div style={{ display:"flex", gap:8 }}>
              {!swarmHalted && <Button variant="danger" size="sm" leading="Siren" onClick={function() { setSwarmHalted(true); }}>Kill Switch</Button>}
              <Button variant="secondary" size="sm" leading="RefreshCw">Sync</Button>
            </div>
          </div>

          {/* System health strip */}
          <div style={{ display:"grid", gridTemplateColumns: mobile ? "repeat(2,1fr)" : "repeat(4,1fr)", gap:10, marginBottom:20 }}>
            {[
              { label:"Uptime",       value:"6d 2h 14m",    icon:"Clock",        color:_t.green },
              { label:"Avg Latency",  value:"12ms",          icon:"Zap",          color:_t.cyan },
              { label:"Error Rate",   value:"0.02%",         icon:"AlertCircle",  color:_t.green },
              { label:"Decisions/hr", value:"142",           icon:"BrainCircuit", color:_t.purple },
            ].map(function(s) {
              return (
                <div key={s.label} style={{ padding:"12px 14px", borderRadius:12, background:"rgba(255,255,255,0.03)", border:"1px solid rgba(255,255,255,0.06)", display:"flex", alignItems:"center", gap:10 }}>
                  <div style={{ width:32, height:32, borderRadius:8, background:s.color+"14", display:"grid", placeItems:"center", color:s.color, flexShrink:0 }}>
                    <Icon name={s.icon} size={15} />
                  </div>
                  <div>
                    <div style={{ fontSize:10, color:_t.textMuted, fontFamily:"var(--u2-font-mono)", textTransform:"uppercase", letterSpacing:"0.08em" }}>{s.label}</div>
                    <div style={{ fontFamily:"var(--u2-font-mono)", fontVariantNumeric:"tabular-nums", color:"#fff", fontWeight:600, fontSize:14 }}>{s.value}</div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Agent cards */}
          <div style={{ display:"grid", gridTemplateColumns: mobile ? "1fr" : "repeat(2,1fr)", gap:12, marginBottom:24 }}>
            {agents.map(function(ag) {
              var dot = statusDot[ag.status] || "#64748b";
              return (
                <div key={ag.id} style={{ padding:16, borderRadius:14, background:"rgba(255,255,255,0.03)", border:"1px solid rgba(255,255,255,0.07)", position:"relative", overflow:"hidden" }}>
                  {ag.status === "live" && <div style={{ position:"absolute", top:0, left:0, right:0, height:1, background:"linear-gradient(90deg, transparent, "+dot+", transparent)" }} />}
                  <div style={{ display:"flex", alignItems:"flex-start", justifyContent:"space-between", marginBottom:12 }}>
                    <div>
                      <div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:4 }}>
                        <span style={{ position:"relative", display:"inline-flex", width:8, height:8 }}>
                          {ag.status === "live" && <span style={{ position:"absolute", inset:0, borderRadius:999, background:dot, animation:"ping 2s ease-out infinite", opacity:0.5 }} />}
                          <span style={{ position:"relative", width:8, height:8, borderRadius:999, background:dot, boxShadow:"0 0 6px "+dot }} />
                        </span>
                        <span style={{ fontFamily:"var(--u2-font-display)", fontWeight:700, color:"#fff", fontSize:14 }}>{ag.name}</span>
                        <span style={{ fontSize:9, padding:"1px 6px", borderRadius:4, background:dot+"18", color:dot, fontFamily:"var(--u2-font-mono)", fontWeight:700, textTransform:"uppercase", letterSpacing:"0.06em" }}>{ag.status}</span>
                      </div>
                      <div style={{ fontSize:11, color:_t.textMuted, fontFamily:"var(--u2-font-mono)" }}>{ag.strategy}</div>
                    </div>
                    <div style={{ display:"flex", gap:6, alignItems:"center" }}>
                      <Switch checked={ag.status === "live"} onChange={function() { toggleAgent(ag.id); }} size="sm" />
                      <Button variant="ghost" size="xs" leading="ScanSearch">Inspect</Button>
                    </div>
                  </div>

                  {/* Vote history + confidence */}
                  <div style={{ display:"flex", alignItems:"center", gap:14, marginBottom:12, padding:"10px 12px", borderRadius:8, background:"rgba(255,255,255,0.02)" }}>
                    <div style={{ flex:1 }}>
                      <div style={{ fontSize:10, color:_t.textMuted, fontFamily:"var(--u2-font-mono)", textTransform:"uppercase", letterSpacing:"0.08em", marginBottom:5 }}>Vote History (7)</div>
                      <div style={{ display:"flex", gap:3 }}>
                        {ag.votes.map(function(v, vi) {
                          return <span key={vi} style={{ width:12, height:16, borderRadius:3, background: v === 1 ? "rgba(0,255,136,0.35)" : "rgba(255,51,102,0.25)", border: "1px solid " + (v === 1 ? "rgba(0,255,136,0.4)" : "rgba(255,51,102,0.3)") }} />;
                        })}
                      </div>
                    </div>
                    <div style={{ textAlign:"center" }}>
                      <div style={{ fontSize:10, color:_t.textMuted, fontFamily:"var(--u2-font-mono)", textTransform:"uppercase", letterSpacing:"0.08em", marginBottom:4 }}>Confidence</div>
                      <span style={{ fontFamily:"var(--u2-font-mono)", fontVariantNumeric:"tabular-nums", fontWeight:700, color: ag.conf >= 75 ? _t.green : ag.conf >= 50 ? _t.cyan : _t.yellow, fontSize:18 }}>{ag.conf}%</span>
                    </div>
                  </div>

                  {/* Stats row */}
                  <div style={{ display:"grid", gridTemplateColumns:"repeat(3,1fr)", gap:8 }}>
                    {[
                      { l:"Uptime",    v:ag.uptime },
                      { l:"24h PnL",   v:(ag.pnl >= 0 ? "+" : "") + "$" + Math.abs(ag.pnl), col: ag.pnl >= 0 ? _t.green : _t.red },
                      { l:"Trades",    v:String(ag.trades) },
                    ].map(function(stat) {
                      return (
                        <div key={stat.l}>
                          <div style={{ fontSize:9, color:_t.textMuted, fontFamily:"var(--u2-font-mono)", textTransform:"uppercase", letterSpacing:"0.08em" }}>{stat.l}</div>
                          <div style={{ fontFamily:"var(--u2-font-mono)", fontVariantNumeric:"tabular-nums", color: stat.col || "#fff", fontSize:13, fontWeight:600, marginTop:2 }}>{stat.v}</div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Orchestrator consensus */}
          <div style={{ marginBottom:24 }}>
            <ConsensusViewer agents={_SWARM_CONSENSUS_AGENTS} decision="LONG" confidence={76} />
          </div>

          {/* Live signal queue */}
          <Card title="Live Signal Queue" subtitle="Last 8 consensus decisions" actions={
            <span style={{ display:"inline-flex", alignItems:"center", gap:5, fontSize:11, fontFamily:"var(--u2-font-mono)", color:_t.green }}>
              <span style={{ width:6, height:6, borderRadius:999, background:_t.green, boxShadow:"0 0 5px "+_t.green }} />LIVE
            </span>
          }>
            <div style={{ display:"flex", flexDirection:"column", gap:6 }}>
              {_SIGNAL_QUEUE.map(function(sig, i) {
                var isLong = sig.dir === "LONG";
                return (
                  <div key={i} style={{ display:"flex", alignItems:"center", justifyContent:"space-between", padding:"10px 14px", borderRadius:8, background:"rgba(255,255,255,0.02)", border:"1px solid rgba(255,255,255,0.05)" }}>
                    <div style={{ display:"flex", alignItems:"center", gap:10 }}>
                      <span style={{ fontFamily:"var(--u2-font-display)", fontWeight:700, color:"#fff", fontSize:13, minWidth:80 }}>{sig.sym}</span>
                      <span style={{ display:"inline-flex", alignItems:"center", gap:3, padding:"2px 7px", borderRadius:4, background: isLong ? "rgba(0,255,136,0.1)" : "rgba(255,51,102,0.1)", color: isLong ? _t.green : _t.red, fontSize:10, fontWeight:700, fontFamily:"var(--u2-font-mono)" }}>
                        <Icon name={isLong ? "ArrowUp" : "ArrowDown"} size={9} strokeWidth={3} />{sig.dir}
                      </span>
                      <span style={{ fontSize:11, color:_t.textMuted, fontFamily:"var(--u2-font-mono)" }}>Agents: {sig.agents}</span>
                    </div>
                    <div style={{ display:"flex", alignItems:"center", gap:12 }}>
                      <span style={{ fontFamily:"var(--u2-font-mono)", fontVariantNumeric:"tabular-nums", fontSize:11, color:_t.cyan }}>{sig.conf}%</span>
                      <span style={{ fontSize:10, color:_t.textMuted, fontFamily:"var(--u2-font-mono)" }}>{sig.ts} ago</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>

        </main>
      </div>
    </div>
  );
}

Object.assign(window, { PortfolioScreen, MarketsScreen, SettingsScreen, SwarmScreen });
