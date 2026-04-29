/* ══════════════════════════════════════════════════════════════════
   Phase 2 · Auth + Onboarding
   05 /auth   06 /auth/signin   07 /auth/signup   08 /onboarding
   ══════════════════════════════════════════════════════════════════ */
const { Button: _AB, Pill: _APi, TextInput: _ATi, Icon: _AI, Switch: _ASw,
  Checkbox: _ACx, ProgressBar: _APb, Card: _ACd,
  SegmentedToggle: _ASeg, OAuthButtonRow: _AOauth, PasswordStrengthMeter: _APSM,
  SocialProofStats: _ASPS, ValueCard: _AVC, WizardProgress: _AWP } = window;
const { BrandMark: _ABM, GradText: _AGT, HeroBg: _AHB } = window;
const _useNavA = () => React.useContext(window.P2NavContext);

/* ── Shared auth chrome ──────────────────────────────────────── */
function _AuthShell({ title, sub, children, aside, mobile, onNav, footer }) {
  return (
    <div style={{ minHeight: "100vh", background: "#000", color: "#f8fafc", display: "grid", gridTemplateColumns: mobile ? "1fr" : "1fr 1fr", position: "relative", overflow: "hidden" }}>
      <_AHB />
      {/* left: form */}
      <div style={{ padding: mobile ? "24px 20px" : "48px 72px", position: "relative", display: "flex", flexDirection: "column", minHeight: mobile ? "100vh" : "auto" }}>
        <button onClick={() => onNav("features")} style={{ background: 0, border: 0, padding: 0, cursor: "pointer", alignSelf: "flex-start", marginBottom: mobile ? 20 : 32 }}>
          <_ABM size={28} nameSize={15} />
        </button>
        <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", maxWidth: 440, width: "100%", alignSelf: "center" }}>
          <h1 style={{ fontFamily: "var(--u2-font-display)", fontSize: mobile ? 28 : 36, fontWeight: 700, color: "#fff", letterSpacing: "-0.025em", lineHeight: 1.15, margin: "0 0 8px", textWrap: "balance" }}>{title}</h1>
          {sub && <p style={{ color: "#94a3b8", fontSize: 14, margin: "0 0 28px", lineHeight: 1.5 }}>{sub}</p>}
          {children}
          {footer && <div style={{ marginTop: 24, color: "#64748b", fontSize: 13, textAlign: "center" }}>{footer}</div>}
        </div>
      </div>
      {/* right: aside (hidden on mobile) */}
      {!mobile && (
        <div style={{ position: "relative", borderLeft: "1px solid rgba(255,255,255,0.05)", background: "linear-gradient(155deg, rgba(0,240,255,0.05), rgba(10,10,26,0.4) 60%, rgba(168,85,247,0.04))", display: "flex", alignItems: "center", justifyContent: "center", padding: 48 }}>
          {aside}
        </div>
      )}
    </div>
  );
}

/* ── 05 · /auth (hybrid entry: sign-in OR sign-up, one screen) ─ */
function AuthHybridPage({ mobile = false }) {
  const nav = _useNavA();
  const [mode, setMode] = React.useState("signin"); // 'signin' | 'signup'
  return (
    <_AuthShell mobile={mobile} onNav={nav}
      title={mode === "signin" ? "Welcome back." : "Trade with consensus."}
      sub={mode === "signin" ? "Sign in to your u2Algo account." : "Create an account. Free paper trading forever."}
      footer={
        <span>
          {mode === "signin" ? "New here? " : "Already have an account? "}
          <a onClick={() => setMode(mode === "signin" ? "signup" : "signin")} style={{ color: "#00f0ff", cursor: "pointer", fontWeight: 500 }}>
            {mode === "signin" ? "Create an account" : "Sign in"}
          </a>
        </span>
      }
      aside={<_SocialProofAside />}
    >
      <_ASeg
        options={[{ value: "signin", label: "Sign in" }, { value: "signup", label: "Create account" }]}
        value={mode} onChange={setMode}
      />
      <div style={{ height: 22 }} />
      <_OauthRow />
      <_OrDivider />

      {mode === "signup"
        ? <_SignupForm mobile={mobile} onNav={nav} />
        : <_SigninForm mobile={mobile} onNav={nav} />
      }
    </_AuthShell>
  );
}
window.AuthHybridPage = AuthHybridPage;

function _OauthRow() {
  return <_AOauth providers={["google", "github", "passkey"]} />;
}
function _OrDivider() {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 14, margin: "18px 0 20px", color: "#475569", fontSize: 11, fontFamily: "var(--u2-font-mono)", textTransform: "uppercase", letterSpacing: "0.14em" }}>
      <div style={{ flex: 1, height: 1, background: "rgba(255,255,255,0.06)" }} />
      <span>Or with email</span>
      <div style={{ flex: 1, height: 1, background: "rgba(255,255,255,0.06)" }} />
    </div>
  );
}

function _SigninForm({ onNav }) {
  const [email, setEmail] = React.useState("");
  const [pw, setPw] = React.useState("");
  const [show, setShow] = React.useState(false);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <_ATi label="Email" leading="User" placeholder="you@work.com" value={email} onChange={(e) => setEmail(e.target.value)} />
      <div>
        <_ATi label="Password" leading="Lock" trailing={show ? "EyeOff" : "Eye"} type={show ? "text" : "password"} value={pw} onChange={(e) => setPw(e.target.value)} placeholder="••••••••" />
        <div style={{ display: "flex", justifyContent: "space-between", marginTop: 8, fontSize: 12 }}>
          <label style={{ display: "flex", alignItems: "center", gap: 6, color: "#94a3b8", cursor: "pointer" }}>
            <_ACx checked={show} onChange={setShow} />
            Show password
          </label>
          <a style={{ color: "#00f0ff", cursor: "pointer", fontWeight: 500 }}>Forgot?</a>
        </div>
      </div>
      <_AB variant="primary" size="md" full trailing="ArrowRight" onClick={() => onNav("onboarding")}>Sign in</_AB>
      <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "10px 12px", borderRadius: 8, background: "rgba(0,240,255,0.05)", border: "1px solid rgba(0,240,255,0.15)", color: "#94a3b8", fontSize: 11, lineHeight: 1.5 }}>
        <_AI name="Shield" size={14} style={{ color: "#00f0ff", flexShrink: 0 }} />
        Exchange keys stored with per-tenant HSM envelope. Read-trade scope only, enforced at the API.
      </div>
    </div>
  );
}

function _SignupForm({ onNav }) {
  const [email, setEmail] = React.useState("");
  const [pw, setPw] = React.useState("");
  const [accept, setAccept] = React.useState(false);
  const [newsletter, setNewsletter] = React.useState(true);

  // strength meter
  const strength = React.useMemo(() => {
    if (!pw) return 0;
    let s = 0;
    if (pw.length >= 8) s++;
    if (pw.length >= 12) s++;
    if (/[A-Z]/.test(pw)) s++;
    if (/[0-9]/.test(pw)) s++;
    if (/[^A-Za-z0-9]/.test(pw)) s++;
    return Math.min(s, 4);
  }, [pw]);
  const strLabel = ["Too short", "Weak", "Okay", "Strong", "Strong"][strength];
  const strColor = ["#475569", "#ff3366", "#ffaa00", "#00ff88", "#00ff88"][strength];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <_ATi label="Work email" leading="User" placeholder="you@work.com" value={email} onChange={(e) => setEmail(e.target.value)} />
      <div>
        <_ATi label="Password" leading="Lock" type="password" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="8+ characters" />
        <div style={{ marginTop: 8 }}>
          <_APSM value={pw} />
        </div>
      </div>
      <label style={{ display: "flex", alignItems: "flex-start", gap: 10, color: "#94a3b8", fontSize: 12, lineHeight: 1.5, cursor: "pointer" }}>
        <_ACx checked={accept} onChange={setAccept} />
        I accept the <a style={{ color: "#00f0ff" }}>Terms</a> and <a style={{ color: "#00f0ff" }}>Privacy Policy</a>. Trading involves risk; u2Algo is not investment advice.
      </label>
      <label style={{ display: "flex", alignItems: "center", gap: 10, color: "#94a3b8", fontSize: 12, cursor: "pointer" }}>
        <_ACx checked={newsletter} onChange={setNewsletter} />
        Send me weekly consensus-accuracy reports and platform changelogs.
      </label>
      <_AB variant="primary" size="md" full trailing="ArrowRight" disabled={!accept || strength < 2} onClick={() => onNav("onboarding")}>Create account · free</_AB>
    </div>
  );
}

function _SocialProofAside() {
  return (
    <div style={{ maxWidth: 440, color: "#fff" }}>
      <div style={{ fontFamily: "var(--u2-font-mono)", fontSize: 11, color: "#00f0ff", textTransform: "uppercase", letterSpacing: "0.14em", marginBottom: 12 }}>Currently on u2Algo</div>
      <h2 style={{ fontFamily: "var(--u2-font-display)", fontSize: 34, fontWeight: 700, letterSpacing: "-0.03em", lineHeight: 1.1, margin: "0 0 30px", textWrap: "balance" }}>
        <_AGT>2,481 bots</_AGT> are trading right now. 71% of their trades are winning.
      </h2>
      <div style={{ padding: 18, borderRadius: 14, background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.06)", marginBottom: 14 }}>
        <div style={{ color: "#94a3b8", fontSize: 13, lineHeight: 1.6, fontStyle: "italic" }}>
          "I ran paper for three weeks. The consensus engine caught two drawdowns my own system would have missed. Flipped live, haven't looked back."
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 14 }}>
          <div style={{ width: 30, height: 30, borderRadius: 999, background: "linear-gradient(135deg,#00f0ff,#a855f7)" }} />
          <div>
            <div style={{ color: "#fff", fontSize: 13, fontWeight: 600 }}>Marco D.</div>
            <div style={{ color: "#64748b", fontSize: 11, fontFamily: "var(--u2-font-mono)" }}>Trader · since Feb 2025</div>
          </div>
        </div>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 10 }}>
        <_ASPS stats={[
          { k: "Median Sharpe", v: "2.8" },
          { k: "Max DD", v: "-6.4%" },
          { k: "Uptime", v: "99.98%" },
        ]} columns={3} />
      </div>
    </div>
  );
}

/* ── 06 · /auth/signin (dedicated, single-purpose) ─────────── */
function SignInPage({ mobile = false }) {
  const nav = _useNavA();
  return (
    <_AuthShell mobile={mobile} onNav={nav}
      title="Welcome back."
      sub="Sign in with your email, an OAuth provider, or a passkey."
      footer={<span>New here? <a onClick={() => nav("signup")} style={{ color: "#00f0ff", cursor: "pointer", fontWeight: 500 }}>Create an account</a></span>}
      aside={<_SocialProofAside />}
    >
      <_OauthRow />
      <_OrDivider />
      <_SigninForm onNav={nav} />
    </_AuthShell>
  );
}
window.SignInPage = SignInPage;

/* ── 07 · /auth/signup (dedicated) ─────────────────────────── */
function SignUpPage({ mobile = false }) {
  const nav = _useNavA();
  return (
    <_AuthShell mobile={mobile} onNav={nav}
      title="Trade with consensus."
      sub="Free forever on paper. $29/mo when you flip to live."
      footer={<span>Already have an account? <a onClick={() => nav("signin")} style={{ color: "#00f0ff", cursor: "pointer", fontWeight: 500 }}>Sign in</a></span>}
      aside={<_SignupValueAside />}
    >
      <_OauthRow />
      <_OrDivider />
      <_SignupForm onNav={nav} />
    </_AuthShell>
  );
}
window.SignUpPage = SignUpPage;

function _SignupValueAside() {
  const bullets = [
    { i: "BrainCircuit", t: "Eight specialist agents, always voting", s: "Momentum, Elliott, SMC, Volume, Sentiment, Regime, Liquidity, On-chain." },
    { i: "Activity",     t: "Paper trade against live order books", s: "Unlimited paper bots. No credit card, no expiry." },
    { i: "Shield",       t: "Read-trade keys. No custody. Ever.",   s: "We literally can't move your funds — API scope prevents it." },
    { i: "Lock",         t: "Flip to live for $29/mo",              s: "Full guardrails, kill switch, drawdown limits. Cancel any time." },
  ];
  return (
    <div style={{ maxWidth: 440, color: "#fff" }}>
      <div style={{ fontFamily: "var(--u2-font-mono)", fontSize: 11, color: "#00f0ff", textTransform: "uppercase", letterSpacing: "0.14em", marginBottom: 14 }}>Your free account includes</div>
      <h2 style={{ fontFamily: "var(--u2-font-display)", fontSize: 32, fontWeight: 700, letterSpacing: "-0.03em", lineHeight: 1.1, margin: "0 0 28px", textWrap: "balance" }}>
        Everything you need to decide if consensus trading is <_AGT>right for you</_AGT>.
      </h2>
      <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        {bullets.map((b) => (
          <_AVC key={b.t} icon={b.i} title={b.t} body={b.s} variant="outline" />
        ))}
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════════
   08 · /onboarding — 4-step wizard
   ══════════════════════════════════════════════════════════════════ */
function OnboardingPage({ mobile = false }) {
  const nav = _useNavA();
  const [step, setStep] = React.useState(0);

  // step state
  const [goals, setGoals] = React.useState(["drawdown","automation"]);
  const [exchange, setExchange] = React.useState(null);
  const [strategy, setStrategy] = React.useState("elliott");
  const [risk, setRisk] = React.useState("balanced");

  const steps = [
    { k: "profile",    label: "Your goals" },
    { k: "exchange",   label: "Connect exchange" },
    { k: "strategy",   label: "Pick a strategy" },
    { k: "risk",       label: "Risk profile" },
  ];
  const pct = ((step + 1) / steps.length) * 100;
  const canAdvance = [
    goals.length > 0,
    true, // exchange can be skipped
    !!strategy,
    !!risk,
  ][step];

  const advance = () => {
    if (step < steps.length - 1) setStep(step + 1);
    else nav("demo"); // finish → go to dashboard-like page (we use demo as proxy in playground)
  };

  return (
    <div style={{ minHeight: "100vh", background: "#000", color: "#f8fafc", position: "relative", overflow: "hidden" }}>
      <_AHB />
      {/* topbar */}
      <div style={{ padding: mobile ? "18px 20px" : "24px 48px", borderBottom: "1px solid rgba(255,255,255,0.05)", display: "flex", alignItems: "center", gap: 20, position: "relative", zIndex: 2 }}>
        <button onClick={() => nav("features")} style={{ background: 0, border: 0, padding: 0, cursor: "pointer" }}><_ABM size={26} nameSize={14} /></button>
        <div style={{ flex: 1, maxWidth: 600, marginLeft: mobile ? 8 : 32 }}>
          <_AWP step={step} total={steps.length} labels={steps.map((s) => s.label)} />
        </div>
        <a onClick={() => nav("demo")} style={{ color: "#64748b", fontSize: 12, cursor: "pointer", display: mobile ? "none" : "block" }}>Skip for now →</a>
      </div>

      {/* step body */}
      <div style={{ padding: mobile ? "32px 20px 120px" : "64px 48px 120px", position: "relative", zIndex: 2 }}>
        <div style={{ maxWidth: 900, margin: "0 auto" }}>
          {step === 0 && <_OnbGoals goals={goals} setGoals={setGoals} mobile={mobile} />}
          {step === 1 && <_OnbExchange value={exchange} onChange={setExchange} mobile={mobile} />}
          {step === 2 && <_OnbStrategy value={strategy} onChange={setStrategy} mobile={mobile} />}
          {step === 3 && <_OnbRisk value={risk} onChange={setRisk} mobile={mobile} />}
        </div>
      </div>

      {/* sticky footer */}
      <div style={{
        position: "fixed", left: 0, right: 0, bottom: 0, zIndex: 20,
        padding: mobile ? "14px 20px" : "18px 48px",
        background: "rgba(5,5,14,0.85)", backdropFilter: "blur(20px)", WebkitBackdropFilter: "blur(20px)",
        borderTop: "1px solid rgba(255,255,255,0.06)",
        display: "flex", alignItems: "center", gap: 14,
      }}>
        <button onClick={() => (step > 0 ? setStep(step - 1) : nav("features"))} style={{
          padding: "10px 18px", border: 0, background: "transparent", color: "#94a3b8",
          fontSize: 13, cursor: "pointer", display: "flex", alignItems: "center", gap: 6, fontFamily: "var(--u2-font-sans)",
        }}>
          <_AI name="ArrowLeft" size={14} />{step > 0 ? "Back" : "Exit"}
        </button>
        <div style={{ flex: 1 }} />
        <span style={{ color: "#64748b", fontSize: 12, fontFamily: "var(--u2-font-mono)" }}>{step + 1} / {steps.length}</span>
        <_AB variant="primary" size="md" trailing={step === steps.length - 1 ? "CheckCircle2" : "ArrowRight"} onClick={advance} disabled={!canAdvance}>
          {step === steps.length - 1 ? "Finish & enter dashboard" : "Continue"}
        </_AB>
      </div>
    </div>
  );
}
window.OnboardingPage = OnboardingPage;

function _OnbHead({ kicker, title, sub, mobile }) {
  return (
    <div style={{ textAlign: "center", marginBottom: mobile ? 28 : 44 }}>
      <div style={{ fontFamily: "var(--u2-font-mono)", fontSize: 11, color: "#00f0ff", textTransform: "uppercase", letterSpacing: "0.14em", marginBottom: 10 }}>{kicker}</div>
      <h1 style={{ fontFamily: "var(--u2-font-display)", fontSize: mobile ? 26 : 40, fontWeight: 700, color: "#fff", letterSpacing: "-0.025em", lineHeight: 1.1, margin: "0 0 10px", textWrap: "balance" }}>{title}</h1>
      <p style={{ color: "#94a3b8", fontSize: mobile ? 14 : 16, margin: 0, maxWidth: 560, marginInline: "auto", lineHeight: 1.55 }}>{sub}</p>
    </div>
  );
}

function _OnbGoals({ goals, setGoals, mobile }) {
  const opts = [
    { k: "automation",  icon: "Bot",          t: "Automate my trading",         s: "I'm tired of babysitting charts." },
    { k: "drawdown",    icon: "Shield",       t: "Cut my drawdowns",            s: "I want guardrails I can't override on tilt." },
    { k: "diversify",   icon: "Layers",       t: "Diversify my strategies",     s: "One strategy isn't enough; I want a portfolio of them." },
    { k: "research",    icon: "Activity",     t: "Research & backtest faster",  s: "I want to test ideas without coding from scratch." },
    { k: "paper",       icon: "Target",      t: "Paper trade a new strategy",   s: "I'm not ready for live capital yet." },
    { k: "prop",        icon: "Users",        t: "Run a prop desk",             s: "Multi-seat, multi-strategy, audit-ready." },
  ];
  const toggle = (k) => setGoals(goals.includes(k) ? goals.filter((x) => x !== k) : [...goals, k]);
  return (
    <>
      <_OnbHead kicker="Step 1 · Your goals" title="What brought you to u2Algo?" sub="Pick all that apply. We'll tune the dashboard and first-bot suggestions around this." mobile={mobile} />
      <div style={{ display: "grid", gridTemplateColumns: mobile ? "1fr" : "1fr 1fr", gap: 12 }}>
        {opts.map((o) => {
          const on = goals.includes(o.k);
          return (
            <button key={o.k} onClick={() => toggle(o.k)} style={{
              textAlign: "left", padding: mobile ? 16 : 20, borderRadius: 14, cursor: "pointer",
              background: on ? "rgba(0,240,255,0.07)" : "rgba(255,255,255,0.02)",
              border: `1px solid ${on ? "rgba(0,240,255,0.4)" : "rgba(255,255,255,0.06)"}`,
              display: "flex", alignItems: "flex-start", gap: 14, transition: "all 150ms",
              boxShadow: on ? "0 0 0 3px rgba(0,240,255,0.08)" : "none",
            }}>
              <div style={{ width: 36, height: 36, borderRadius: 10, background: on ? "rgba(0,240,255,0.15)" : "rgba(255,255,255,0.04)", display: "grid", placeItems: "center", color: on ? "#00f0ff" : "#94a3b8", flexShrink: 0 }}>
                <_AI name={o.icon} size={16} strokeWidth={1.75} />
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ color: "#fff", fontSize: 15, fontWeight: 600, marginBottom: 4 }}>{o.t}</div>
                <div style={{ color: "#94a3b8", fontSize: 13, lineHeight: 1.45 }}>{o.s}</div>
              </div>
              <div style={{ width: 18, height: 18, borderRadius: 5, border: `1.5px solid ${on ? "#00f0ff" : "rgba(255,255,255,0.15)"}`, background: on ? "#00f0ff" : "transparent", display: "grid", placeItems: "center", flexShrink: 0, marginTop: 2 }}>
                {on && <_AI name="Check" size={11} strokeWidth={3} style={{ color: "#001018" }} />}
              </div>
            </button>
          );
        })}
      </div>
    </>
  );
}

function _OnbExchange({ value, onChange, mobile }) {
  const exs = [
    { k: "binance", n: "Binance",  c: "#f0b90b", vol: "$14.2B", pairs: "1,842" },
    { k: "bybit",   n: "Bybit",    c: "#f7a600", vol: "$4.8B",  pairs: "612" },
    { k: "okx",     n: "OKX",      c: "#ffffff", vol: "$3.1B",  pairs: "481" },
    { k: "coinbase",n: "Coinbase", c: "#0052ff", vol: "$2.4B",  pairs: "237" },
    { k: "kraken",  n: "Kraken",   c: "#5741d9", vol: "$1.2B",  pairs: "194" },
  ];
  return (
    <>
      <_OnbHead kicker="Step 2 · Exchange" title="Which exchange are you trading on?" sub="We'll ask for a read-trade API key on the next screen. No-withdrawal scope, enforced at the API level." mobile={mobile} />
      <div style={{ display: "grid", gridTemplateColumns: mobile ? "1fr 1fr" : "repeat(3, 1fr)", gap: 12, marginBottom: 18 }}>
        {exs.map((e) => {
          const on = value === e.k;
          return (
            <button key={e.k} onClick={() => onChange(e.k)} style={{
              padding: mobile ? 16 : 20, borderRadius: 14, cursor: "pointer",
              background: on ? "rgba(0,240,255,0.07)" : "rgba(255,255,255,0.02)",
              border: `1px solid ${on ? "rgba(0,240,255,0.4)" : "rgba(255,255,255,0.06)"}`,
              textAlign: "left", transition: "all 150ms",
            }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 10 }}>
                <div style={{ width: 28, height: 28, borderRadius: 8, background: e.c, display: "grid", placeItems: "center", color: "#000", fontWeight: 900, fontSize: 12 }}>{e.n[0]}</div>
                <span style={{ color: "#fff", fontSize: 14, fontWeight: 600 }}>{e.n}</span>
                {on && <_AI name="CheckCircle2" size={14} style={{ color: "#00f0ff", marginLeft: "auto" }} />}
              </div>
              <div style={{ color: "#64748b", fontSize: 11, fontFamily: "var(--u2-font-mono)" }}>{e.vol} · {e.pairs} pairs</div>
            </button>
          );
        })}
        <button onClick={() => onChange("other")} style={{
          padding: mobile ? 16 : 20, borderRadius: 14, cursor: "pointer",
          background: value === "other" ? "rgba(0,240,255,0.07)" : "rgba(255,255,255,0.02)",
          border: `1px dashed ${value === "other" ? "rgba(0,240,255,0.4)" : "rgba(255,255,255,0.1)"}`,
          color: "#94a3b8", fontSize: 13, textAlign: "left", display: "flex", alignItems: "center", gap: 10,
        }}>
          <_AI name="Plus" size={14} /> Not listed yet — skip for now
        </button>
      </div>
      <div style={{ padding: 14, borderRadius: 10, background: "rgba(0,240,255,0.05)", border: "1px solid rgba(0,240,255,0.15)", display: "flex", alignItems: "flex-start", gap: 12 }}>
        <_AI name="Info" size={16} style={{ color: "#00f0ff", flexShrink: 0, marginTop: 1 }} />
        <div style={{ color: "#94a3b8", fontSize: 13, lineHeight: 1.55 }}>
          You can paper-trade without connecting any exchange. Live execution requires an API key — we'll guide you through that after onboarding.
        </div>
      </div>
    </>
  );
}

function _OnbStrategy({ value, onChange, mobile }) {
  const strategies = [
    { k: "elliott",  n: "Elliott + SMC",    s: "Our flagship combo. Elliott waves detect structure; SMC confirms liquidity.", sharpe: "3.2", dd: "-6%",  agents: 8, pill: "Most popular" },
    { k: "grid",     n: "Grid",            s: "Sell-high-buy-low across a price range. Works in sideways markets.",     sharpe: "1.9", dd: "-11%", agents: 3 },
    { k: "dca",      n: "DCA",             s: "Dollar-cost average on a cadence. Low-maintenance accumulation.",       sharpe: "1.4", dd: "-14%", agents: 2 },
    { k: "arbitrage",n: "Arbitrage",       s: "Exploit price differences across exchanges. Low variance.",              sharpe: "4.1", dd: "-2%",  agents: 5, pill: "Desk tier" },
  ];
  return (
    <>
      <_OnbHead kicker="Step 3 · Strategy" title="Pick your starting strategy." sub="You can always add more bots with different strategies later. Paper tests run for all of them." mobile={mobile} />
      <div style={{ display: "grid", gridTemplateColumns: mobile ? "1fr" : "1fr 1fr", gap: 12 }}>
        {strategies.map((s) => {
          const on = value === s.k;
          return (
            <button key={s.k} onClick={() => onChange(s.k)} style={{
              padding: mobile ? 18 : 24, borderRadius: 16, cursor: "pointer",
              background: on ? "linear-gradient(135deg, rgba(0,240,255,0.08), rgba(10,10,26,0.2))" : "rgba(255,255,255,0.02)",
              border: `1px solid ${on ? "rgba(0,240,255,0.4)" : "rgba(255,255,255,0.06)"}`,
              textAlign: "left", transition: "all 150ms", position: "relative",
            }}>
              {s.pill && <div style={{ position: "absolute", top: 14, right: 14, padding: "3px 8px", borderRadius: 999, background: "rgba(0,240,255,0.1)", border: "1px solid rgba(0,240,255,0.25)", color: "#00f0ff", fontSize: 10, fontWeight: 600, fontFamily: "var(--u2-font-mono)", textTransform: "uppercase", letterSpacing: "0.1em" }}>{s.pill}</div>}
              <h3 style={{ fontFamily: "var(--u2-font-display)", fontSize: 20, color: "#fff", fontWeight: 700, margin: 0, letterSpacing: "-0.02em" }}>{s.n}</h3>
              <p style={{ color: "#94a3b8", fontSize: 13, lineHeight: 1.55, margin: "8px 0 16px" }}>{s.s}</p>
              <div style={{ display: "flex", gap: 20, paddingTop: 12, borderTop: "1px solid rgba(255,255,255,0.05)" }}>
                <div><div style={{ color: "#64748b", fontSize: 10, fontFamily: "var(--u2-font-mono)", textTransform: "uppercase", letterSpacing: "0.1em" }}>Sharpe</div><div style={{ color: "#fff", fontFamily: "var(--u2-font-mono)", fontSize: 14, fontWeight: 600 }}>{s.sharpe}</div></div>
                <div><div style={{ color: "#64748b", fontSize: 10, fontFamily: "var(--u2-font-mono)", textTransform: "uppercase", letterSpacing: "0.1em" }}>Median DD</div><div style={{ color: "#ffaa00", fontFamily: "var(--u2-font-mono)", fontSize: 14, fontWeight: 600 }}>{s.dd}</div></div>
                <div><div style={{ color: "#64748b", fontSize: 10, fontFamily: "var(--u2-font-mono)", textTransform: "uppercase", letterSpacing: "0.1em" }}>Agents</div><div style={{ color: "#00f0ff", fontFamily: "var(--u2-font-mono)", fontSize: 14, fontWeight: 600 }}>{s.agents}</div></div>
              </div>
            </button>
          );
        })}
      </div>
    </>
  );
}

function _OnbRisk({ value, onChange, mobile }) {
  const profiles = [
    { k: "conservative", n: "Conservative", dd: "-5%",  lev: "1-2x", size: "5%",  color: "#00ff88", s: "Slow and steady. Small position size, low leverage." },
    { k: "balanced",     n: "Balanced",     dd: "-15%", lev: "2-5x", size: "10%", color: "#00f0ff", s: "The default. Moderate leverage, typical drawdown tolerance.", pill: "Recommended" },
    { k: "aggressive",   n: "Aggressive",   dd: "-30%", lev: "5-10x",size: "20%", color: "#a855f7", s: "Higher leverage, larger positions. Expect volatility." },
  ];
  return (
    <>
      <_OnbHead kicker="Step 4 · Risk profile" title="How much risk are you okay with?" sub="This seeds your guardrails. You can tune each number individually in settings." mobile={mobile} />
      <div style={{ display: "grid", gridTemplateColumns: mobile ? "1fr" : "repeat(3, 1fr)", gap: 12 }}>
        {profiles.map((p) => {
          const on = value === p.k;
          return (
            <button key={p.k} onClick={() => onChange(p.k)} style={{
              padding: mobile ? 18 : 22, borderRadius: 16, cursor: "pointer", textAlign: "left",
              background: on ? `${p.color}0a` : "rgba(255,255,255,0.02)",
              border: `1px solid ${on ? p.color + "66" : "rgba(255,255,255,0.06)"}`,
              boxShadow: on ? `0 0 0 3px ${p.color}22` : "none", transition: "all 150ms", position: "relative",
            }}>
              {p.pill && <div style={{ position: "absolute", top: 14, right: 14, padding: "3px 8px", borderRadius: 999, background: `${p.color}1a`, color: p.color, fontSize: 10, fontWeight: 700, fontFamily: "var(--u2-font-mono)", textTransform: "uppercase", letterSpacing: "0.1em" }}>{p.pill}</div>}
              <div style={{ width: 32, height: 32, borderRadius: 9, background: `${p.color}22`, display: "grid", placeItems: "center", color: p.color, marginBottom: 14 }}>
                <_AI name="Shield" size={15} strokeWidth={2} />
              </div>
              <h3 style={{ fontFamily: "var(--u2-font-display)", fontSize: 20, color: "#fff", fontWeight: 700, margin: "0 0 6px", letterSpacing: "-0.02em" }}>{p.n}</h3>
              <p style={{ color: "#94a3b8", fontSize: 13, lineHeight: 1.5, margin: "0 0 16px" }}>{p.s}</p>
              <div style={{ display: "flex", flexDirection: "column", gap: 6, paddingTop: 14, borderTop: "1px solid rgba(255,255,255,0.05)" }}>
                {[["Max drawdown", p.dd],["Leverage", p.lev],["Max position", p.size]].map(([k,v]) => (
                  <div key={k} style={{ display: "flex", justifyContent: "space-between", fontSize: 12 }}>
                    <span style={{ color: "#64748b" }}>{k}</span>
                    <span style={{ color: "#fff", fontFamily: "var(--u2-font-mono)", fontWeight: 600 }}>{v}</span>
                  </div>
                ))}
              </div>
            </button>
          );
        })}
      </div>
    </>
  );
}
