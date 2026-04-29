/* ══════════════════════════════════════════════════════════════════
   App shell — tabbed navigator across the design system tour
   ══════════════════════════════════════════════════════════════════ */
const _TABS = [
  { k: "system",     label: "Design System",      page: () => <window.SystemPage /> },
  { k: "primitives", label: "30+ Primitives",     page: () => <window.PrimitivesPage /> },
  { k: "crypto",     label: "14 Crypto Components", page: () => <window.CryptoPage /> },
  { k: "landing",    label: "Flagship · Landing", page: () => <window.LandingPage /> },
  { k: "dashboard",  label: "Flagship · Dashboard", page: () => <window.DashboardPage /> },
  { k: "bot",        label: "Flagship · Bot Cockpit", page: () => <window.BotPage /> },
];

const _FULL_BLEED = new Set(["landing", "dashboard", "bot"]);

function App() {
  const [tab, setTab] = React.useState(() => {
    try { return localStorage.getItem("u2-tab") || "system"; } catch (e) { return "system"; }
  });
  React.useEffect(() => {
    try { localStorage.setItem("u2-tab", tab); } catch (e) {}
  }, [tab]);

  const full = _FULL_BLEED.has(tab);
  const current = _TABS.find((t) => t.k === tab) || _TABS[0];

  return (
    <div className="pg-shell" style={full ? { background: "#000" } : {
      background: "var(--u2-bg-hero)", minHeight: "100vh",
    }}>
      <div className="pg-topbar">
        <div className="pg-brand">
          <div className="pg-brand-mark">u2</div>
          <span>u2Algo · Design System</span>
        </div>
        <div className="pg-tabs" data-screen-label={`tab-${tab}`}>
          {_TABS.map((t) => (
            <button key={t.k}
              className={"pg-tab" + (tab === t.k ? " active" : "")}
              onClick={() => setTab(t.k)}>
              {t.label}
            </button>
          ))}
        </div>
        <span className="pg-meta">v1.0 · Phase 1</span>
      </div>
      <div data-screen-label={current.label}>
        {current.page()}
      </div>
    </div>
  );
}

/* mount */
const _root = ReactDOM.createRoot(document.getElementById("root"));
_root.render(<App />);
