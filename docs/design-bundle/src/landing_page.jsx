/* ══════════════════════════════════════════════════════════════════
   FLAGSHIP A — Landing Page
   The signature u2Algo aesthetic: black→navy hero, cyan accents,
   live ticker strip, animated confidence gauge, 8-agent consensus.
   ══════════════════════════════════════════════════════════════════ */
const { Button: _LB, Badge: _LBd, Pill: _LPi, Card: _LCd, StatCard: _LSt,
  PriceCell: _LPC, TickerStrip: _LTS, CandleChart: _LCC, SignalCard: _LSC,
  ConsensusViewer: _LCV, RiskGauge: _LRG, ConfidenceGauge: _LCG,
  BotStatusCard: _LBS, ExchangeLogoPicker: _LEX, Icon: _LI } = window;

/* ── Signature gradient text ─────────────────────────────────── */
function _GradText({ children, style = {} }) {
  return (
    <span style={{
      background: "var(--u2-gradient-text)",
      WebkitBackgroundClip: "text", backgroundClip: "text",
      WebkitTextFillColor: "transparent", color: "transparent",
      ...style,
    }}>{children}</span>
  );
}

/* ── Hero nav ────────────────────────────────────────────────── */
function _LandingNav() {
  return (
    <nav style={{
      position: "sticky", top: 0, zIndex: 40,
      display: "flex", alignItems: "center", gap: 28, padding: "18px 48px",
      background: "rgba(10,10,26,0.55)", backdropFilter: "blur(24px)", WebkitBackdropFilter: "blur(24px)",
      borderBottom: "1px solid rgba(255,255,255,0.05)",
    }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <div style={{
          width: 32, height: 32, borderRadius: 9,
          background: "linear-gradient(135deg,#00f0ff,#0080ff 60%,#a855f7)",
          boxShadow: "0 0 16px rgba(0,240,255,0.5)",
          display: "grid", placeItems: "center", color: "#001018", fontFamily: "var(--u2-font-display)", fontWeight: 900, fontSize: 14,
        }}>u2</div>
        <span style={{ fontFamily: "var(--u2-font-display)", fontWeight: 700, color: "#fff", fontSize: 17, letterSpacing: "-0.02em" }}>u2Algo</span>
      </div>
      <div style={{ display: "flex", gap: 24, marginLeft: 20 }}>
        {["Platform", "Strategies", "Signals", "Docs", "Pricing"].map((l) => (
          <a key={l} href="#" style={{ color: "#94a3b8", fontSize: 13, textDecoration: "none", fontWeight: 500 }}>{l}</a>
        ))}
      </div>
      <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 10 }}>
        <_LPi color="#00ff88" dot>Live · 2,481 bots running</_LPi>
        <_LB variant="ghost" size="sm">Sign in</_LB>
        <_LB variant="primary" size="sm" trailing="ArrowRight">Launch app</_LB>
      </div>
    </nav>
  );
}

/* ── Hero — two-column with live consensus demo ──────────────── */
function _LandingHero() {
  const [price, setPrice] = React.useState(67842.30);
  React.useEffect(() => {
    const id = setInterval(() => setPrice((p) => +(p + (Math.random() - 0.5) * 35).toFixed(2)), 2000);
    return () => clearInterval(id);
  }, []);
  const candles = React.useMemo(() => {
    const out = []; let p = 67400;
    for (let i = 0; i < 36; i++) {
      const o = p; const c = p + (Math.random() - 0.42) * 140;
      out.push({ o, c, h: Math.max(o, c) + Math.random() * 80, l: Math.min(o, c) - Math.random() * 80, v: Math.random() * 80 + 30 });
      p = c;
    }
    return out;
  }, []);
  const agents = [
    { name: "Momentum", vote: "LONG", weight: 82 }, { name: "Elliott", vote: "LONG", weight: 71 },
    { name: "SMC", vote: "LONG", weight: 68 },       { name: "Volume", vote: "HOLD", weight: 45 },
    { name: "Sentiment", vote: "LONG", weight: 77 }, { name: "Regime", vote: "LONG", weight: 62 },
    { name: "Liquidity", vote: "SHORT", weight: 38 },{ name: "OnChain", vote: "LONG", weight: 64 },
  ];

  return (
    <section style={{ position: "relative", padding: "88px 48px 64px", overflow: "hidden" }}>
      <div style={{
        position: "absolute", inset: "-10% -10% -20% -10%", zIndex: 0, pointerEvents: "none",
        background: "var(--u2-bg-hero)",
      }} />
      <div style={{ position: "relative", zIndex: 1, display: "grid", gridTemplateColumns: "1.1fr 1fr", gap: 56, alignItems: "center", maxWidth: 1400, margin: "0 auto" }}>
        <div>
          <div style={{ display: "inline-flex", alignItems: "center", gap: 8, padding: "6px 12px", marginBottom: 22,
            borderRadius: 999, background: "rgba(0,240,255,0.08)", border: "1px solid rgba(0,240,255,0.25)",
            fontFamily: "var(--u2-font-mono)", fontSize: 11, color: "#00f0ff", letterSpacing: "0.08em", textTransform: "uppercase" }}>
            <_LI name="Sparkles" size={12} /> 8-Agent Consensus · Live
          </div>
          <h1 style={{
            fontFamily: "var(--u2-font-display)", fontWeight: 700, fontSize: 72, lineHeight: 1.02,
            letterSpacing: "-0.04em", color: "#fff", margin: "0 0 22px",
          }}>
            Trade crypto with <br /><_GradText>8 AI minds,</_GradText><br />one consensus.
          </h1>
          <p style={{ color: "#94a3b8", fontSize: 19, lineHeight: 1.55, margin: "0 0 30px", maxWidth: 560 }}>
            Momentum, Elliott, SMC, Volume, Sentiment, Regime, Liquidity, On-chain — eight specialist agents vote on every trade, so nothing executes without consensus.
          </p>
          <div style={{ display: "flex", gap: 12, marginBottom: 36 }}>
            <_LB variant="primary" size="lg" trailing="ArrowRight">Start trading free</_LB>
            <_LB variant="ghost" size="lg" leading="PlayCircle">Watch demo · 2 min</_LB>
          </div>
          <div style={{ display: "flex", gap: 40, paddingTop: 26, borderTop: "1px solid rgba(255,255,255,0.06)" }}>
            <div><div style={{ fontFamily: "var(--u2-font-display)", fontSize: 28, color: "#fff", fontWeight: 700 }}>$1.8B</div><div style={{ color: "#64748b", fontSize: 12, fontFamily: "var(--u2-font-mono)", textTransform: "uppercase", letterSpacing: "0.08em" }}>Volume / 30d</div></div>
            <div><div style={{ fontFamily: "var(--u2-font-display)", fontSize: 28, color: "#fff", fontWeight: 700 }}>2,481</div><div style={{ color: "#64748b", fontSize: 12, fontFamily: "var(--u2-font-mono)", textTransform: "uppercase", letterSpacing: "0.08em" }}>Bots live</div></div>
            <div><div style={{ fontFamily: "var(--u2-font-display)", fontSize: 28, color: "#00ff88", fontWeight: 700 }}>+42.3%</div><div style={{ color: "#64748b", fontSize: 12, fontFamily: "var(--u2-font-mono)", textTransform: "uppercase", letterSpacing: "0.08em" }}>Median YTD</div></div>
          </div>
        </div>

        {/* Right: live consensus demo */}
        <div style={{
          position: "relative",
          background: "rgba(15,23,42,0.4)", border: "1px solid rgba(255,255,255,0.08)",
          borderRadius: 24, padding: 24, backdropFilter: "blur(16px)", WebkitBackdropFilter: "blur(16px)",
          boxShadow: "0 30px 60px -20px rgba(0,0,0,0.6), inset 0 1px 0 rgba(255,255,255,0.04)",
        }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <div style={{ width: 28, height: 28, borderRadius: 7, background: "linear-gradient(135deg,#f7931a,#ff6b00)", display: "grid", placeItems: "center", color: "#fff", fontWeight: 900, fontSize: 13 }}>₿</div>
              <span style={{ fontFamily: "var(--u2-font-display)", color: "#fff", fontWeight: 600, fontSize: 15 }}>BTC/USDT</span>
              <_LPi color="#00ff88"  dot>LIVE</_LPi>
            </div>
            <_LPC price={price} size="lg" suffix="USDT" />
          </div>
          <_LCC candles={candles} width={520} height={180} pair="BTC/USDT" interval="1H" showVolume={false} />
          <div style={{ marginTop: 16, display: "grid", gridTemplateColumns: "1.2fr 1fr", gap: 14 }}>
            <_LCV agents={agents} decision="LONG" confidence={72} />
          </div>
        </div>
      </div>
    </section>
  );
}

/* ── Ticker marquee strip ───────────────────────────────────── */
function _LandingTicker() {
  const tickers = [
    { symbol: "BTC", price: "67,842.30", change: 2.34 },
    { symbol: "ETH", price: "3,521.18", change: -0.87 },
    { symbol: "SOL", price: "178.45", change: 5.12 },
    { symbol: "BNB", price: "612.90", change: 1.05 },
    { symbol: "XRP", price: "0.6234", change: -1.42 },
    { symbol: "ADA", price: "0.4821", change: 3.78 },
    { symbol: "AVAX", price: "38.92", change: -0.33 },
    { symbol: "LINK", price: "18.23", change: 4.56 },
    { symbol: "DOT", price: "7.84", change: 0.92 },
    { symbol: "MATIC",price: "0.512", change: -2.14 },
  ];
  return (
    <div style={{ padding: "0 48px", margin: "-10px 0 64px", position: "relative", zIndex: 2 }}>
      <_LTS tickers={tickers} />
    </div>
  );
}

/* ── How it works — 8-agent architecture ────────────────────── */
function _LandingHowItWorks() {
  const agents = [
    { name: "Momentum",  icon: "TrendingUp", desc: "Trend strength across 4 timeframes" },
    { name: "Elliott",   icon: "Activity",   desc: "Wave count + Fibonacci retracements" },
    { name: "SMC",       icon: "GitBranch",  desc: "Smart money concepts, order blocks" },
    { name: "Volume",    icon: "BarChart3",  desc: "Liquidity & volume profile analysis" },
    { name: "Sentiment", icon: "MessageCircle", desc: "Social + news signal ingestion" },
    { name: "Regime",    icon: "Compass",    desc: "Market regime classifier (4 states)" },
    { name: "Liquidity", icon: "Droplets",   desc: "Orderbook depth + slippage modelling" },
    { name: "On-chain",  icon: "Link2",      desc: "Flow, whales, exchange reserves" },
  ];
  return (
    <section style={{ padding: "88px 48px", maxWidth: 1400, margin: "0 auto" }}>
      <div style={{ textAlign: "center", marginBottom: 56 }}>
        <div style={{ fontFamily: "var(--u2-font-mono)", fontSize: 11, color: "#00f0ff", textTransform: "uppercase", letterSpacing: "0.16em", marginBottom: 14 }}>The Architecture</div>
        <h2 style={{ fontFamily: "var(--u2-font-display)", fontWeight: 700, fontSize: 48, color: "#fff", letterSpacing: "-0.03em", margin: "0 0 14px" }}>
          Eight specialists. <_GradText>One decision.</_GradText>
        </h2>
        <p style={{ color: "#94a3b8", fontSize: 17, maxWidth: 620, margin: "0 auto" }}>
          Each agent votes LONG / SHORT / HOLD with a confidence weight. Trades execute only when weighted consensus clears your threshold.
        </p>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 16 }}>
        {agents.map((a, i) => (
          <div key={a.name} style={{
            padding: 22, borderRadius: 16,
            background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)",
            transition: "all 300ms cubic-bezier(0.22,1,0.36,1)",
          }}
          onMouseEnter={(e) => { e.currentTarget.style.background = "rgba(0,240,255,0.05)"; e.currentTarget.style.borderColor = "rgba(0,240,255,0.25)"; e.currentTarget.style.transform = "translateY(-2px)"; }}
          onMouseLeave={(e) => { e.currentTarget.style.background = "rgba(255,255,255,0.03)"; e.currentTarget.style.borderColor = "rgba(255,255,255,0.08)"; e.currentTarget.style.transform = ""; }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }}>
              <div style={{ width: 36, height: 36, borderRadius: 9, background: "rgba(0,240,255,0.08)", border: "1px solid rgba(0,240,255,0.2)", display: "grid", placeItems: "center", color: "#00f0ff" }}>
                <_LI name={a.icon} size={18} />
              </div>
              <div style={{ fontFamily: "var(--u2-font-mono)", fontSize: 10, color: "#64748b", letterSpacing: "0.12em" }}>AGENT · {String(i + 1).padStart(2, "0")}</div>
            </div>
            <div style={{ fontFamily: "var(--u2-font-display)", fontWeight: 600, color: "#fff", fontSize: 18, marginBottom: 6 }}>{a.name}</div>
            <div style={{ color: "#94a3b8", fontSize: 13, lineHeight: 1.5 }}>{a.desc}</div>
          </div>
        ))}
      </div>
    </section>
  );
}

/* ── Features — signals, backtest, risk ─────────────────────── */
function _LandingFeatures() {
  const feats = [
    {
      tag: "SIGNALS", title: "Signals you can trust",
      desc: "Every signal carries agent-level reasoning. See which of the eight voted, how confident, and why.",
      cta: "Browse signals",
    },
    {
      tag: "BACKTEST", title: "Backtest against 5 years",
      desc: "Replay any strategy across every market regime since 2020. Walk-forward validation built in.",
      cta: "Open backtester",
    },
    {
      tag: "RISK", title: "Kill switches by default",
      desc: "Daily loss caps, drawdown limits, exposure ceilings — enforced server-side, not app-side.",
      cta: "Risk docs",
    },
  ];
  return (
    <section style={{ padding: "56px 48px 96px", maxWidth: 1400, margin: "0 auto", display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 20 }}>
      {feats.map((f) => (
        <div key={f.tag} style={{
          padding: 28, borderRadius: 20, position: "relative", overflow: "hidden",
          background: "linear-gradient(180deg, rgba(15,23,42,0.6), rgba(10,10,26,0.4))",
          border: "1px solid rgba(255,255,255,0.08)",
        }}>
          <div style={{ fontFamily: "var(--u2-font-mono)", fontSize: 10, color: "#00f0ff", letterSpacing: "0.16em", marginBottom: 16 }}>{f.tag}</div>
          <div style={{ fontFamily: "var(--u2-font-display)", fontWeight: 700, color: "#fff", fontSize: 26, letterSpacing: "-0.02em", lineHeight: 1.1, marginBottom: 12 }}>{f.title}</div>
          <div style={{ color: "#94a3b8", fontSize: 14, lineHeight: 1.6, marginBottom: 24 }}>{f.desc}</div>
          <div style={{ display: "inline-flex", alignItems: "center", gap: 6, color: "#00f0ff", fontSize: 13, fontWeight: 600, cursor: "pointer" }}>
            {f.cta} <_LI name="ArrowRight" size={14} />
          </div>
        </div>
      ))}
    </section>
  );
}

/* ── Exchanges strip ────────────────────────────────────────── */
function _LandingExchanges() {
  const xs = ["Binance", "Bybit", "OKX", "Coinbase", "Kraken", "Bitget", "MEXC", "HTX"];
  return (
    <section style={{ padding: "48px 48px", borderTop: "1px solid rgba(255,255,255,0.05)", borderBottom: "1px solid rgba(255,255,255,0.05)", background: "rgba(10,10,26,0.3)" }}>
      <div style={{ maxWidth: 1400, margin: "0 auto", display: "flex", alignItems: "center", gap: 32 }}>
        <div style={{ color: "#64748b", fontFamily: "var(--u2-font-mono)", fontSize: 11, textTransform: "uppercase", letterSpacing: "0.12em", flexShrink: 0 }}>Connects to · 8 exchanges</div>
        <div style={{ display: "flex", gap: 36, alignItems: "center", flex: 1, justifyContent: "flex-end" }}>
          {xs.map((x) => (
            <span key={x} style={{ fontFamily: "var(--u2-font-display)", fontWeight: 600, color: "#475569", fontSize: 18, letterSpacing: "-0.01em" }}>{x}</span>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ── Big CTA ────────────────────────────────────────────────── */
function _LandingCTA() {
  return (
    <section style={{ padding: "96px 48px", textAlign: "center", position: "relative", overflow: "hidden" }}>
      <div style={{ position: "absolute", inset: 0, background: "radial-gradient(800px 400px at 50% 50%, rgba(0,240,255,0.12), transparent 60%)", pointerEvents: "none" }} />
      <div style={{ position: "relative", maxWidth: 720, margin: "0 auto" }}>
        <h2 style={{ fontFamily: "var(--u2-font-display)", fontWeight: 700, fontSize: 56, color: "#fff", letterSpacing: "-0.03em", lineHeight: 1.05, margin: "0 0 22px" }}>
          Ready to trade with <br /><_GradText>consensus?</_GradText>
        </h2>
        <p style={{ color: "#94a3b8", fontSize: 18, marginBottom: 30 }}>Connect an exchange, pick a strategy, deploy in 90 seconds. No credit card for paper trading.</p>
        <div style={{ display: "flex", gap: 12, justifyContent: "center" }}>
          <_LB variant="primary" size="lg" trailing="ArrowRight">Start free</_LB>
          <_LB variant="ghost" size="lg">Book a demo</_LB>
        </div>
      </div>
    </section>
  );
}

/* ── Footer ─────────────────────────────────────────────────── */
function _LandingFooter() {
  const cols = [
    { h: "Platform", links: ["Dashboard","Bots","Signals","Backtester","Paper trading"] },
    { h: "Strategies", links: ["Elliott + SMC","Grid","DCA","Arbitrage","Custom"] },
    { h: "Resources", links: ["Documentation","API","Status","Changelog","Blog"] },
    { h: "Company",  links: ["About","Careers","Security","Privacy","Terms"] },
  ];
  return (
    <footer style={{ padding: "64px 48px 32px", borderTop: "1px solid rgba(255,255,255,0.06)", background: "#000" }}>
      <div style={{ maxWidth: 1400, margin: "0 auto", display: "grid", gridTemplateColumns: "1.5fr repeat(4, 1fr)", gap: 40 }}>
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }}>
            <div style={{ width: 28, height: 28, borderRadius: 8, background: "linear-gradient(135deg,#00f0ff,#0080ff 60%,#a855f7)", display: "grid", placeItems: "center", color: "#001018", fontWeight: 900, fontSize: 13 }}>u2</div>
            <span style={{ fontFamily: "var(--u2-font-display)", fontWeight: 700, color: "#fff", fontSize: 16 }}>u2Algo</span>
          </div>
          <p style={{ color: "#64748b", fontSize: 13, lineHeight: 1.6, maxWidth: 280 }}>Consensus-based crypto trading. Eight agents, one decision, no overrides.</p>
        </div>
        {cols.map((c) => (
          <div key={c.h}>
            <div style={{ fontFamily: "var(--u2-font-mono)", fontSize: 10, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.14em", marginBottom: 14 }}>{c.h}</div>
            {c.links.map((l) => <div key={l} style={{ color: "#94a3b8", fontSize: 13, marginBottom: 8, cursor: "pointer" }}>{l}</div>)}
          </div>
        ))}
      </div>
      <div style={{ maxWidth: 1400, margin: "48px auto 0", paddingTop: 22, borderTop: "1px solid rgba(255,255,255,0.04)", display: "flex", justifyContent: "space-between", color: "#475569", fontSize: 12, fontFamily: "var(--u2-font-mono)" }}>
        <span>© 2025 u2Algo. Built for consensus.</span>
        <span>Not investment advice. Trade responsibly.</span>
      </div>
    </footer>
  );
}

function LandingPage() {
  return (
    <div style={{ minHeight: "100vh", background: "#000", color: "#f8fafc" }}>
      <_LandingNav />
      <_LandingHero />
      <_LandingTicker />
      <_LandingHowItWorks />
      <_LandingFeatures />
      <_LandingExchanges />
      <_LandingCTA />
      <_LandingFooter />
    </div>
  );
}
window.LandingPage = LandingPage;
