/* ══════════════════════════════════════════════════════════════════
   Phase 2 · Playground app shell
   Tabs across 8 screens × viewport switcher (desktop / mobile / dual)
   ══════════════════════════════════════════════════════════════════ */
// expose a nav context so screens can cross-navigate without prop drilling
window.P2NavContext = React.createContext(() => {});

const P2_SCREENS = [
  { k: "features",  label: "01 · /features",        route: "/features",       Comp: () => <window.FeaturesPage mobile={false} /> },
  { k: "how",       label: "02 · /how-it-works",   route: "/how-it-works",   Comp: () => <window.HowItWorksPage mobile={false} /> },
  { k: "pricing",   label: "03 · /pricing",        route: "/pricing",        Comp: () => <window.PricingPage mobile={false} /> },
  { k: "demo",      label: "04 · /demo",           route: "/demo",           Comp: () => <window.DemoPage mobile={false} /> },
  { k: "auth",      label: "05 · /auth",           route: "/auth",           Comp: () => <window.AuthHybridPage mobile={false} /> },
  { k: "signin",    label: "06 · /auth/signin",    route: "/auth/signin",    Comp: () => <window.SignInPage mobile={false} /> },
  { k: "signup",    label: "07 · /auth/signup",    route: "/auth/signup",    Comp: () => <window.SignUpPage mobile={false} /> },
  { k: "onboarding",label: "08 · /onboarding",     route: "/onboarding",     Comp: () => <window.OnboardingPage mobile={false} /> },
];

const P2_MOBILE = {
  features:  () => <window.FeaturesPage mobile />,
  how:       () => <window.HowItWorksPage mobile />,
  pricing:   () => <window.PricingPage mobile />,
  demo:      () => <window.DemoPage mobile />,
  auth:      () => <window.AuthHybridPage mobile />,
  signin:    () => <window.SignInPage mobile />,
  signup:    () => <window.SignUpPage mobile />,
  onboarding:() => <window.OnboardingPage mobile />,
};

function P2App() {
  const [tab, setTab] = React.useState(() => {
    try { return localStorage.getItem("p2-tab") || "features"; } catch (e) { return "features"; }
  });
  const [vp, setVp] = React.useState(() => {
    try { return localStorage.getItem("p2-vp") || "desktop"; } catch (e) { return "desktop"; }
  });
  React.useEffect(() => { try { localStorage.setItem("p2-tab", tab); } catch (e) {} }, [tab]);
  React.useEffect(() => { try { localStorage.setItem("p2-vp", vp); } catch (e) {} }, [vp]);

  // Cross-page navigation (clicking nav links between screens)
  const handleNav = (target) => {
    const routeMap = {
      features: "features", how: "how", pricing: "pricing", demo: "demo",
      signin: "signin", signup: "signup", auth: "auth", onboarding: "onboarding",
      landing: "features", dashboard: "demo", // fallback
    };
    if (routeMap[target]) setTab(routeMap[target]);
  };

  const current = P2_SCREENS.find((s) => s.k === tab) || P2_SCREENS[0];
  const Mobile = P2_MOBILE[current.k];

  return (
    <window.P2NavContext.Provider value={handleNav}>
      <div className="p2-shell">
        <div className="p2-topbar">
          <div className="p2-brand">
            <div className="p2-brand-mark">u2</div>
            <span>u2Algo · Phase 2 — Conversion Funnel</span>
          </div>
          <div className="p2-tabs">
            {P2_SCREENS.map((s) => (
              <button key={s.k}
                className={"p2-tab" + (tab === s.k ? " active" : "")}
                onClick={() => setTab(s.k)}
                data-screen-label={s.label}>
                {s.label}
              </button>
            ))}
          </div>
          <div className="p2-seg">
            {["desktop", "mobile", "dual"].map((v) => (
              <button key={v} className={vp === v ? "on" : ""} onClick={() => setVp(v)}>{v}</button>
            ))}
          </div>
          <span className="p2-meta">{current.route}</span>
        </div>

        <div className={"p2-stage " + vp}>
          {vp !== "mobile" && (
            <div className="p2-dual-col">
              {vp === "dual" && <div className="p2-frame-label">Desktop · 1440px</div>}
              <div className="p2-frame-desktop" data-screen-label={current.label + " (desktop)"}>
                <current.Comp />
              </div>
            </div>
          )}
          {vp !== "desktop" && (
            <div className="p2-dual-col">
              {vp === "dual" && <div className="p2-frame-label">Mobile · 375px</div>}
              <div className="p2-frame-mobile" data-screen-label={current.label + " (mobile)"}>
                <window.MobileStatusBar />
                <div style={{ height: 812, overflow: "auto", background: "#000", position: "relative" }}>
                  <Mobile />
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </window.P2NavContext.Provider>
  );
}

// nav context already defined at top

const _p2root = ReactDOM.createRoot(document.getElementById("root"));
_p2root.render(<P2App />);
