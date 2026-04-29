/* ══════════════════════════════════════════════════════════════════
   Phase 2 · Marketing pages: /features, /how-it-works, /pricing, /demo
   ══════════════════════════════════════════════════════════════════ */
const { Button: _MB, Pill: _MPi, Badge: _MBd, Card: _MCd, Icon: _MI, Switch: _MSw,
  StatCard: _MSt, Avatar: _MAv, Tabs: _MTbs, ProgressBar: _MPb, Chip: _MCh,
  ValueCard: _MVC, SocialProofStats: _MSPS, FaqAccordion: _MFAQ, ComparisonTable: _MCT,
  SegmentedToggle: _MSeg, ScrollyReveal: _MSR } = window;
const { MarketingNav, MarketingFooter, HeroBg, SectionHead, GradText, BrandMark } = window;
const { CandleChart: _MCC, ConsensusViewer: _MCV, RiskGauge: _MRG, PnlSparkline: _MPS,
  TickerStrip: _MTS, SignalCard: _MSC, PositionRow: _MPR, PriceCell: _MPC } = window;

const _useNav = () => React.useContext(window.P2NavContext);

/* ──────────────────────────────────────────────────────────────────
   01 · /features — 6 feature rows + outcome grid
   ──────────────────────────────────────────────────────────────── */
function FeaturesPage({ mobile = false }) {
  const nav = _useNav();
  const pad = mobile ? "48px 20px" : "88px 48px";

  const pillars = [
    { icon: "BrainCircuit", title: "8 specialist agents",
      blurb: "Momentum, Elliott, SMC, Volume, Sentiment, Regime, Liquidity, On-chain. Each votes independently; a weighted consensus decides.",
      tag: "Decision engine" },
    { icon: "Workflow", title: "Consensus-only execution",
      blurb: "Trades fire only when weighted confidence clears your threshold. No single agent can override — disagreement means sit out.",
      tag: "Risk-first" },
    { icon: "Shield", title: "Portfolio-level kill switch",
      blurb: "One click halts every bot, flattens positions, and locks new entries. Drawdown limits trigger it automatically.",
      tag: "Safety" },
    { icon: "Activity", title: "Paper trade forever free",
      blurb: "Full agent stack against live order books. No credit card. Run strategies for weeks before risking a dollar.",
      tag: "Evaluation" },
    { icon: "GitBranch", title: "Strategy forking",
      blurb: "Clone any bot, diff the agent weights and thresholds, A/B test for a week. Merge the winner — roll back on a button.",
      tag: "Iteration" },
    { icon: "Lock", title: "Exchange-native security",
      blurb: "Read-trade API keys only; no withdrawal scope, ever. Keys encrypted at rest with per-tenant HSM envelopes.",
      tag: "Custody" },
  ];

  const outcomes = [
    { k: "Median 90d Sharpe",  v: "2.8", sub: "top-quartile 3.9" },
    { k: "Avg max drawdown",   v: "-6.4%", sub: "vs 22% manual median" },
    { k: "Paper→live graduation", v: "41%", sub: "users who go live in <30d" },
    { k: "Consensus accuracy", v: "71%", sub: "winning trades, last 10k signals" },
  ];

  return (
    <div style={{ background: "#000", color: "#f8fafc", minHeight: "100vh", position: "relative" }}>
      <MarketingNav active="features" mobile={mobile} onNav={nav} />

      {/* HERO */}
      <section style={{ padding: pad, position: "relative", overflow: "hidden" }}>
        <HeroBg />
        <div style={{ maxWidth: 1100, margin: "0 auto", position: "relative", textAlign: "center" }}>
          <_MPi color="#00f0ff" dot>Platform · v1.0</_MPi>
          <h1 style={{
            fontFamily: "var(--u2-font-display)", fontWeight: 700,
            fontSize: mobile ? 40 : 76, letterSpacing: "-0.035em", lineHeight: 1.02,
            color: "#fff", margin: mobile ? "20px 0 16px" : "24px 0 22px", textWrap: "balance",
          }}>
            Not another indicator.<br /><GradText>Eight analysts in a room.</GradText>
          </h1>
          <p style={{ color: "#94a3b8", fontSize: mobile ? 16 : 19, maxWidth: 680, margin: "0 auto", lineHeight: 1.55 }}>
            u2Algo runs eight independent strategy agents in parallel. Trades only execute when they agree above your threshold — so consensus, not confidence, is the unit of risk.
          </p>
          <div style={{ display: "flex", gap: 12, justifyContent: "center", marginTop: 28, flexWrap: "wrap" }}>
            <_MB variant="primary" size={mobile ? "md" : "lg"} trailing="ArrowRight" onClick={() => nav("signup")}>Start free paper trading</_MB>
            <_MB variant="ghost" size={mobile ? "md" : "lg"} leading="PlayCircle" onClick={() => nav("demo")}>See live demo</_MB>
          </div>
        </div>
      </section>

      {/* 6 FEATURE ROWS — 3×2 grid */}
      <section style={{ padding: mobile ? "32px 20px 60px" : "40px 48px 100px", position: "relative" }}>
        <div style={{ maxWidth: 1300, margin: "0 auto" }}>
          <SectionHead eyebrow="What makes it different" title="Six bets we made, so you don't have to" align="center" mobile={mobile} />
          <div style={{ display: "grid", gridTemplateColumns: mobile ? "1fr" : "repeat(3, 1fr)", gap: mobile ? 14 : 20 }}>
            {pillars.map((p) => (
              <_MSR key={p.title} direction="up" threshold={0.15}>
                <_MVC icon={p.icon} title={p.title} body={p.blurb} tag={p.tag} variant="outline" />
              </_MSR>
            ))}
          </div>
        </div>
      </section>

      {/* OUTCOMES STRIP */}
      <section style={{ padding: mobile ? "0 20px 60px" : "0 48px 80px" }}>
        <div style={{
          maxWidth: 1300, margin: "0 auto", padding: mobile ? 24 : 40, borderRadius: 20,
          background: "linear-gradient(135deg, rgba(0,240,255,0.05), rgba(10,10,26,0.2) 60%, rgba(168,85,247,0.05))",
          border: "1px solid rgba(0,240,255,0.15)",
        }}>
          <div style={{ fontFamily: "var(--u2-font-mono)", fontSize: 11, color: "#00f0ff", textTransform: "uppercase", letterSpacing: "0.14em", marginBottom: 16 }}>Outcomes · last 90 days · 2,481 live bots</div>
          <_MSPS stats={outcomes} animate columns={mobile ? 2 : 4} />
        </div>
      </section>

      {/* COMPARISON — what u2 is NOT */}
      <section style={{ padding: mobile ? "0 20px 60px" : "0 48px 100px" }}>
        <div style={{ maxWidth: 1100, margin: "0 auto" }}>
          <SectionHead eyebrow="Clear about what it isn't" title="u2Algo is a different tool" align="center" mobile={mobile} />
          <div style={{ display: "grid", gridTemplateColumns: mobile ? "1fr" : "1fr 1fr", gap: mobile ? 12 : 20 }}>
            <div style={{ padding: mobile ? 20 : 28, borderRadius: 16, background: "rgba(255,51,102,0.04)", border: "1px solid rgba(255,51,102,0.18)" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 14 }}>
                <_MI name="XCircle" size={18} style={{ color: "#ff3366" }} />
                <span style={{ color: "#ff3366", fontFamily: "var(--u2-font-mono)", fontSize: 11, textTransform: "uppercase", letterSpacing: "0.12em", fontWeight: 600 }}>Not this</span>
              </div>
              {["Signals group you copy blind", "Black-box AI that can't explain its trades", "Martingale grids that blow up in a crash", "Promises of guaranteed returns"].map((x) => (
                <div key={x} style={{ display: "flex", alignItems: "flex-start", gap: 10, padding: "8px 0", color: "#94a3b8", fontSize: 14 }}>
                  <_MI name="Minus" size={14} style={{ color: "#ff3366", marginTop: 3 }} />{x}
                </div>
              ))}
            </div>
            <div style={{ padding: mobile ? 20 : 28, borderRadius: 16, background: "rgba(0,255,136,0.04)", border: "1px solid rgba(0,255,136,0.18)" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 14 }}>
                <_MI name="CheckCircle2" size={18} style={{ color: "#00ff88" }} />
                <span style={{ color: "#00ff88", fontFamily: "var(--u2-font-mono)", fontSize: 11, textTransform: "uppercase", letterSpacing: "0.12em", fontWeight: 600 }}>This</span>
              </div>
              {["Transparent per-agent votes on every trade", "Drawdown limits that trigger a kill switch", "Paper-first, real-market execution", "Forkable strategies with version history"].map((x) => (
                <div key={x} style={{ display: "flex", alignItems: "flex-start", gap: 10, padding: "8px 0", color: "#f8fafc", fontSize: 14 }}>
                  <_MI name="Check" size={14} style={{ color: "#00ff88", marginTop: 3 }} />{x}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section style={{ padding: mobile ? "0 20px 60px" : "0 48px 100px" }}>
        <div style={{
          maxWidth: 1000, margin: "0 auto", padding: mobile ? "32px 24px" : "56px 48px", borderRadius: 24,
          background: "linear-gradient(135deg, rgba(0,240,255,0.08), rgba(168,85,247,0.06))",
          border: "1px solid rgba(0,240,255,0.25)",
          textAlign: "center", position: "relative", overflow: "hidden",
        }}>
          <h2 style={{ fontFamily: "var(--u2-font-display)", fontSize: mobile ? 28 : 40, color: "#fff", fontWeight: 700, letterSpacing: "-0.03em", margin: "0 0 12px", textWrap: "balance" }}>
            Start with paper. Stay until the numbers convince you.
          </h2>
          <p style={{ color: "#94a3b8", fontSize: mobile ? 14 : 16, maxWidth: 520, margin: "0 auto 22px" }}>
            Free forever on paper. $29/mo the day you flip to live — cancel anytime, API keys under your control.
          </p>
          <div style={{ display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap" }}>
            <_MB variant="primary" size={mobile ? "md" : "lg"} trailing="ArrowRight" onClick={() => nav("signup")}>Create account</_MB>
            <_MB variant="ghost" size={mobile ? "md" : "lg"} onClick={() => nav("how")}>See how it works</_MB>
          </div>
        </div>
      </section>

      <MarketingFooter mobile={mobile} onNav={nav} />
    </div>
  );
}
window.FeaturesPage = FeaturesPage;

/* ──────────────────────────────────────────────────────────────────
   02 · /how-it-works — 4-step vertical timeline + agent reveal
   ──────────────────────────────────────────────────────────────── */
function HowItWorksPage({ mobile = false }) {
  const nav = _useNav();
  const pad = mobile ? "48px 20px" : "88px 48px";

  const steps = [
    { n: "01", t: "Connect exchange (read-trade only)",
      b: "Paste a Binance, Bybit, or OKX API key. We verify scope live and reject any key with withdrawal permission.",
      demo: <_ExchangeDemo /> },
    { n: "02", t: "Pick a strategy, pick your agents",
      b: "Start from Elliott+SMC, Grid, or DCA. Enable or disable any of the 8 agents. Set your confidence threshold.",
      demo: <_AgentsDemo /> },
    { n: "03", t: "Paper-trade until the numbers feel real",
      b: "Run against live order books with zero capital risk. Sharpe, Sortino, drawdown, win rate — all on day one.",
      demo: <_PaperDemo /> },
    { n: "04", t: "Flip to live. We watch the guardrails.",
      b: "Enable live execution. Drawdown limits, position sizing, kill switch — all automatic. You focus on the strategy.",
      demo: <_LiveDemo /> },
  ];

  return (
    <div style={{ background: "#000", color: "#f8fafc", minHeight: "100vh", position: "relative" }}>
      <MarketingNav active="how" mobile={mobile} onNav={nav} />

      <section style={{ padding: pad, position: "relative", overflow: "hidden" }}>
        <HeroBg />
        <div style={{ maxWidth: 960, margin: "0 auto", position: "relative", textAlign: "center" }}>
          <_MPi color="#a855f7" dot>How it works</_MPi>
          <h1 style={{
            fontFamily: "var(--u2-font-display)", fontWeight: 700,
            fontSize: mobile ? 38 : 68, letterSpacing: "-0.035em", lineHeight: 1.05,
            color: "#fff", margin: mobile ? "20px 0 14px" : "24px 0 18px", textWrap: "balance",
          }}>
            From exchange key to <GradText>first consensus trade</GradText> in four steps.
          </h1>
          <p style={{ color: "#94a3b8", fontSize: mobile ? 15 : 18, maxWidth: 620, margin: "0 auto", lineHeight: 1.55 }}>
            Most users paper-trade for 18 days before flipping live. We think that's the right number — here's what happens at each stage.
          </p>
        </div>
      </section>

      {/* TIMELINE */}
      <section style={{ padding: mobile ? "12px 20px 60px" : "20px 48px 100px" }}>
        <div style={{ maxWidth: 1200, margin: "0 auto" }}>
          {steps.map((s, i) => (
            <_MSR key={s.n} direction="up" threshold={0.15}>
            <div style={{
              display: "grid",
              gridTemplateColumns: mobile ? "1fr" : (i % 2 === 0 ? "1fr 1fr" : "1fr 1fr"),
              gap: mobile ? 20 : 60, alignItems: "center",
              padding: mobile ? "28px 0" : "48px 0",
              borderTop: i > 0 ? "1px solid rgba(255,255,255,0.05)" : "none",
            }}>
              <div style={{ order: mobile ? 1 : (i % 2 === 0 ? 1 : 2) }}>
                <div style={{ fontFamily: "var(--u2-font-mono)", fontSize: 14, color: "#00f0ff", letterSpacing: "0.08em", marginBottom: 12 }}>Step {s.n}</div>
                <h2 style={{ fontFamily: "var(--u2-font-display)", fontSize: mobile ? 26 : 36, color: "#fff", fontWeight: 700, letterSpacing: "-0.02em", lineHeight: 1.15, margin: "0 0 14px", textWrap: "pretty" }}>{s.t}</h2>
                <p style={{ color: "#94a3b8", fontSize: mobile ? 15 : 16, lineHeight: 1.6, margin: 0, maxWidth: 480 }}>{s.b}</p>
              </div>
              <div style={{ order: mobile ? 2 : (i % 2 === 0 ? 2 : 1) }}>
                {s.demo}
              </div>
            </div>
            </_MSR>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section style={{ padding: mobile ? "0 20px 60px" : "0 48px 100px", textAlign: "center" }}>
        <_MB variant="primary" size={mobile ? "md" : "lg"} trailing="ArrowRight" onClick={() => nav("signup")}>Start step 1 now · free</_MB>
      </section>

      <MarketingFooter mobile={mobile} onNav={nav} />
    </div>
  );
}
window.HowItWorksPage = HowItWorksPage;

/* demo illustrations used by each step */
function _ExchangeDemo() {
  const exs = [
    { n: "Binance",  c: "#f0b90b", st: "✓ Connected · Read-trade scope" },
    { n: "Bybit",    c: "#f7a600", st: "· Not connected" },
    { n: "OKX",      c: "#ffffff", st: "· Not connected" },
  ];
  return (
    <div style={{ padding: 18, borderRadius: 16, background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.06)" }}>
      <div style={{ fontFamily: "var(--u2-font-mono)", fontSize: 10, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.12em", marginBottom: 12 }}>Exchange connections</div>
      {exs.map((e, i) => (
        <div key={e.n} style={{ display: "flex", alignItems: "center", gap: 12, padding: "12px 4px", borderTop: i > 0 ? "1px solid rgba(255,255,255,0.05)" : "none" }}>
          <div style={{ width: 28, height: 28, borderRadius: 8, background: e.c, display: "grid", placeItems: "center", color: "#000", fontWeight: 900, fontSize: 12 }}>{e.n[0]}</div>
          <div style={{ flex: 1 }}>
            <div style={{ color: "#fff", fontSize: 13, fontWeight: 600 }}>{e.n}</div>
            <div style={{ color: i === 0 ? "#00ff88" : "#64748b", fontSize: 11, fontFamily: "var(--u2-font-mono)" }}>{e.st}</div>
          </div>
          <span style={{ fontFamily: "var(--u2-font-mono)", fontSize: 10, color: i === 0 ? "#00ff88" : "#64748b" }}>{i === 0 ? "ACTIVE" : "ADD"}</span>
        </div>
      ))}
    </div>
  );
}
function _AgentsDemo() {
  const a = [
    { n: "Momentum", on: true,  w: 82 }, { n: "Elliott", on: true, w: 71 },
    { n: "SMC",      on: true,  w: 68 }, { n: "Volume",  on: true, w: 55 },
    { n: "Sentiment",on: true,  w: 77 }, { n: "Regime",  on: false,w: 62 },
    { n: "Liquidity",on: true,  w: 38 }, { n: "OnChain", on: true, w: 64 },
  ];
  return (
    <div style={{ padding: 18, borderRadius: 16, background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.06)" }}>
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 12 }}>
        <div style={{ fontFamily: "var(--u2-font-mono)", fontSize: 10, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.12em" }}>Agents</div>
        <div style={{ fontFamily: "var(--u2-font-mono)", fontSize: 10, color: "#00f0ff" }}>7 / 8 enabled</div>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
        {a.map((x) => (
          <div key={x.n} style={{
            display: "flex", alignItems: "center", gap: 10, padding: "8px 10px", borderRadius: 8,
            background: x.on ? "rgba(0,240,255,0.05)" : "rgba(255,255,255,0.02)",
            border: `1px solid ${x.on ? "rgba(0,240,255,0.2)" : "rgba(255,255,255,0.04)"}`,
          }}>
            <span style={{ width: 8, height: 8, borderRadius: 999, background: x.on ? "#00f0ff" : "#334155" }} />
            <span style={{ color: x.on ? "#fff" : "#64748b", fontSize: 12, flex: 1 }}>{x.n}</span>
            <span style={{ fontFamily: "var(--u2-font-mono)", fontSize: 10, color: x.on ? "#94a3b8" : "#475569" }}>{x.w}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
function _PaperDemo() {
  const pts = React.useMemo(() => { const o = []; let v = 10000; for (let i = 0; i < 60; i++) { v += (Math.random() - 0.35) * 80; o.push(v); } return o; }, []);
  return (
    <div style={{ padding: 18, borderRadius: 16, background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.06)" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 12 }}>
        <div>
          <div style={{ fontFamily: "var(--u2-font-mono)", fontSize: 10, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.12em" }}>Paper equity · 18d</div>
          <div style={{ fontFamily: "var(--u2-font-display)", fontSize: 22, color: "#fff", fontWeight: 700, marginTop: 4 }}>$11,842.30 <span style={{ color: "#00ff88", fontSize: 14, fontFamily: "var(--u2-font-mono)" }}>+18.4%</span></div>
        </div>
        <_MPi color="#a855f7" dot>Paper</_MPi>
      </div>
      <_MPS data={pts} width={380} height={72} />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 10, marginTop: 14, paddingTop: 14, borderTop: "1px solid rgba(255,255,255,0.05)" }}>
        {[["Sharpe","3.2"],["Sortino","4.1"],["Win","71%"],["Max DD","-4.1%"]].map(([k,v]) => (
          <div key={k}><div style={{ color: "#64748b", fontSize: 10, fontFamily: "var(--u2-font-mono)", textTransform: "uppercase", letterSpacing: "0.1em" }}>{k}</div><div style={{ color: "#fff", fontFamily: "var(--u2-font-mono)", fontSize: 14, fontWeight: 600 }}>{v}</div></div>
        ))}
      </div>
    </div>
  );
}
function _LiveDemo() {
  return (
    <div style={{ padding: 18, borderRadius: 16, background: "rgba(0,255,136,0.04)", border: "1px solid rgba(0,255,136,0.18)" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
        <div style={{ fontFamily: "var(--u2-font-mono)", fontSize: 10, color: "#00ff88", textTransform: "uppercase", letterSpacing: "0.12em", fontWeight: 600 }}>Guardrails armed</div>
        <_MPi color="#00ff88" dot>LIVE</_MPi>
      </div>
      {[
        { k: "Max drawdown",       v: "-20%",  bar: 16 },
        { k: "Position size cap",  v: "15%",   bar: 42 },
        { k: "Leverage cap",       v: "5x",    bar: 50 },
        { k: "Daily loss limit",   v: "-$500", bar: 12 },
      ].map((g) => (
        <div key={g.k} style={{ marginBottom: 10 }}>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
            <span style={{ color: "#94a3b8", fontSize: 12 }}>{g.k}</span>
            <span style={{ color: "#fff", fontFamily: "var(--u2-font-mono)", fontSize: 12, fontWeight: 600 }}>{g.v}</span>
          </div>
          <div style={{ height: 4, borderRadius: 2, background: "rgba(255,255,255,0.05)", overflow: "hidden" }}>
            <div style={{ width: `${g.bar}%`, height: "100%", background: g.bar > 70 ? "#ff3366" : g.bar > 40 ? "#ffaa00" : "#00ff88" }} />
          </div>
        </div>
      ))}
    </div>
  );
}

/* ──────────────────────────────────────────────────────────────────
   03 · /pricing — 3 tiers + annual toggle + FAQ
   ──────────────────────────────────────────────────────────────── */
function PricingPage({ mobile = false }) {
  const nav = _useNav();
  const [annual, setAnnual] = React.useState(true);
  const pad = mobile ? "48px 20px" : "88px 48px";

  const tiers = [
    {
      name: "Paper", price: 0, sub: "Forever free, no card",
      tag: null, cta: "Start paper trading", variant: "secondary",
      perks: ["All 8 agents", "Unlimited paper bots", "Live order-book execution", "Sharpe / Sortino / drawdown analytics", "Community support"],
    },
    {
      name: "Trader", price: 29, priceAnnual: 23, sub: "For individuals going live",
      tag: "Most popular", cta: "Start 14-day trial", variant: "primary",
      perks: ["Everything in Paper", "Unlimited live bots", "3 exchange connections", "Real-time kill switch", "Drawdown guardrails", "Email + chat support"],
    },
    {
      name: "Desk", price: 199, priceAnnual: 159, sub: "Teams and prop desks",
      tag: null, cta: "Talk to us", variant: "ghost",
      perks: ["Everything in Trader", "Up to 10 seats", "Unlimited exchanges", "Custom agent weights API", "Audit log & compliance export", "Dedicated SLA + on-call"],
    },
  ];

  const faqs = [
    { q: "Do you take custody of my funds?", a: "No. Keys are read-trade only — withdrawals are impossible at the API level. Your funds stay on your exchange, always." },
    { q: "Can I cancel any time?", a: "Yes. Monthly billing cancels at period end; annual is pro-rated. Paper tier never charges you." },
    { q: "What happens if an agent misbehaves?", a: "Each agent has a per-trade blast radius. Anomaly detection disables a misbehaving agent for 24h and posts to the audit log before any trade fires." },
    { q: "Which exchanges do you support?", a: "Binance, Bybit, OKX, Coinbase Advanced, and Kraken today. Adding Bitget and Hyperliquid in Q3." },
    { q: "Do you share trade data?", a: "We never sell or share personal trading data. Aggregated anonymized metrics (consensus accuracy, win rates) are used to tune platform-wide agent weights, with opt-out." },
    { q: "Is there a refund policy?", a: "14-day money-back on all paid tiers, no questions, no prorating." },
  ];

  return (
    <div style={{ background: "#000", color: "#f8fafc", minHeight: "100vh", position: "relative" }}>
      <MarketingNav active="pricing" mobile={mobile} onNav={nav} />

      <section style={{ padding: pad, position: "relative", overflow: "hidden" }}>
        <HeroBg />
        <div style={{ maxWidth: 900, margin: "0 auto", position: "relative", textAlign: "center" }}>
          <_MPi color="#00f0ff" dot>Pricing</_MPi>
          <h1 style={{
            fontFamily: "var(--u2-font-display)", fontWeight: 700,
            fontSize: mobile ? 38 : 68, letterSpacing: "-0.035em", lineHeight: 1.05,
            color: "#fff", margin: mobile ? "20px 0 14px" : "24px 0 18px", textWrap: "balance",
          }}>
            Paper is free. Live is <GradText>$29/mo.</GradText>
          </h1>
          <p style={{ color: "#94a3b8", fontSize: mobile ? 15 : 18, maxWidth: 620, margin: "0 auto 28px", lineHeight: 1.55 }}>
            No per-trade fees. No AUM cuts. One flat number that doesn't balloon with your portfolio.
          </p>
          <div style={{ display: "inline-flex", alignItems: "center", gap: 12, padding: "6px 10px", borderRadius: 999, background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)" }}>
            <_MSeg
              options={[{ value: false, label: "Monthly" }, { value: true, label: "Annual" }]}
              value={annual} onChange={setAnnual} size="sm" variant="ghost"
            />
            <_MPi color="#00ff88" dot>Save 20%</_MPi>
          </div>
        </div>
      </section>

      {/* TIERS */}
      <section style={{ padding: mobile ? "20px 20px 60px" : "20px 48px 80px" }}>
        <div style={{ maxWidth: 1200, margin: "0 auto", display: "grid", gridTemplateColumns: mobile ? "1fr" : "repeat(3, 1fr)", gap: mobile ? 14 : 20 }}>
          {tiers.map((t) => {
            const price = annual && t.priceAnnual != null ? t.priceAnnual : t.price;
            const featured = t.tag === "Most popular";
            return (
              <div key={t.name} style={{
                padding: mobile ? 24 : 32, borderRadius: 20,
                background: featured ? "linear-gradient(155deg, rgba(0,240,255,0.09), rgba(10,10,26,0.3) 60%, rgba(168,85,247,0.05))" : "rgba(255,255,255,0.02)",
                border: `1px solid ${featured ? "rgba(0,240,255,0.35)" : "rgba(255,255,255,0.06)"}`,
                boxShadow: featured ? "0 24px 60px -20px rgba(0,240,255,0.2)" : "none",
                position: "relative",
              }}>
                {t.tag && (
                  <div style={{ position: "absolute", top: -10, left: 24, padding: "3px 10px", borderRadius: 999, background: "#00f0ff", color: "#001018", fontFamily: "var(--u2-font-mono)", fontSize: 10, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.12em" }}>{t.tag}</div>
                )}
                <h3 style={{ fontFamily: "var(--u2-font-display)", fontSize: 22, color: "#fff", fontWeight: 700, margin: 0, letterSpacing: "-0.02em" }}>{t.name}</h3>
                <p style={{ color: "#94a3b8", fontSize: 13, margin: "6px 0 22px" }}>{t.sub}</p>
                <div style={{ display: "flex", alignItems: "baseline", gap: 6, marginBottom: 24 }}>
                  <span style={{ color: "#64748b", fontSize: 18, fontWeight: 500 }}>$</span>
                  <span style={{ fontFamily: "var(--u2-font-display)", fontSize: 56, color: "#fff", fontWeight: 700, letterSpacing: "-0.04em", lineHeight: 1, fontVariantNumeric: "tabular-nums" }}>{price}</span>
                  <span style={{ color: "#64748b", fontSize: 14, marginLeft: 4 }}>/ mo</span>
                  {annual && t.price !== 0 && <span style={{ color: "#475569", fontSize: 11, fontFamily: "var(--u2-font-mono)", textDecoration: "line-through", marginLeft: 8 }}>${t.price}</span>}
                </div>
                <_MB variant={t.variant} size="md" full onClick={() => nav("signup")}>{t.cta}</_MB>
                <div style={{ marginTop: 22, paddingTop: 22, borderTop: "1px solid rgba(255,255,255,0.05)" }}>
                  {t.perks.map((p) => (
                    <div key={p} style={{ display: "flex", alignItems: "flex-start", gap: 10, padding: "8px 0", color: "#94a3b8", fontSize: 13, lineHeight: 1.5 }}>
                      <_MI name="Check" size={14} style={{ color: "#00ff88", marginTop: 2, flexShrink: 0 }} strokeWidth={2.5} />
                      <span>{p}</span>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* COMPARISON TABLE */}
      {!mobile && (
        <section style={{ padding: "40px 48px 80px" }}>
          <div style={{ maxWidth: 1200, margin: "0 auto" }}>
            <SectionHead eyebrow="Side by side" title="Everything, compared" mobile={mobile} />
            <_MCT
              tiers={["Paper", "Trader", "Desk"]}
              highlightTier="Trader"
              rows={[
                { label: "Agent count",         values: ["All 8", "All 8", "All 8 + custom"] },
                { label: "Paper bots",          values: ["Unlimited", "Unlimited", "Unlimited"] },
                { label: "Live bots",           values: ["—", "Unlimited", "Unlimited"] },
                { label: "Exchange connections",values: ["—", "3", "Unlimited"] },
                { label: "Kill switch",         values: ["—", "✓", "✓"] },
                { label: "Drawdown guardrails", values: ["—", "✓", "✓ + custom"] },
                { label: "API access",          values: ["—", "Read-only", "Full"] },
                { label: "Audit log export",    values: ["—", "90 days", "Unlimited + SOC 2"] },
                { label: "Seats",               values: ["1", "1", "up to 10"] },
                { label: "Support",             values: ["Community", "Email + chat", "Dedicated SLA"] },
              ]}
            />
          </div>
        </section>
      )}

      {/* FAQ */}
      <section style={{ padding: mobile ? "0 20px 60px" : "0 48px 100px" }}>
        <div style={{ maxWidth: 820, margin: "0 auto" }}>
          <SectionHead eyebrow="FAQ" title="The questions we get most" mobile={mobile} />
          <_MFAQ items={faqs} singleOpen seo />
        </div>
      </section>

      <MarketingFooter mobile={mobile} onNav={nav} />
    </div>
  );
}
/* _FaqItem replaced by FaqAccordion primitive (Phase 2.5 harvest) */
window.PricingPage = PricingPage;

/* ──────────────────────────────────────────────────────────────────
   04 · /demo — interactive sandbox: live chart + consensus + positions
   ──────────────────────────────────────────────────────────────── */
function DemoPage({ mobile = false }) {
  const nav = _useNav();
  const [tf, setTf] = React.useState("1H");
  const [conf, setConf] = React.useState(72);

  const candles = React.useMemo(() => {
    const out = []; let p = 67200;
    for (let i = 0; i < 60; i++) {
      const o = p; const c = p + (Math.random() - 0.44) * 140;
      out.push({ o, c, h: Math.max(o, c) + Math.random() * 80, l: Math.min(o, c) - Math.random() * 80, v: Math.random() * 80 + 30 });
      p = c;
    }
    return out;
  }, [tf]);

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

  const pad = mobile ? "40px 20px 60px" : "72px 48px 80px";

  return (
    <div style={{ background: "#000", color: "#f8fafc", minHeight: "100vh", position: "relative" }}>
      <MarketingNav active="demo" mobile={mobile} onNav={nav} />

      <section style={{ padding: pad, position: "relative", overflow: "hidden" }}>
        <HeroBg />
        <div style={{ maxWidth: 1400, margin: "0 auto", position: "relative" }}>
          <div style={{ textAlign: "center", marginBottom: mobile ? 28 : 48 }}>
            <_MPi color="#a855f7" dot>Live sandbox · read-only</_MPi>
            <h1 style={{
              fontFamily: "var(--u2-font-display)", fontWeight: 700,
              fontSize: mobile ? 34 : 60, letterSpacing: "-0.035em", lineHeight: 1.05,
              color: "#fff", margin: mobile ? "16px 0 12px" : "20px 0 14px", textWrap: "balance",
            }}>
              Demo the <GradText>consensus engine</GradText> right here.
            </h1>
            <p style={{ color: "#94a3b8", fontSize: mobile ? 14 : 16, maxWidth: 580, margin: "0 auto" }}>
              This is the exact decision surface you'd see as an operator. Mock data, real UI.
            </p>
          </div>

          {/* DEMO WORKSPACE */}
          <div style={{ display: "grid", gridTemplateColumns: mobile ? "1fr" : "2fr 1fr", gap: 14 }}>
            {/* Chart panel */}
            <div style={{ padding: mobile ? 14 : 20, borderRadius: 16, background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.06)" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 14, flexWrap: "wrap" }}>
                <_MPi color="#00f0ff" dot>BTC/USDT</_MPi>
                <_MPi color="#00ff88">Entry 67,120</_MPi>
                <_MPi color="#00ff88">TP 69,400</_MPi>
                <_MPi color="#ff3366">SL 66,950</_MPi>
                <div style={{ flex: 1 }} />
                <div style={{ display: "flex", gap: 4 }}>
                  {["5m","15m","1H","4H","1D"].map((t) => (
                    <button key={t} onClick={() => setTf(t)} style={{
                      padding: "5px 10px", borderRadius: 6, border: 0,
                      background: tf === t ? "rgba(0,240,255,0.12)" : "transparent",
                      color: tf === t ? "#00f0ff" : "#64748b",
                      fontFamily: "var(--u2-font-mono)", fontSize: 11, fontWeight: 600, cursor: "pointer",
                    }}>{t}</button>
                  ))}
                </div>
              </div>
              <_MCC candles={candles} width={mobile ? 320 : 820} height={mobile ? 220 : 320} pair="BTC/USDT" interval={tf} />
            </div>

            {/* Consensus */}
            <div style={{ padding: mobile ? 14 : 20, borderRadius: 16, background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.06)" }}>
              <_MCV agents={agents} decision="LONG" confidence={conf} />
              <div style={{ marginTop: 14, padding: 12, borderRadius: 10, background: "rgba(0,240,255,0.05)", border: "1px solid rgba(0,240,255,0.15)" }}>
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
                  <span style={{ color: "#94a3b8", fontSize: 12 }}>Your threshold</span>
                  <span style={{ color: "#00f0ff", fontFamily: "var(--u2-font-mono)", fontSize: 13, fontWeight: 600 }}>{conf}%</span>
                </div>
                <input type="range" min={30} max={95} value={conf} onChange={(e) => setConf(+e.target.value)} style={{ width: "100%", accentColor: "#00f0ff" }} />
                <div style={{ color: "#64748b", fontSize: 11, marginTop: 6 }}>{conf <= 72 ? "Would execute this trade" : "Below threshold — sit out"}</div>
              </div>
            </div>
          </div>

          {/* Positions + signals row */}
          <div style={{ marginTop: 14, display: "grid", gridTemplateColumns: mobile ? "1fr" : "1.5fr 1fr", gap: 14 }}>
            <div style={{ borderRadius: 16, background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.06)", overflow: "hidden" }}>
              <div style={{ padding: "14px 20px", borderBottom: "1px solid rgba(255,255,255,0.05)", fontFamily: "var(--u2-font-display)", color: "#fff", fontWeight: 600, fontSize: 15 }}>Simulated positions</div>
              <_MPR symbol="BTC/USDT" side="LONG"  size="0.32" entry="67,120.50" mark={67842.30} pnl={231.14} pnlPct={0.34} lev={5} />
              <_MPR symbol="ETH/USDT" side="LONG"  size="4.10" entry="3,480.00"  mark={3521.18}  pnl={168.82} pnlPct={1.18} lev={3} />
              <_MPR symbol="SOL/USDT" side="SHORT" size="28.0" entry="182.50"    mark={178.45}   pnl={113.40} pnlPct={2.22} lev={10} />
            </div>
            <div style={{ padding: mobile ? 14 : 20, borderRadius: 16, background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.06)", display: "flex", flexDirection: "column", gap: 10 }}>
              <div style={{ fontFamily: "var(--u2-font-display)", color: "#fff", fontWeight: 600, fontSize: 15, marginBottom: 4 }}>Fresh signals</div>
              <_MSC symbol="BTC/USDT" direction="LONG" confidence={78} timeframe="4H" entry="67,820" target="69,400" stop="66,950" ts="2m ago"
                agents={[{name:"Momentum",vote:"LONG"},{name:"Elliott",vote:"LONG"},{name:"SMC",vote:"LONG"},{name:"Sentiment",vote:"LONG"}]} />
              <_MSC symbol="SOL/USDT" direction="SHORT" confidence={64} timeframe="1H" entry="178.40" target="172.80" stop="181.20" ts="8m ago"
                agents={[{name:"Momentum",vote:"SHORT"},{name:"Volume",vote:"SHORT"}]} />
            </div>
          </div>

          {/* CTA banner */}
          <div style={{
            marginTop: 24, padding: mobile ? "20px 18px" : "28px 32px", borderRadius: 16,
            background: "linear-gradient(135deg, rgba(0,240,255,0.08), rgba(168,85,247,0.06))",
            border: "1px solid rgba(0,240,255,0.25)",
            display: "flex", flexDirection: mobile ? "column" : "row", alignItems: mobile ? "flex-start" : "center", gap: 14,
          }}>
            <div style={{ flex: 1 }}>
              <div style={{ fontFamily: "var(--u2-font-display)", color: "#fff", fontSize: mobile ? 18 : 22, fontWeight: 700, marginBottom: 4 }}>Run this with your own bots in paper mode.</div>
              <div style={{ color: "#94a3b8", fontSize: 13 }}>Same UI, your data, zero capital risk. Free forever.</div>
            </div>
            <_MB variant="primary" size={mobile ? "md" : "lg"} trailing="ArrowRight" onClick={() => nav("signup")}>Create free account</_MB>
          </div>
        </div>
      </section>

      <MarketingFooter mobile={mobile} onNav={nav} />
    </div>
  );
}
window.DemoPage = DemoPage;
