/* Primitives showcase — all 30+ components live */
const { Button: B1, IconButton: IB1, AppLink: L1, Badge: Bd1, Chip: Ch1, Pill: Pl1,
  TextInput: TI, NumericInput: NI, Select: Sel, Combobox: Cb, Slider: Sl, Switch: Sw,
  Checkbox: Cx, Radio: Rd, DateRange: DR, Toast: Tt, Banner: Bn, Modal: Md, Drawer: Dw,
  Tooltip: Tp, Popover: Pp, ProgressBar: Pb, Skeleton: Sk, Spinner: Sp,
  Card: Cd, StatCard: Sc, Table: Tb, KpiTile: Kt, EmptyState: Es, Avatar: Av, Tag: Tg,
  Tabs: Tbs, Breadcrumb: Bc, Pagination: Pg } = window;

function _Sub({ title, kicker, children }) {
  return (
    <section style={{ marginBottom: 40 }}>
      <h3 className="pg-subhead">{title}{kicker && <span className="pg-subhead-kicker">{kicker}</span>}</h3>
      <div style={{ padding: 24, borderRadius: 16, background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.05)" }}>
        {children}
      </div>
    </section>
  );
}

function PrimitivesPage() {
  const [num, setNum] = React.useState(100);
  const [sel, setSel] = React.useState("momentum");
  const [cb, setCb] = React.useState("btc");
  const [sl, setSl] = React.useState(35);
  const [sw, setSw] = React.useState(true);
  const [chk, setChk] = React.useState(true);
  const [rd, setRd] = React.useState("a");
  const [tab, setTab] = React.useState("open");
  const [modal, setModal] = React.useState(false);
  const [drawer, setDrawer] = React.useState(false);
  const [page, setPage] = React.useState(3);
  const [text, setText] = React.useState("");

  return (
    <div className="pg-page">
      <h2 className="pg-section-title">Primitive Components<span className="kicker">34 components</span></h2>
      <p className="pg-section-sub">The building blocks every screen is assembled from. Dark-first, glass surfaces, 150ms hover transitions. All numeric displays use tabular monospace.</p>

      <_Sub title="Buttons" kicker="5 variants × 4 sizes">
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 14 }}>
          <B1 variant="primary" leading="Play" glow>Start Demo</B1>
          <B1 variant="secondary" trailing="ArrowRight">Connect Exchange</B1>
          <B1 variant="ghost" leading="Settings">Configure</B1>
          <B1 variant="danger" leading="Power">Emergency Stop</B1>
          <B1 variant="success" leading="Check">Confirm Trade</B1>
        </div>
        <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
          <B1 variant="primary" size="xs">xs</B1>
          <B1 variant="primary" size="sm">sm</B1>
          <B1 variant="primary" size="md">md · default</B1>
          <B1 variant="primary" size="lg" leading="Rocket">lg · hero CTA</B1>
          <B1 variant="secondary" loading>Loading</B1>
          <B1 variant="primary" disabled>Disabled</B1>
        </div>
      </_Sub>

      <_Sub title="Icon buttons, links, badges, chips, pills" kicker="inline vocabulary">
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>
          <div>
            <div style={{ fontSize: 11, color: "#64748b", fontFamily: "var(--u2-font-mono)", marginBottom: 8, textTransform: "uppercase", letterSpacing: "0.08em" }}>Icon buttons</div>
            <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
              <IB1 name="Bell" label="Notifications" /><IB1 name="Search" label="Search" active /><IB1 name="Settings" label="Settings" /><IB1 name="MoreHorizontal" label="More" /><IB1 name="Play" variant="primary" label="Play" /><IB1 name="Power" size="lg" label="Power" />
            </div>
            <div style={{ marginTop: 16, fontSize: 11, color: "#64748b", fontFamily: "var(--u2-font-mono)", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 8 }}>Links</div>
            <div style={{ display: "flex", gap: 18 }}>
              <L1>Default link</L1>
              <L1 variant="accent">Accent link</L1>
              <L1 variant="subtle" external>External docs</L1>
            </div>
          </div>
          <div>
            <div style={{ fontSize: 11, color: "#64748b", fontFamily: "var(--u2-font-mono)", marginBottom: 8, textTransform: "uppercase", letterSpacing: "0.08em" }}>Badges · 6 statuses</div>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              <Bd1 status="neutral">Neutral</Bd1>
              <Bd1 status="info" icon="Zap">Fast</Bd1>
              <Bd1 status="success" icon="TrendingUp">+12.4%</Bd1>
              <Bd1 status="danger" icon="TrendingDown">-3.2%</Bd1>
              <Bd1 status="warning" icon="AlertTriangle">Warn</Bd1>
              <Bd1 status="accent" icon="BrainCircuit">AI</Bd1>
            </div>
            <div style={{ marginTop: 16, fontSize: 11, color: "#64748b", fontFamily: "var(--u2-font-mono)", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 8 }}>Chips & Pills</div>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
              <Ch1 selected leading="Check">Spot</Ch1>
              <Ch1 leading="Target">Futures</Ch1>
              <Ch1 leading="Circle" onRemove={() => {}}>BTC only</Ch1>
              <Pl1 color="#00ff88">LIVE</Pl1>
              <Pl1 color="#a855f7">BETA</Pl1>
              <Pl1 color="#ffaa00">BETA-TEST</Pl1>
            </div>
          </div>
        </div>
      </_Sub>

      <_Sub title="Inputs" kicker="9 input primitives">
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 14 }}>
          <TI label="Search symbols" placeholder="e.g. BTC/USDT" leading="Search" value={text} onChange={(e) => setText(e.target.value)} />
          <TI label="API Key" placeholder="u2k_••••" leading="KeySquare" trailing="Eye" />
          <TI label="Max position size" placeholder="0.1" leading="DollarSign" error="Must be ≤ 10 BTC" />
          <NI label="Quantity" value={num} onChange={setNum} step={0.01} suffix="BTC" />
          <Sel label="Strategy" value={sel} onChange={setSel} options={[
            { value: "momentum", label: "Momentum", icon: "TrendingUp" },
            { value: "grid", label: "Grid", icon: "Grid3x3" },
            { value: "dca", label: "DCA", icon: "Clock" },
            { value: "ew-smc", label: "EW + SMC", icon: "BrainCircuit" },
          ]} />
          <Cb label="Pair" value={cb} onChange={setCb} options={[
            {value:"btc",label:"BTC/USDT",icon:"CircleDollarSign"},{value:"eth",label:"ETH/USDT",icon:"CircleDollarSign"},
            {value:"sol",label:"SOL/USDT",icon:"CircleDollarSign"},{value:"link",label:"LINK/USDT",icon:"CircleDollarSign"},
          ]} />
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20, marginTop: 20 }}>
          <Sl label="Risk per trade" value={sl} onChange={setSl} min={0} max={100} step={1} suffix="%" marks={["0%","25%","50%","75%","100%"]} />
          <div>
            <div style={{ fontSize: 12, color: "#94a3b8", marginBottom: 8 }}>Date range</div>
            <DR />
          </div>
        </div>
        <div style={{ display: "flex", gap: 20, marginTop: 20, flexWrap: "wrap" }}>
          <Sw checked={sw} onChange={setSw} label="Enable trailing stop" />
          <Cx checked={chk} onChange={setChk} label="Re-invest profits" />
          <Cx checked={false} label="Email notifications" />
          <Rd checked={rd === "a"} onChange={() => setRd("a")} label="Isolated margin" />
          <Rd checked={rd === "b"} onChange={() => setRd("b")} label="Cross margin" />
        </div>
      </_Sub>

      <_Sub title="Feedback" kicker="toast · banner · modal · drawer · tooltip · popover · progress · skeleton · spinner">
        <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 12, marginBottom: 16 }}>
          <Tt status="success" title="Order filled" description="0.25 BTC @ 67,842.30" />
          <Tt status="warning" title="Leverage updated" description="Isolated 10× → 15×" />
        </div>
        <Bn status="info" icon="Info" title="New strategy available" description="EW+SMC v2.1 is live. Test it on /marketplace before migrating production bots."
          action={<B1 variant="secondary" size="sm">Preview</B1>} dismissible />
        <div style={{ height: 12 }} />
        <Bn status="warning" icon="AlertTriangle" title="Funding rate shift" description="BTC perp rate jumped to 0.018%. Adjust Grid Bot parameters." dismissible />
        <div style={{ display: "flex", gap: 10, marginTop: 16, alignItems: "center", flexWrap: "wrap" }}>
          <B1 variant="secondary" size="sm" onClick={() => setModal(true)}>Open modal</B1>
          <B1 variant="secondary" size="sm" onClick={() => setDrawer(true)}>Open drawer</B1>
          <Tp content="Hover tooltip content"><B1 variant="ghost" size="sm">Hover me</B1></Tp>
          <Pp trigger={<B1 variant="secondary" size="sm" trailing="ChevronDown">Popover</B1>}>
            <div style={{ fontSize: 13, color: "#fff", padding: 4 }}>Popover body with content. Click outside to close.</div>
          </Pp>
          <Sp /><div style={{ color: "#64748b", fontSize: 12, fontFamily: "var(--u2-font-mono)" }}>Spinner</div>
        </div>
        <Md open={modal} onClose={() => setModal(false)} title="Confirm close position"
          footer={<><B1 variant="ghost" onClick={() => setModal(false)}>Cancel</B1><B1 variant="danger" onClick={() => setModal(false)}>Close Position</B1></>}>
          <div style={{ color: "#94a3b8", fontSize: 13 }}>Closing this position will realize a <span style={{ color: "#00ff88", fontFamily: "var(--u2-font-mono)" }}>+$234.18</span> profit at market price. This action cannot be undone.</div>
        </Md>
        <Dw open={drawer} onClose={() => setDrawer(false)} title="Bot configuration">
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <TI label="Bot name" placeholder="My EW-SMC Bot" />
            <Sel label="Strategy" value={sel} onChange={setSel} options={[{value:"momentum",label:"Momentum"},{value:"grid",label:"Grid"}]} />
            <Sl label="Risk per trade" value={sl} onChange={setSl} suffix="%" />
          </div>
        </Dw>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14, marginTop: 20 }}>
          <Pb value={68} label="Backtest progress" showValue />
          <Pb value={42} color="#00ff88" label="Win rate" showValue />
          <Pb value={85} color="#ffaa00" label="Capacity used" showValue striped />
          <Pb value={20} color="#ff3366" label="Drawdown" showValue />
        </div>
        <div style={{ marginTop: 20 }}>
          <div style={{ fontSize: 11, color: "#64748b", fontFamily: "var(--u2-font-mono)", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 8 }}>Skeletons</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <Sk h={28} w="40%" />
            <Sk h={14} w="70%" />
            <Sk h={14} w="55%" />
          </div>
        </div>
      </_Sub>

      <_Sub title="Data" kicker="card · stat · kpi · table · empty · avatar · tag">
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 12, marginBottom: 16 }}>
          <Sc label="Equity" value="124,583" prefix="$" delta={3.2} spark={[100,102,101,104,107,105,110,112,115,113,118,124]} />
          <Sc label="24h PnL" value="+2,341" prefix="$" delta={8.7} spark={[50,48,52,55,58,54,60,65,62,68,72,70]} />
          <Sc label="Active bots" value="6" delta={-14.2} spark={[10,9,8,7,8,7,6,7,6,6,6,6]} />
          <Sc label="Win rate" value="73.2" suffix="%" delta={1.1} spark={[70,71,72,71,73,72,73,74,73,73,73,73]} />
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 16 }}>
          <Kt label="Total Portfolio" value="124,583.22" prefix="$" delta={3.2} spark={[100,102,101,104,107,105,110,112,115,113,118,124,128,126]} />
          <Kt label="30-Day Sharpe" value="2.34" delta={5.8} sparkColor="#a855f7" spark={[1.8,1.9,2.0,2.1,2.0,2.2,2.3,2.2,2.3,2.4,2.3,2.34]} />
        </div>
        <Tb stickyHeader striped columns={[
          { key: "sym", label: "Pair" },
          { key: "side", label: "Side", render: (r) => <Bd1 status={r.side==="LONG"?"success":"danger"} size="xs">{r.side}</Bd1> },
          { key: "size", label: "Size", mono: true, align: "right" },
          { key: "entry", label: "Entry", mono: true, align: "right" },
          { key: "mark", label: "Mark", mono: true, align: "right", render: (r) => <window.PriceCell price={r.mark} decimals={2} /> },
          { key: "pnl", label: "PnL", mono: true, align: "right", render: (r) => <span style={{ color: r.pnl >= 0 ? "#00ff88" : "#ff3366" }}>{r.pnl>=0?"+":""}${r.pnl.toFixed(2)}</span> },
          { key: "spark", label: "24h", render: (r) => <window.PnlSparkline data={r.spark} width={70} height={22} /> },
        ]} rows={[
          { sym: "BTC/USDT", side: "LONG", size: "0.32", entry: "67,120.50", mark: 67842.30, pnl: 231.14, spark: [100,102,98,104,107,110,112] },
          { sym: "ETH/USDT", side: "LONG", size: "4.10", entry: "3,480.00", mark: 3521.18, pnl: 168.82, spark: [80,82,85,83,87,90,92] },
          { sym: "SOL/USDT", side: "SHORT", size: "28.0", entry: "182.50", mark: 178.45, pnl: 113.40, spark: [120,118,115,112,110,108,105] },
          { sym: "ARB/USDT", side: "LONG", size: "850", entry: "1.124", mark: 1.091, pnl: -28.05, spark: [100,98,96,94,95,93,92] },
        ]} />
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginTop: 16 }}>
          <Es icon="CandlestickChart" title="No active strategies" description="Connect an exchange and deploy your first bot to start trading autonomously."
            action={<B1 variant="primary" size="sm" leading="Plus">New bot</B1>} />
          <div style={{ padding: 20, borderRadius: 14, background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.06)" }}>
            <div style={{ fontSize: 11, color: "#64748b", fontFamily: "var(--u2-font-mono)", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 10 }}>Avatars & Tags</div>
            <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 14 }}>
              <Av name="AV" /><Av name="JR" color="#ff3366" online /><Av name="KL" color="#00ff88" size={28} online={false} /><Av name="MO" color="#a855f7" size={40} />
            </div>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              <Tg color="#00f0ff">FUTURES</Tg><Tg color="#00ff88">LIVE</Tg><Tg color="#a855f7">AI</Tg><Tg color="#ffaa00">TESTNET</Tg><Tg color="#ff3366">EXPERIMENTAL</Tg>
            </div>
          </div>
        </div>
      </_Sub>

      <_Sub title="Navigation" kicker="tabs · breadcrumb · pagination">
        <Tbs value={tab} onChange={setTab} tabs={[
          { value: "open", label: "Open Positions", icon: "Activity", count: 4 },
          { value: "history", label: "History", icon: "History", count: 128 },
          { value: "signals", label: "Signals", icon: "Radar", count: 6 },
          { value: "alerts", label: "Alerts" },
        ]} />
        <div style={{ marginTop: 14 }}>
          <div style={{ fontSize: 11, color: "#64748b", fontFamily: "var(--u2-font-mono)", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 8 }}>Segmented</div>
          <Tbs value={tab} onChange={setTab} variant="segmented" tabs={[
            { value: "open", label: "1H" }, { value: "history", label: "4H" }, { value: "signals", label: "1D" }, { value: "alerts", label: "1W" },
          ]} />
        </div>
        <div style={{ marginTop: 18, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <Bc items={["Dashboard", "Bots", "EW-SMC v2", "Configuration"]} />
          <Pg total={120} page={page} onChange={setPage} pageSize={10} />
        </div>
      </_Sub>
    </div>
  );
}
window.PrimitivesPage = PrimitivesPage;
