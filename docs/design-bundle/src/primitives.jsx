/* ══════════════════════════════════════════════════════════════════
   u2Algo Primitive Components (30 components)
   ── dark-first, matches frontend/components/ui/* shadcn themed ──
   ══════════════════════════════════════════════════════════════════ */
const { useState, useEffect, useRef, useMemo, useCallback } = React;
const { Icon: _Icon, icons: _i } = window;

/* ─── tokens helper (inline styles) ───────────────────────────── */
const t = {
  cyan: "#00f0ff", green: "#00ff88", red: "#ff3366", yellow: "#ffaa00",
  blue: "#0080ff", indigo: "#6366f1", purple: "#a855f7",
  textPrimary: "#f8fafc", textSecondary: "#94a3b8", textMuted: "#64748b",
  cardBg: "rgba(255,255,255,0.03)",
  cardBorder: "rgba(255,255,255,0.06)",
  cardBorderHover: "rgba(255,255,255,0.12)",
};

/* ════════════════════════════════════════════════════════════════
   1. BUTTON  — 5 variants × 4 sizes
   ════════════════════════════════════════════════════════════════ */
function Button({
  variant = "primary", size = "md",
  leading, trailing, loading = false, disabled, glow = false,
  children, onClick, type = "button", className = "", style, full = false, ...rest
}) {
  const sizes = {
    xs: { padY: 6, padX: 10, fs: 12, gap: 6, radius: 6, icon: 12 },
    sm: { padY: 8, padX: 14, fs: 13, gap: 8, radius: 8, icon: 14 },
    md: { padY: 10, padX: 18, fs: 14, gap: 8, radius: 10, icon: 16 },
    lg: { padY: 14, padX: 24, fs: 16, gap: 10, radius: 12, icon: 18 },
  }[size];

  const variants = {
    primary: {
      background: "linear-gradient(90deg,#00f0ff 0%, #0080ff 100%)",
      color: "#001018",
      border: "1px solid transparent",
      fontWeight: 700,
    },
    secondary: {
      background: "rgba(255,255,255,0.04)",
      color: "#f8fafc",
      border: "1px solid rgba(255,255,255,0.12)",
      fontWeight: 600,
    },
    ghost: {
      background: "transparent",
      color: "#f8fafc",
      border: "1px solid transparent",
      fontWeight: 500,
    },
    danger: {
      background: "linear-gradient(90deg,#ff3366 0%, #b91c52 100%)",
      color: "#fff",
      border: "1px solid transparent",
      fontWeight: 700,
    },
    success: {
      background: "linear-gradient(90deg,#00ff88 0%, #00c46a 100%)",
      color: "#001a0e",
      border: "1px solid transparent",
      fontWeight: 700,
    },
  }[variant];

  const [hover, setHover] = useState(false);
  const [active, setActive] = useState(false);

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled || loading}
      onMouseEnter={() => setHover(true)} onMouseLeave={() => { setHover(false); setActive(false); }}
      onMouseDown={() => setActive(true)} onMouseUp={() => setActive(false)}
      className={className}
      style={{
        display: "inline-flex", alignItems: "center", justifyContent: "center",
        gap: sizes.gap,
        padding: `${sizes.padY}px ${sizes.padX}px`,
        fontSize: sizes.fs,
        borderRadius: sizes.radius,
        lineHeight: 1.2,
        whiteSpace: "nowrap",
        fontFamily: "var(--u2-font-sans)",
        letterSpacing: "-0.005em",
        cursor: disabled || loading ? "not-allowed" : "pointer",
        opacity: disabled ? 0.5 : 1,
        transform: active ? "scale(0.97)" : "scale(1)",
        transition: "all 200ms cubic-bezier(0.22,1,0.36,1)",
        filter: hover && !disabled ? "brightness(1.08)" : "none",
        boxShadow: glow && variant === "primary"
          ? (hover ? "0 0 30px rgba(0,240,255,0.45)" : "0 0 20px rgba(0,240,255,0.28)")
          : (hover && variant !== "ghost" ? "0 8px 20px -8px rgba(0,0,0,0.5)" : "none"),
        width: full ? "100%" : "auto",
        ...variants,
        ...style,
      }}
      {...rest}
    >
      {loading
        ? <span style={{ width: sizes.icon, height: sizes.icon, border: "2px solid currentColor", borderRightColor: "transparent", borderRadius: 999, animation: "spin 0.7s linear infinite" }} />
        : leading && <_Icon name={leading} size={sizes.icon} strokeWidth={variant==="primary" || variant==="danger" || variant==="success" ? 2.25 : 1.75} />}
      {children}
      {trailing && !loading && <_Icon name={trailing} size={sizes.icon} strokeWidth={variant==="primary" || variant==="danger" || variant==="success" ? 2.25 : 1.75} />}
    </button>
  );
}

/* ════════════════════════════════════════════════════════════════
   2. ICON BUTTON
   ════════════════════════════════════════════════════════════════ */
function IconButton({ name, size = "md", variant = "ghost", label, onClick, active = false, ...rest }) {
  const dims = { xs: 24, sm: 28, md: 32, lg: 40 }[size];
  const iconSize = { xs: 12, sm: 14, md: 16, lg: 20 }[size];
  const [hover, setHover] = useState(false);
  const bg = variant === "primary"
    ? (hover ? "rgba(0,240,255,0.14)" : "rgba(0,240,255,0.08)")
    : active
      ? "rgba(255,255,255,0.08)"
      : hover ? "rgba(255,255,255,0.06)" : "transparent";
  const color = variant === "primary" ? t.cyan : (active ? "#fff" : t.textSecondary);
  return (
    <button
      aria-label={label} onClick={onClick}
      onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}
      style={{
        width: dims, height: dims, display: "grid", placeItems: "center",
        background: bg, color, border: "1px solid " + (variant === "primary" ? "rgba(0,240,255,0.2)" : "transparent"),
        borderRadius: 8, cursor: "pointer",
        transition: "all 150ms",
      }}
      {...rest}
    >
      <_Icon name={name} size={iconSize} />
    </button>
  );
}

/* ════════════════════════════════════════════════════════════════
   3. LINK
   ════════════════════════════════════════════════════════════════ */
function AppLink({ children, href = "#", variant = "default", external = false, ...rest }) {
  const [hover, setHover] = useState(false);
  const styles = {
    default: { color: hover ? t.cyan : t.textSecondary },
    accent: { color: hover ? "#fff" : t.cyan, textShadow: hover ? "0 0 12px rgba(0,240,255,0.5)" : "none" },
    subtle: { color: hover ? "#fff" : t.textMuted },
  }[variant];
  return (
    <a href={href} onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}
       style={{ display: "inline-flex", alignItems: "center", gap: 4, transition: "color 150ms", textDecoration: "none", ...styles }} {...rest}>
      {children}
      {external && <_Icon name="ArrowUpRight" size={12} />}
    </a>
  );
}

/* ════════════════════════════════════════════════════════════════
   4. BADGE — 6 status variants
   ════════════════════════════════════════════════════════════════ */
function Badge({ status = "neutral", icon, children, size = "sm", solid = false }) {
  const map = {
    neutral: { fg: t.textSecondary, bg: "rgba(148,163,184,0.12)", border: "rgba(148,163,184,0.25)" },
    info:    { fg: t.cyan,          bg: "rgba(0,240,255,0.10)",   border: "rgba(0,240,255,0.30)" },
    success: { fg: t.green,         bg: "rgba(0,255,136,0.10)",   border: "rgba(0,255,136,0.30)" },
    danger:  { fg: t.red,           bg: "rgba(255,51,102,0.10)",  border: "rgba(255,51,102,0.30)" },
    warning: { fg: t.yellow,        bg: "rgba(255,170,0,0.10)",   border: "rgba(255,170,0,0.30)" },
    accent:  { fg: t.purple,        bg: "rgba(168,85,247,0.10)",  border: "rgba(168,85,247,0.30)" },
  }[status];
  const dims = {
    xs: { padY: 2, padX: 6, fs: 10, icon: 10 },
    sm: { padY: 3, padX: 8, fs: 11, icon: 11 },
    md: { padY: 4, padX: 10, fs: 12, icon: 13 },
  }[size];
  return (
    <span style={{
      display: "inline-flex", alignItems: "center", gap: 4,
      padding: `${dims.padY}px ${dims.padX}px`,
      background: solid ? map.fg : map.bg,
      color: solid ? "#0a0a1a" : map.fg,
      border: solid ? "1px solid transparent" : `1px solid ${map.border}`,
      borderRadius: 999,
      fontSize: dims.fs, fontWeight: 600, lineHeight: 1,
      fontFamily: "var(--u2-font-sans)",
      letterSpacing: "0.01em",
      textTransform: "uppercase",
    }}>
      {icon && <_Icon name={icon} size={dims.icon} strokeWidth={2.25} />}
      {children}
    </span>
  );
}

/* ════════════════════════════════════════════════════════════════
   5. CHIP — softer, selectable
   ════════════════════════════════════════════════════════════════ */
function Chip({ selected = false, onClick, children, leading, trailing, onRemove }) {
  return (
    <button
      onClick={onClick}
      style={{
        display: "inline-flex", alignItems: "center", gap: 6,
        padding: "6px 12px", background: selected ? "rgba(0,240,255,0.10)" : "rgba(255,255,255,0.04)",
        border: `1px solid ${selected ? "rgba(0,240,255,0.35)" : "rgba(255,255,255,0.10)"}`,
        borderRadius: 999, cursor: "pointer", fontSize: 13,
        color: selected ? t.cyan : t.textSecondary, fontWeight: 500, transition: "all 150ms",
      }}>
      {leading && <_Icon name={leading} size={13} />}
      {children}
      {trailing && <_Icon name={trailing} size={13} />}
      {onRemove && (
        <span onClick={(e)=>{e.stopPropagation(); onRemove();}} style={{opacity:0.6, marginLeft: 2}}>
          <_Icon name="X" size={12} />
        </span>
      )}
    </button>
  );
}

/* ════════════════════════════════════════════════════════════════
   6. PILL — small colored label
   ════════════════════════════════════════════════════════════════ */
function Pill({ color = t.cyan, children, dot = true }) {
  return (
    <span style={{
      display: "inline-flex", alignItems: "center", gap: 6,
      padding: "3px 10px", borderRadius: 999,
      background: `${color}15`, border: `1px solid ${color}33`,
      color, fontSize: 11, fontWeight: 600, letterSpacing: "0.04em",
      textTransform: "uppercase", lineHeight: 1.4,
    }}>
      {dot && <span style={{ width: 5, height: 5, borderRadius: 999, background: color, boxShadow: `0 0 8px ${color}` }} />}
      {children}
    </span>
  );
}

/* ════════════════════════════════════════════════════════════════
   7. TEXTINPUT
   ════════════════════════════════════════════════════════════════ */
function TextInput({ label, hint, error, leading, trailing, value, onChange, placeholder, type = "text", size = "md", disabled, style }) {
  const [focus, setFocus] = useState(false);
  const h = { sm: 32, md: 40, lg: 48 }[size];
  return (
    <label style={{ display: "block", ...style }}>
      {label && <div style={{ fontSize: 12, fontWeight: 500, color: t.textSecondary, marginBottom: 6, fontFamily: "var(--u2-font-sans)" }}>{label}</div>}
      <div style={{
        display: "flex", alignItems: "center", gap: 8,
        height: h, padding: "0 12px",
        background: "rgba(255,255,255,0.03)",
        border: `1px solid ${error ? t.red : focus ? "rgba(0,240,255,0.5)" : "rgba(255,255,255,0.10)"}`,
        borderRadius: 10,
        boxShadow: focus ? "0 0 0 3px rgba(0,240,255,0.12)" : "none",
        transition: "all 150ms", opacity: disabled ? 0.5 : 1,
      }}>
        {leading && <_Icon name={leading} size={15} style={{ color: focus ? t.cyan : t.textMuted }} />}
        <input
          type={type} value={value ?? ""} onChange={onChange} placeholder={placeholder} disabled={disabled}
          onFocus={() => setFocus(true)} onBlur={() => setFocus(false)}
          style={{
            flex: 1, background: "transparent", border: 0, outline: 0,
            color: "#fff", fontSize: 14, fontFamily: "var(--u2-font-sans)",
          }}
        />
        {trailing && <_Icon name={trailing} size={15} style={{ color: t.textMuted }} />}
      </div>
      {(hint || error) && <div style={{ fontSize: 11, marginTop: 6, color: error ? t.red : t.textMuted }}>{error || hint}</div>}
    </label>
  );
}

/* ════════════════════════════════════════════════════════════════
   8. NUMERIC INPUT — with +/- steppers, tabular nums
   ════════════════════════════════════════════════════════════════ */
function NumericInput({ label, value = 0, onChange, step = 1, min, max, suffix, prefix, size = "md" }) {
  const commit = (v) => { if (min != null) v = Math.max(min, v); if (max != null) v = Math.min(max, v); onChange?.(v); };
  const h = { sm: 32, md: 40, lg: 48 }[size];
  return (
    <label style={{ display: "block" }}>
      {label && <div style={{ fontSize: 12, fontWeight: 500, color: t.textSecondary, marginBottom: 6 }}>{label}</div>}
      <div style={{
        display: "flex", alignItems: "stretch",
        height: h, background: "rgba(255,255,255,0.03)",
        border: "1px solid rgba(255,255,255,0.10)", borderRadius: 10,
      }}>
        <button onClick={() => commit(value - step)} aria-label="Decrement"
          style={{ width: 36, border: 0, background: "transparent", color: t.textSecondary, cursor: "pointer", borderRight: "1px solid rgba(255,255,255,0.06)" }}>
          <_Icon name="Minus" size={14} />
        </button>
        <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", gap: 4, fontFamily: "var(--u2-font-mono)", fontVariantNumeric: "tabular-nums", color: "#fff", fontSize: 14 }}>
          {prefix && <span style={{ color: t.textMuted }}>{prefix}</span>}
          <input type="number" value={value} onChange={(e) => commit(Number(e.target.value || 0))}
            style={{ width: 80, textAlign: "center", background: "transparent", border: 0, outline: 0, color: "#fff", fontFamily: "var(--u2-font-mono)", fontVariantNumeric: "tabular-nums", fontSize: 14 }} />
          {suffix && <span style={{ color: t.textMuted }}>{suffix}</span>}
        </div>
        <button onClick={() => commit(value + step)} aria-label="Increment"
          style={{ width: 36, border: 0, background: "transparent", color: t.textSecondary, cursor: "pointer", borderLeft: "1px solid rgba(255,255,255,0.06)" }}>
          <_Icon name="Plus" size={14} />
        </button>
      </div>
    </label>
  );
}

/* ════════════════════════════════════════════════════════════════
   9. SELECT
   ════════════════════════════════════════════════════════════════ */
function Select({ label, value, onChange, options = [], placeholder = "Select…", size = "md", style }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return;
    const fn = (e) => { if (!ref.current?.contains(e.target)) setOpen(false); };
    document.addEventListener("mousedown", fn); return () => document.removeEventListener("mousedown", fn);
  }, [open]);
  const h = { sm: 32, md: 40, lg: 48 }[size];
  const selected = options.find((o) => o.value === value);
  return (
    <div ref={ref} style={{ position: "relative", ...style }}>
      {label && <div style={{ fontSize: 12, fontWeight: 500, color: t.textSecondary, marginBottom: 6 }}>{label}</div>}
      <button onClick={() => setOpen((v) => !v)} style={{
        width: "100%", display: "flex", alignItems: "center", justifyContent: "space-between",
        height: h, padding: "0 12px",
        background: "rgba(255,255,255,0.03)", border: `1px solid ${open ? "rgba(0,240,255,0.5)" : "rgba(255,255,255,0.10)"}`,
        borderRadius: 10, color: selected ? "#fff" : t.textMuted, cursor: "pointer", fontSize: 14, fontFamily: "var(--u2-font-sans)",
      }}>
        <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
          {selected?.icon && <_Icon name={selected.icon} size={14} />}
          {selected?.label || placeholder}
        </span>
        <_Icon name="ChevronDown" size={14} style={{ transform: open ? "rotate(180deg)" : "none", transition: "transform 150ms" }} />
      </button>
      {open && (
        <div style={{
          position: "absolute", top: "calc(100% + 6px)", left: 0, right: 0,
          background: "rgba(15,23,42,0.95)", backdropFilter: "blur(20px)",
          border: "1px solid rgba(255,255,255,0.10)", borderRadius: 10, padding: 4,
          boxShadow: "0 20px 40px -12px rgba(0,0,0,0.6)",
          zIndex: 20, animation: "fade-in 150ms ease-out",
        }}>
          {options.map((o) => (
            <button key={o.value} onClick={() => { onChange?.(o.value); setOpen(false); }}
              style={{
                width: "100%", display: "flex", alignItems: "center", gap: 8,
                padding: "8px 10px", borderRadius: 7, background: o.value === value ? "rgba(0,240,255,0.08)" : "transparent",
                border: 0, color: o.value === value ? t.cyan : "#fff", cursor: "pointer", fontSize: 13, textAlign: "left",
              }}>
              {o.icon && <_Icon name={o.icon} size={14} />}
              <span style={{ flex: 1 }}>{o.label}</span>
              {o.value === value && <_Icon name="Check" size={13} />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/* ════════════════════════════════════════════════════════════════
   10. COMBOBOX — select + search
   ════════════════════════════════════════════════════════════════ */
function Combobox({ label, value, onChange, options = [], placeholder = "Search…" }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return;
    const fn = (e) => { if (!ref.current?.contains(e.target)) setOpen(false); };
    document.addEventListener("mousedown", fn); return () => document.removeEventListener("mousedown", fn);
  }, [open]);
  const filtered = options.filter((o) => o.label.toLowerCase().includes(q.toLowerCase()));
  const selected = options.find((o) => o.value === value);
  return (
    <div ref={ref} style={{ position: "relative" }}>
      {label && <div style={{ fontSize: 12, fontWeight: 500, color: t.textSecondary, marginBottom: 6 }}>{label}</div>}
      <button onClick={() => setOpen(true)} style={{
        width: "100%", display: "flex", alignItems: "center", gap: 8,
        height: 40, padding: "0 12px",
        background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.10)", borderRadius: 10,
        color: selected ? "#fff" : t.textMuted, cursor: "pointer", fontSize: 14,
      }}>
        <_Icon name="Search" size={14} style={{ color: t.textMuted }} />
        {selected?.label || placeholder}
      </button>
      {open && (
        <div style={{
          position: "absolute", top: "calc(100% + 6px)", left: 0, right: 0,
          background: "rgba(15,23,42,0.95)", backdropFilter: "blur(20px)",
          border: "1px solid rgba(255,255,255,0.10)", borderRadius: 10, padding: 4,
          boxShadow: "0 20px 40px -12px rgba(0,0,0,0.6)", zIndex: 20,
        }}>
          <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder={placeholder}
            style={{ width: "100%", padding: "8px 10px", background: "rgba(255,255,255,0.04)", border: 0, borderRadius: 7, color: "#fff", outline: 0, fontSize: 13, marginBottom: 4 }} />
          <div style={{ maxHeight: 220, overflowY: "auto" }}>
            {filtered.map((o) => (
              <button key={o.value} onClick={() => { onChange?.(o.value); setOpen(false); setQ(""); }}
                style={{ width: "100%", display: "flex", gap: 8, padding: "8px 10px", borderRadius: 7, background: "transparent", border: 0, color: "#fff", cursor: "pointer", fontSize: 13, textAlign: "left", alignItems: "center" }}>
                {o.icon && <_Icon name={o.icon} size={14} />}
                {o.label}
              </button>
            ))}
            {filtered.length === 0 && <div style={{ padding: 10, color: t.textMuted, fontSize: 12 }}>No results</div>}
          </div>
        </div>
      )}
    </div>
  );
}

/* ════════════════════════════════════════════════════════════════
   11. SLIDER
   ════════════════════════════════════════════════════════════════ */
function Slider({ value = 0, onChange, min = 0, max = 100, step = 1, color = t.cyan, marks, label, suffix }) {
  const pct = ((value - min) / (max - min)) * 100;
  return (
    <div>
      {label && (
        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
          <span style={{ fontSize: 12, color: t.textSecondary }}>{label}</span>
          <span style={{ fontSize: 12, fontFamily: "var(--u2-font-mono)", color: "#fff" }}>{value}{suffix}</span>
        </div>
      )}
      <div style={{ position: "relative", height: 24, display: "flex", alignItems: "center" }}>
        <div style={{ position: "absolute", left: 0, right: 0, height: 4, background: "rgba(255,255,255,0.08)", borderRadius: 4 }} />
        <div style={{ position: "absolute", left: 0, width: `${pct}%`, height: 4, background: `linear-gradient(90deg, ${color}, ${color}cc)`, borderRadius: 4, boxShadow: `0 0 12px ${color}66` }} />
        <input type="range" value={value} onChange={(e) => onChange?.(Number(e.target.value))} min={min} max={max} step={step}
          style={{ position: "absolute", inset: 0, opacity: 0, cursor: "pointer", width: "100%", height: "100%" }} />
        <div style={{
          position: "absolute", left: `calc(${pct}% - 9px)`, width: 18, height: 18, borderRadius: 9,
          background: "#fff", border: `3px solid ${color}`, boxShadow: `0 0 12px ${color}99`,
          pointerEvents: "none",
        }} />
      </div>
      {marks && (
        <div style={{ display: "flex", justifyContent: "space-between", marginTop: 6, fontSize: 10, color: t.textMuted, fontFamily: "var(--u2-font-mono)" }}>
          {marks.map((m) => <span key={m}>{m}</span>)}
        </div>
      )}
    </div>
  );
}

/* ════════════════════════════════════════════════════════════════
   12. SWITCH
   ════════════════════════════════════════════════════════════════ */
function Switch({ checked = false, onChange, size = "md", label, disabled }) {
  const dims = { sm: { w: 28, h: 16, k: 12 }, md: { w: 36, h: 20, k: 16 }, lg: { w: 44, h: 24, k: 20 } }[size];
  return (
    <label style={{ display: "inline-flex", alignItems: "center", gap: 10, cursor: disabled ? "not-allowed" : "pointer", opacity: disabled ? 0.5 : 1 }}>
      <span style={{
        width: dims.w, height: dims.h, borderRadius: 999,
        background: checked ? "linear-gradient(90deg,#00f0ff,#0080ff)" : "rgba(255,255,255,0.10)",
        position: "relative", transition: "all 200ms cubic-bezier(0.22,1,0.36,1)",
        boxShadow: checked ? "0 0 12px rgba(0,240,255,0.4)" : "inset 0 0 0 1px rgba(255,255,255,0.08)",
        flexShrink: 0,
      }}>
        <span style={{
          position: "absolute", top: 2, left: checked ? dims.w - dims.k - 2 : 2,
          width: dims.k, height: dims.k, borderRadius: 999, background: "#fff",
          transition: "left 200ms cubic-bezier(0.22,1,0.36,1)",
          boxShadow: "0 2px 4px rgba(0,0,0,0.3)",
        }} />
        <input type="checkbox" checked={checked} onChange={(e) => onChange?.(e.target.checked)} disabled={disabled}
          style={{ position: "absolute", inset: 0, opacity: 0, cursor: disabled ? "not-allowed" : "pointer" }} />
      </span>
      {label && <span style={{ fontSize: 13, color: t.textSecondary }}>{label}</span>}
    </label>
  );
}

/* ════════════════════════════════════════════════════════════════
   13. CHECKBOX
   ════════════════════════════════════════════════════════════════ */
function Checkbox({ checked = false, onChange, label, disabled }) {
  return (
    <label style={{ display: "inline-flex", alignItems: "center", gap: 10, cursor: disabled ? "not-allowed" : "pointer", opacity: disabled ? 0.5 : 1 }}>
      <span style={{
        width: 18, height: 18, borderRadius: 5,
        background: checked ? "linear-gradient(135deg,#00f0ff,#0080ff)" : "rgba(255,255,255,0.04)",
        border: `1.5px solid ${checked ? "transparent" : "rgba(255,255,255,0.20)"}`,
        display: "grid", placeItems: "center", transition: "all 150ms",
        boxShadow: checked ? "0 0 8px rgba(0,240,255,0.4)" : "none",
      }}>
        {checked && <_Icon name="Check" size={12} strokeWidth={3} style={{ color: "#001018" }} />}
        <input type="checkbox" checked={checked} onChange={(e) => onChange?.(e.target.checked)}
          style={{ position: "absolute", opacity: 0, pointerEvents: "none" }} />
      </span>
      {label && <span style={{ fontSize: 13, color: t.textSecondary }}>{label}</span>}
    </label>
  );
}

/* ════════════════════════════════════════════════════════════════
   14. RADIO
   ════════════════════════════════════════════════════════════════ */
function Radio({ checked, onChange, label, name }) {
  return (
    <label style={{ display: "inline-flex", alignItems: "center", gap: 10, cursor: "pointer" }}>
      <span style={{
        width: 18, height: 18, borderRadius: 999,
        background: "rgba(255,255,255,0.04)",
        border: `1.5px solid ${checked ? t.cyan : "rgba(255,255,255,0.20)"}`,
        display: "grid", placeItems: "center",
      }}>
        {checked && <span style={{ width: 8, height: 8, borderRadius: 999, background: t.cyan, boxShadow: `0 0 6px ${t.cyan}` }} />}
        <input type="radio" checked={checked} name={name} onChange={onChange}
          style={{ position: "absolute", opacity: 0 }} />
      </span>
      {label && <span style={{ fontSize: 13, color: t.textSecondary }}>{label}</span>}
    </label>
  );
}

/* ════════════════════════════════════════════════════════════════
   15. DATE RANGE (compact)
   ════════════════════════════════════════════════════════════════ */
function DateRange({ value = ["2025-01-01", "2025-04-21"], onChange, presets = ["24h","7d","30d","90d","YTD","All"], active = "30d" }) {
  return (
    <div style={{ display: "inline-flex", alignItems: "center", gap: 0, padding: 4, borderRadius: 10,
      background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 6, padding: "4px 10px", borderRight: "1px solid rgba(255,255,255,0.06)", color: t.textSecondary, fontSize: 12 }}>
        <_Icon name="CalendarDays" size={13} />
        <span style={{ fontFamily: "var(--u2-font-mono)" }}>{value[0]} → {value[1]}</span>
      </div>
      {presets.map((p) => (
        <button key={p} style={{
          padding: "4px 10px", border: 0, background: p === active ? "rgba(0,240,255,0.12)" : "transparent",
          color: p === active ? t.cyan : t.textSecondary, borderRadius: 6, fontSize: 11, fontWeight: 600, cursor: "pointer",
        }}>{p}</button>
      ))}
    </div>
  );
}

/* ════════════════════════════════════════════════════════════════
   16. TOAST (inline demo variant)
   ════════════════════════════════════════════════════════════════ */
function Toast({ status = "info", title, description, onClose }) {
  const map = {
    info:    { icon: "Info",         color: t.cyan  },
    success: { icon: "CheckCircle2", color: t.green },
    warning: { icon: "AlertTriangle",color: t.yellow },
    danger:  { icon: "AlertCircle",  color: t.red   },
  }[status];
  return (
    <div style={{
      display: "flex", alignItems: "flex-start", gap: 12,
      padding: 14, borderRadius: 12,
      background: "rgba(15,23,42,0.85)", backdropFilter: "blur(20px)",
      border: `1px solid ${map.color}33`,
      boxShadow: `0 20px 40px -12px rgba(0,0,0,0.5), 0 0 0 1px ${map.color}11 inset`,
      minWidth: 300, maxWidth: 420,
    }}>
      <div style={{ width: 28, height: 28, borderRadius: 8, background: `${map.color}22`, display: "grid", placeItems: "center", color: map.color, flexShrink: 0 }}>
        <_Icon name={map.icon} size={15} strokeWidth={2.25} />
      </div>
      <div style={{ flex: 1 }}>
        <div style={{ fontSize: 13, fontWeight: 600, color: "#fff" }}>{title}</div>
        {description && <div style={{ fontSize: 12, color: t.textSecondary, marginTop: 2 }}>{description}</div>}
      </div>
      {onClose && <button onClick={onClose} style={{ background: "transparent", border: 0, color: t.textMuted, cursor: "pointer" }}><_Icon name="X" size={14}/></button>}
    </div>
  );
}

/* ════════════════════════════════════════════════════════════════
   17. BANNER (full-width notice)
   ════════════════════════════════════════════════════════════════ */
function Banner({ status = "info", icon, title, description, action, dismissible, onDismiss }) {
  const map = {
    info:    { color: t.cyan },
    success: { color: t.green },
    warning: { color: t.yellow },
    danger:  { color: t.red },
  }[status];
  return (
    <div style={{
      display: "flex", alignItems: "center", gap: 14,
      padding: "12px 16px", borderRadius: 12,
      background: `linear-gradient(90deg, ${map.color}18, ${map.color}08 40%, transparent)`,
      border: `1px solid ${map.color}33`,
    }}>
      {icon && <_Icon name={icon} size={18} style={{ color: map.color }} />}
      <div style={{ flex: 1 }}>
        <div style={{ fontSize: 13, fontWeight: 600, color: "#fff" }}>{title}</div>
        {description && <div style={{ fontSize: 12, color: t.textSecondary, marginTop: 2 }}>{description}</div>}
      </div>
      {action}
      {dismissible && <IconButton name="X" size="sm" onClick={onDismiss} label="Dismiss" />}
    </div>
  );
}

/* ════════════════════════════════════════════════════════════════
   18. MODAL
   ════════════════════════════════════════════════════════════════ */
function Modal({ open, onClose, title, children, footer, size = "md" }) {
  if (!open) return null;
  const maxW = { sm: 400, md: 560, lg: 760, xl: 980 }[size];
  return (
    <div style={{
      position: "fixed", inset: 0, zIndex: 100, display: "grid", placeItems: "center",
      background: "rgba(0,0,0,0.7)", backdropFilter: "blur(6px)", animation: "fade-in 200ms ease-out",
    }} onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} style={{
        width: "90vw", maxWidth: maxW,
        background: "rgba(15,23,42,0.95)", backdropFilter: "blur(24px)",
        border: "1px solid rgba(255,255,255,0.10)", borderRadius: 16,
        boxShadow: "0 40px 80px -20px rgba(0,0,0,0.8)",
        overflow: "hidden", animation: "stagger-in 250ms cubic-bezier(0.22,1,0.36,1)",
      }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "16px 20px", borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
          <div style={{ fontFamily: "var(--u2-font-display)", fontWeight: 600, color: "#fff", fontSize: 16 }}>{title}</div>
          <IconButton name="X" onClick={onClose} label="Close" />
        </div>
        <div style={{ padding: 20 }}>{children}</div>
        {footer && <div style={{ padding: "14px 20px", borderTop: "1px solid rgba(255,255,255,0.06)", display: "flex", justifyContent: "flex-end", gap: 8 }}>{footer}</div>}
      </div>
    </div>
  );
}

/* ════════════════════════════════════════════════════════════════
   19. DRAWER
   ════════════════════════════════════════════════════════════════ */
function Drawer({ open, onClose, side = "right", title, children, width = 420 }) {
  if (!open) return null;
  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 100, background: "rgba(0,0,0,0.55)", backdropFilter: "blur(4px)" }} onClick={onClose}>
      <aside onClick={(e) => e.stopPropagation()} style={{
        position: "absolute", top: 0, bottom: 0, [side]: 0, width,
        background: "rgba(10,10,26,0.97)", backdropFilter: "blur(20px)",
        borderLeft: side === "right" ? "1px solid rgba(255,255,255,0.08)" : 0,
        borderRight: side === "left" ? "1px solid rgba(255,255,255,0.08)" : 0,
        display: "flex", flexDirection: "column",
        animation: `${side === "right" ? "slide-in-right" : "slide-in-left"} 300ms cubic-bezier(0.22,1,0.36,1)`,
      }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "16px 20px", borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
          <div style={{ fontFamily: "var(--u2-font-display)", fontWeight: 600, color: "#fff", fontSize: 16 }}>{title}</div>
          <IconButton name="X" onClick={onClose} label="Close" />
        </div>
        <div style={{ padding: 20, overflowY: "auto", flex: 1 }}>{children}</div>
      </aside>
    </div>
  );
}

/* ════════════════════════════════════════════════════════════════
   20. TOOLTIP
   ════════════════════════════════════════════════════════════════ */
function Tooltip({ content, side = "top", children }) {
  const [show, setShow] = useState(false);
  const pos = { top: { bottom: "calc(100% + 8px)", left: "50%", transform: "translateX(-50%)" },
                bottom: { top: "calc(100% + 8px)", left: "50%", transform: "translateX(-50%)" },
                left: { right: "calc(100% + 8px)", top: "50%", transform: "translateY(-50%)" },
                right: { left: "calc(100% + 8px)", top: "50%", transform: "translateY(-50%)" } }[side];
  return (
    <span style={{ position: "relative", display: "inline-flex" }}
          onMouseEnter={() => setShow(true)} onMouseLeave={() => setShow(false)}>
      {children}
      {show && (
        <span style={{
          position: "absolute", ...pos,
          padding: "6px 10px", background: "rgba(15,23,42,0.95)", border: "1px solid rgba(255,255,255,0.10)",
          borderRadius: 6, color: "#fff", fontSize: 12, whiteSpace: "nowrap", zIndex: 50,
          boxShadow: "0 8px 16px -4px rgba(0,0,0,0.5)", animation: "fade-in 120ms",
        }}>{content}</span>
      )}
    </span>
  );
}

/* ════════════════════════════════════════════════════════════════
   21. POPOVER
   ════════════════════════════════════════════════════════════════ */
function Popover({ open, onClose, trigger, children, side = "bottom" }) {
  const [isOpen, setIsOpen] = useState(open ?? false);
  const ref = useRef(null);
  useEffect(() => { if (open != null) setIsOpen(open); }, [open]);
  useEffect(() => {
    if (!isOpen) return;
    const fn = (e) => { if (!ref.current?.contains(e.target)) { setIsOpen(false); onClose?.(); } };
    document.addEventListener("mousedown", fn); return () => document.removeEventListener("mousedown", fn);
  }, [isOpen]);
  return (
    <span ref={ref} style={{ position: "relative", display: "inline-flex" }}>
      <span onClick={() => setIsOpen((v) => !v)}>{trigger}</span>
      {isOpen && (
        <div style={{
          position: "absolute", top: side === "bottom" ? "calc(100% + 8px)" : "auto",
          bottom: side === "top" ? "calc(100% + 8px)" : "auto", left: 0, zIndex: 60,
          minWidth: 220, background: "rgba(15,23,42,0.95)", backdropFilter: "blur(20px)",
          border: "1px solid rgba(255,255,255,0.10)", borderRadius: 12, padding: 12,
          boxShadow: "0 20px 40px -8px rgba(0,0,0,0.6)", animation: "fade-in 120ms",
        }}>{children}</div>
      )}
    </span>
  );
}

/* ════════════════════════════════════════════════════════════════
   22. PROGRESS BAR
   ════════════════════════════════════════════════════════════════ */
function ProgressBar({ value = 0, max = 100, color = t.cyan, label, height = 6, showValue = false, striped = false }) {
  const pct = Math.max(0, Math.min(100, (value / max) * 100));
  return (
    <div>
      {(label || showValue) && (
        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6, fontSize: 11 }}>
          {label && <span style={{ color: t.textSecondary }}>{label}</span>}
          {showValue && <span style={{ color: "#fff", fontFamily: "var(--u2-font-mono)" }}>{pct.toFixed(0)}%</span>}
        </div>
      )}
      <div style={{ height, background: "rgba(255,255,255,0.06)", borderRadius: height, overflow: "hidden" }}>
        <div style={{
          width: `${pct}%`, height: "100%",
          background: striped
            ? `repeating-linear-gradient(45deg, ${color}, ${color} 8px, ${color}aa 8px, ${color}aa 16px)`
            : `linear-gradient(90deg, ${color}, ${color}cc)`,
          boxShadow: `0 0 8px ${color}88`,
          transition: "width 600ms cubic-bezier(0.22,1,0.36,1)",
        }} />
      </div>
    </div>
  );
}

/* ════════════════════════════════════════════════════════════════
   23. SKELETON
   ════════════════════════════════════════════════════════════════ */
function Skeleton({ w = "100%", h = 14, r = 4, style }) {
  return <div className="skeleton-shimmer" style={{ width: w, height: h, borderRadius: r, ...style }} />;
}

/* ════════════════════════════════════════════════════════════════
   24. SPINNER
   ════════════════════════════════════════════════════════════════ */
function Spinner({ size = 16, color = t.cyan }) {
  return (
    <span style={{ display: "inline-block", width: size, height: size,
      border: `2px solid ${color}22`, borderTopColor: color, borderRadius: "50%",
      animation: "spin 0.7s linear infinite" }} />
  );
}

/* ════════════════════════════════════════════════════════════════
   25. CARD
   ════════════════════════════════════════════════════════════════ */
function Card({ title, subtitle, actions, children, padding = 20, glow = false, accent, style, noBorder }) {
  return (
    <div style={{
      background: t.cardBg, backdropFilter: "blur(16px)",
      border: noBorder ? 0 : `1px solid ${t.cardBorder}`,
      borderRadius: 16, overflow: "hidden",
      boxShadow: glow ? `0 0 20px ${accent || t.cyan}22, 0 10px 30px -10px rgba(0,0,0,0.5)` : "0 1px 2px rgba(0,0,0,0.3)",
      transition: "all 300ms",
      ...style,
    }}>
      {(title || actions) && (
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: `16px ${padding}px 8px` }}>
          <div>
            {title && <div style={{ fontSize: 14, fontWeight: 600, color: "#fff", fontFamily: "var(--u2-font-display)", letterSpacing: "-0.01em" }}>{title}</div>}
            {subtitle && <div style={{ fontSize: 12, color: t.textMuted, marginTop: 2 }}>{subtitle}</div>}
          </div>
          {actions}
        </div>
      )}
      <div style={{ padding: (title || actions) ? `8px ${padding}px ${padding}px` : padding }}>{children}</div>
    </div>
  );
}

/* ════════════════════════════════════════════════════════════════
   26. STAT CARD (with sparkline)
   ════════════════════════════════════════════════════════════════ */
function Sparkline({ data, color = t.cyan, width = 80, height = 24, fill = true }) {
  const min = Math.min(...data), max = Math.max(...data);
  const range = max - min || 1;
  const pts = data.map((v, i) => [i / (data.length - 1) * width, height - ((v - min) / range) * height]);
  const d = pts.map((p, i) => `${i === 0 ? "M" : "L"}${p[0]},${p[1]}`).join(" ");
  const fillD = d + ` L${width},${height} L0,${height} Z`;
  return (
    <svg width={width} height={height} style={{ overflow: "visible" }}>
      <defs>
        <linearGradient id={`sl-${color.replace("#","")}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.25" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      {fill && <path d={fillD} fill={`url(#sl-${color.replace("#","")})`} />}
      <path d={d} fill="none" stroke={color} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function StatCard({ label, value, delta, icon, spark, sparkColor, prefix, suffix, compact = false }) {
  const positive = delta != null && delta >= 0;
  const deltaColor = positive ? t.green : t.red;
  return (
    <div style={{
      padding: compact ? 14 : 18, borderRadius: 14,
      background: t.cardBg, border: `1px solid ${t.cardBorder}`,
      display: "flex", flexDirection: "column", gap: 8,
    }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, color: t.textMuted, fontSize: 11, fontFamily: "var(--u2-font-mono)", textTransform: "uppercase", letterSpacing: "0.08em" }}>
          {icon && <_Icon name={icon} size={13} />}{label}
        </div>
        {delta != null && (
          <span style={{ display: "inline-flex", alignItems: "center", gap: 2, color: deltaColor, fontSize: 11, fontFamily: "var(--u2-font-mono)", fontWeight: 600 }}>
            <_Icon name={positive ? "TrendingUp" : "TrendingDown"} size={11} />
            {positive ? "+" : ""}{delta}%
          </span>
        )}
      </div>
      <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between" }}>
        <div style={{ fontSize: compact ? 22 : 28, fontFamily: "var(--u2-font-mono)", fontVariantNumeric: "tabular-nums", color: "#fff", fontWeight: 600, letterSpacing: "-0.02em" }}>
          {prefix}{value}{suffix}
        </div>
        {spark && <Sparkline data={spark} color={sparkColor || (positive ? t.green : t.red)} width={compact ? 60 : 80} height={compact ? 20 : 24} />}
      </div>
    </div>
  );
}

/* ════════════════════════════════════════════════════════════════
   27. TABLE
   ════════════════════════════════════════════════════════════════ */
function Table({ columns, rows, dense = false, striped = false, stickyHeader = false, onRowClick }) {
  return (
    <div style={{ overflowX: "auto", borderRadius: 12, border: "1px solid rgba(255,255,255,0.06)", background: "rgba(255,255,255,0.02)" }}>
      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
        <thead style={{ position: stickyHeader ? "sticky" : "static", top: 0, background: "rgba(15,23,42,0.95)", backdropFilter: "blur(8px)" }}>
          <tr>
            {columns.map((c) => (
              <th key={c.key} style={{
                textAlign: c.align || "left",
                padding: `${dense ? 8 : 12}px 14px`,
                color: t.textMuted, fontWeight: 500, fontSize: 11,
                textTransform: "uppercase", letterSpacing: "0.08em",
                fontFamily: "var(--u2-font-mono)",
                borderBottom: "1px solid rgba(255,255,255,0.06)",
                width: c.width,
              }}>{c.label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} onClick={() => onRowClick?.(r)} style={{
              background: striped && i % 2 === 1 ? "rgba(255,255,255,0.015)" : "transparent",
              cursor: onRowClick ? "pointer" : "default",
              transition: "background 100ms",
            }}
            onMouseEnter={(e) => { if (onRowClick) e.currentTarget.style.background = "rgba(0,240,255,0.04)"; }}
            onMouseLeave={(e) => { if (onRowClick) e.currentTarget.style.background = striped && i % 2 === 1 ? "rgba(255,255,255,0.015)" : "transparent"; }}
            >
              {columns.map((c) => (
                <td key={c.key} style={{
                  padding: `${dense ? 8 : 12}px 14px`,
                  textAlign: c.align || "left",
                  color: "#fff",
                  borderBottom: i === rows.length - 1 ? 0 : "1px solid rgba(255,255,255,0.04)",
                  fontFamily: c.mono ? "var(--u2-font-mono)" : "var(--u2-font-sans)",
                  fontVariantNumeric: c.mono ? "tabular-nums" : "normal",
                }}>
                  {c.render ? c.render(r) : r[c.key]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ════════════════════════════════════════════════════════════════
   28. KPI TILE — large, single metric focus
   ════════════════════════════════════════════════════════════════ */
function KpiTile({ label, value, delta, spark, sparkColor = t.cyan, prefix, suffix }) {
  const positive = delta != null && delta >= 0;
  return (
    <div style={{ position: "relative", padding: 24, borderRadius: 16, background: t.cardBg, border: `1px solid ${t.cardBorder}`, overflow: "hidden" }}>
      {spark && (
        <svg style={{ position: "absolute", inset: 0, width: "100%", height: "100%", opacity: 0.35 }}>
          <Sparkline data={spark} color={sparkColor} width={400} height={140} />
        </svg>
      )}
      <div style={{ position: "relative" }}>
        <div style={{ color: t.textMuted, fontSize: 12, fontFamily: "var(--u2-font-mono)", textTransform: "uppercase", letterSpacing: "0.1em" }}>{label}</div>
        <div style={{ marginTop: 8, fontSize: 40, fontFamily: "var(--u2-font-mono)", fontVariantNumeric: "tabular-nums", color: "#fff", fontWeight: 500, letterSpacing: "-0.03em", lineHeight: 1 }}>
          {prefix}{value}{suffix}
        </div>
        {delta != null && (
          <div style={{ marginTop: 6, display: "inline-flex", alignItems: "center", gap: 4, color: positive ? t.green : t.red, fontSize: 12, fontFamily: "var(--u2-font-mono)", fontWeight: 600 }}>
            <_Icon name={positive ? "ArrowUpRight" : "ArrowDownRight"} size={12} />
            {positive ? "+" : ""}{delta}% vs 7d
          </div>
        )}
      </div>
    </div>
  );
}

/* ════════════════════════════════════════════════════════════════
   29. EMPTY STATE
   ════════════════════════════════════════════════════════════════ */
function EmptyState({ icon = "Search", title, description, action }) {
  return (
    <div style={{ textAlign: "center", padding: 40, borderRadius: 16, background: t.cardBg, border: `1px dashed ${t.cardBorder}` }}>
      <div style={{ width: 48, height: 48, borderRadius: 14, background: "rgba(0,240,255,0.08)", display: "inline-grid", placeItems: "center", color: t.cyan, marginBottom: 14 }}>
        <_Icon name={icon} size={22} strokeWidth={1.5} />
      </div>
      <div style={{ fontSize: 15, fontWeight: 600, color: "#fff", fontFamily: "var(--u2-font-display)" }}>{title}</div>
      {description && <div style={{ fontSize: 13, color: t.textSecondary, marginTop: 6, maxWidth: 380, margin: "6px auto 0" }}>{description}</div>}
      {action && <div style={{ marginTop: 16 }}>{action}</div>}
    </div>
  );
}

/* ════════════════════════════════════════════════════════════════
   30. AVATAR
   ════════════════════════════════════════════════════════════════ */
function Avatar({ name = "U", size = 32, color = t.cyan, src, online }) {
  return (
    <span style={{ position: "relative", display: "inline-flex" }}>
      <span style={{
        width: size, height: size, borderRadius: 999,
        background: src ? "transparent" : `linear-gradient(135deg, ${color} 0%, ${color}88 100%)`,
        display: "grid", placeItems: "center", color: "#001018", fontWeight: 700,
        fontSize: size * 0.4, fontFamily: "var(--u2-font-display)",
        overflow: "hidden", border: "1px solid rgba(255,255,255,0.08)",
      }}>
        {src ? <img src={src} alt={name} style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : name.slice(0, 2).toUpperCase()}
      </span>
      {online != null && (
        <span style={{
          position: "absolute", bottom: 0, right: 0,
          width: size * 0.3, height: size * 0.3, borderRadius: 999,
          background: online ? t.green : t.textMuted,
          border: "2px solid #0a0a1a",
        }} />
      )}
    </span>
  );
}

/* ════════════════════════════════════════════════════════════════
   31. TAG
   ════════════════════════════════════════════════════════════════ */
function Tag({ color = t.cyan, children }) {
  return <span style={{
    display: "inline-flex", alignItems: "center",
    padding: "2px 6px", fontSize: 10, fontWeight: 600,
    background: `${color}14`, color, borderRadius: 4,
    fontFamily: "var(--u2-font-mono)", textTransform: "uppercase", letterSpacing: "0.05em",
    border: `1px solid ${color}22`,
  }}>{children}</span>;
}

/* ════════════════════════════════════════════════════════════════
   32. TABS
   ════════════════════════════════════════════════════════════════ */
function Tabs({ tabs, value, onChange, variant = "underline" }) {
  if (variant === "segmented") {
    return (
      <div style={{ display: "inline-flex", padding: 4, background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.06)", borderRadius: 10 }}>
        {tabs.map((t) => (
          <button key={t.value} onClick={() => onChange(t.value)} style={{
            padding: "6px 14px", border: 0, borderRadius: 7,
            background: value === t.value ? "rgba(0,240,255,0.12)" : "transparent",
            color: value === t.value ? "#00f0ff" : "#94a3b8",
            fontSize: 12, fontWeight: 600, cursor: "pointer", transition: "all 150ms",
          }}>{t.label}</button>
        ))}
      </div>
    );
  }
  return (
    <div style={{ display: "flex", gap: 2, borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
      {tabs.map((tab) => (
        <button key={tab.value} onClick={() => onChange(tab.value)} style={{
          padding: "10px 16px", border: 0, background: "transparent",
          color: value === tab.value ? "#fff" : "#94a3b8",
          fontSize: 13, fontWeight: 500, cursor: "pointer", position: "relative",
          display: "inline-flex", alignItems: "center", gap: 6,
        }}>
          {tab.icon && <_Icon name={tab.icon} size={13} />}
          {tab.label}
          {tab.count != null && <span style={{ fontSize: 10, padding: "1px 6px", borderRadius: 999, background: "rgba(255,255,255,0.08)", color: "#fff", fontFamily: "var(--u2-font-mono)" }}>{tab.count}</span>}
          {value === tab.value && (
            <span style={{ position: "absolute", left: 12, right: 12, bottom: -1, height: 2, background: "#00f0ff", borderRadius: 2, boxShadow: "0 0 8px rgba(0,240,255,0.6)" }} />
          )}
        </button>
      ))}
    </div>
  );
}

/* ════════════════════════════════════════════════════════════════
   33. BREADCRUMB
   ════════════════════════════════════════════════════════════════ */
function Breadcrumb({ items }) {
  return (
    <nav style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12 }}>
      {items.map((it, i) => (
        <React.Fragment key={i}>
          <span style={{ color: i === items.length - 1 ? "#fff" : "#94a3b8", fontWeight: i === items.length - 1 ? 600 : 400 }}>{it}</span>
          {i < items.length - 1 && <_Icon name="ChevronRight" size={12} style={{ color: "#475569" }} />}
        </React.Fragment>
      ))}
    </nav>
  );
}

/* ════════════════════════════════════════════════════════════════
   34. PAGINATION
   ════════════════════════════════════════════════════════════════ */
function Pagination({ total, page, onChange, pageSize = 10 }) {
  const pages = Math.ceil(total / pageSize);
  const nums = [];
  for (let i = 1; i <= pages; i++) {
    if (i === 1 || i === pages || Math.abs(i - page) <= 1) nums.push(i);
    else if (nums[nums.length - 1] !== "…") nums.push("…");
  }
  const btn = { width: 30, height: 30, display: "grid", placeItems: "center", borderRadius: 7, border: 0, cursor: "pointer", fontSize: 12, fontFamily: "var(--u2-font-mono)" };
  return (
    <div style={{ display: "inline-flex", gap: 4, alignItems: "center" }}>
      <button onClick={() => onChange(Math.max(1, page - 1))} style={{ ...btn, background: "rgba(255,255,255,0.04)", color: "#94a3b8" }}><_Icon name="ChevronLeft" size={14} /></button>
      {nums.map((n, i) => (
        <button key={i} disabled={n === "…"} onClick={() => n !== "…" && onChange(n)}
          style={{ ...btn, background: n === page ? "rgba(0,240,255,0.12)" : "rgba(255,255,255,0.04)", color: n === page ? "#00f0ff" : "#fff" }}>{n}</button>
      ))}
      <button onClick={() => onChange(Math.min(pages, page + 1))} style={{ ...btn, background: "rgba(255,255,255,0.04)", color: "#94a3b8" }}><_Icon name="ChevronRight" size={14} /></button>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════════
   Phase 2.5 · Harvested primitives (10)
   API rule: match Phase 1 — `value`/`onChange`, tokens from var(--u2-*),
   no new icons beyond lucide registry, no token edits.
   ══════════════════════════════════════════════════════════════════ */

/* SegmentedToggle ─ pill-style 2-4 option switch */
function SegmentedToggle({ options = [], value, onChange, size = "md", variant = "bordered" }) {
  const pad = size === "sm" ? "6px 10px" : size === "lg" ? "11px 18px" : "9px 14px";
  const fs = size === "sm" ? 12 : size === "lg" ? 14 : 13;
  const bg = variant === "ghost" ? "transparent" : "rgba(255,255,255,0.03)";
  const bd = variant === "ghost" ? "transparent" : "1px solid rgba(255,255,255,0.06)";
  return (
    <div role="tablist" style={{
      display: "grid", gridTemplateColumns: `repeat(${options.length}, 1fr)`,
      padding: 3, borderRadius: 10, background: bg, border: bd, gap: 2,
    }}>
      {options.map((o) => {
        const on = value === o.value;
        return (
          <button key={o.value} role="tab" aria-selected={on} onClick={() => onChange && onChange(o.value)} style={{
            padding: pad, border: 0, cursor: "pointer",
            background: on ? "rgba(0,240,255,0.1)" : "transparent",
            color: on ? "#00f0ff" : "#94a3b8",
            fontSize: fs, fontWeight: 600, borderRadius: 8,
            fontFamily: "var(--u2-font-sans)",
            display: "flex", alignItems: "center", justifyContent: "center", gap: 6,
            transition: "all 150ms var(--u2-ease-standard)",
          }}>
            {o.icon && <_Icon name={o.icon} size={fs + 1} />}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/* OAuthButtonRow ─ canonical provider row */
const OAUTH_PROVIDER_MAP = {
  google:   { label: "Google",   icon: "Globe" },
  github:   { label: "GitHub",   icon: "GitBranch" },
  passkey:  { label: "Passkey",  icon: "Fingerprint" },
  apple:    { label: "Apple",    icon: "Apple" },
  discord:  { label: "Discord",  icon: "MessageCircle" },
};
function OAuthButtonRow({ providers = ["google", "github", "passkey"], onProvider }) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: `repeat(${providers.length}, 1fr)`, gap: 8 }}>
      {providers.map((p) => {
        const meta = OAUTH_PROVIDER_MAP[p] || { label: p, icon: "LogIn" };
        return (
          <button key={p} onClick={() => onProvider && onProvider(p)} style={{
            display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
            padding: "11px 10px", borderRadius: 10,
            background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)",
            color: "#f8fafc", fontSize: 13, fontWeight: 500, cursor: "pointer",
            fontFamily: "var(--u2-font-sans)", transition: "all 150ms",
          }}>
            <_Icon name={meta.icon} size={15} />
            <span>{meta.label}</span>
          </button>
        );
      })}
    </div>
  );
}

/* PasswordStrengthMeter ─ 4-segment bar + label */
function PasswordStrengthMeter({ value = "", score }) {
  const s = React.useMemo(() => {
    if (score != null) return Math.max(0, Math.min(4, score));
    if (!value) return 0;
    let x = 0;
    if (value.length >= 8) x++;
    if (value.length >= 12) x++;
    if (/[A-Z]/.test(value)) x++;
    if (/[0-9]/.test(value)) x++;
    if (/[^A-Za-z0-9]/.test(value)) x++;
    return Math.min(x, 4);
  }, [value, score]);
  const labels = ["Too short", "Weak", "Okay", "Strong", "Strong"];
  const colors = ["#475569", "#ff3366", "#ffaa00", "#00ff88", "#00ff88"];
  const label = value ? labels[s] : "—";
  const color = colors[s];
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
      <div style={{ flex: 1, height: 4, borderRadius: 2, background: "rgba(255,255,255,0.04)", display: "flex", gap: 2 }}>
        {[0, 1, 2, 3].map((i) => (
          <div key={i} style={{ flex: 1, background: i < s ? color : "transparent", borderRadius: 2, transition: "background 200ms" }} />
        ))}
      </div>
      <span style={{ fontFamily: "var(--u2-font-mono)", fontSize: 11, color, minWidth: 70, textAlign: "right" }}>{label}</span>
    </div>
  );
}

/* FaqAccordion ─ expandable Q&A list with optional JSON-LD */
function FaqAccordion({ items = [], singleOpen = true, seo }) {
  const [open, setOpen] = React.useState(() => (singleOpen ? new Set([0]) : new Set([0])));
  const toggle = (i) => {
    setOpen((prev) => {
      const next = new Set(singleOpen ? [] : prev);
      if (prev.has(i)) next.delete(i); else next.add(i);
      return next;
    });
  };
  const jsonLd = seo ? {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((f) => ({
      "@type": "Question", name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  } : null;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      {seo && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />}
      {items.map((f, i) => {
        const on = open.has(i);
        return (
          <div key={i} style={{ borderRadius: 12, background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.06)", overflow: "hidden" }}>
            <button onClick={() => toggle(i)} aria-expanded={on} style={{
              width: "100%", padding: "18px 22px", background: "transparent", border: 0, textAlign: "left",
              display: "flex", alignItems: "center", gap: 14, cursor: "pointer", color: "#fff", fontSize: 15, fontWeight: 500,
              fontFamily: "var(--u2-font-sans)",
            }}>
              <span style={{ flex: 1 }}>{f.q}</span>
              <_Icon name={on ? "Minus" : "Plus"} size={16} style={{ color: "#00f0ff" }} />
            </button>
            {on && <div style={{ padding: "0 22px 20px", color: "#94a3b8", fontSize: 14, lineHeight: 1.65, maxWidth: 640 }}>{f.a}</div>}
          </div>
        );
      })}
    </div>
  );
}

/* ComparisonTable ─ features × tiers with responsive collapse */
function ComparisonTable({ rows = [], tiers = [], highlightTier }) {
  const [mobile, setMobile] = React.useState(() => typeof window !== "undefined" && window.innerWidth < 720);
  React.useEffect(() => {
    const on = () => setMobile(window.innerWidth < 720);
    window.addEventListener("resize", on); return () => window.removeEventListener("resize", on);
  }, []);

  if (mobile) {
    // per-tier collapse
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        {tiers.map((t, ti) => (
          <div key={t} style={{ borderRadius: 12, border: `1px solid ${t === highlightTier ? "rgba(0,240,255,0.3)" : "rgba(255,255,255,0.06)"}`, padding: 16 }}>
            <div style={{ fontFamily: "var(--u2-font-display)", fontSize: 16, color: t === highlightTier ? "#00f0ff" : "#fff", fontWeight: 700, marginBottom: 10 }}>{t}</div>
            {rows.map((r, i) => (
              <div key={i} style={{ display: "flex", justifyContent: "space-between", padding: "7px 0", fontSize: 12, borderTop: i > 0 ? "1px solid rgba(255,255,255,0.04)" : "none" }}>
                <span style={{ color: "#94a3b8" }}>{r.label}</span>
                <span style={{ color: r.values[ti] === "—" ? "#475569" : "#fff", fontFamily: "var(--u2-font-mono)" }}>{r.values[ti]}</span>
              </div>
            ))}
          </div>
        ))}
      </div>
    );
  }

  const cols = `1.4fr ${tiers.map(() => "1fr").join(" ")}`;
  const hlIdx = tiers.indexOf(highlightTier);
  return (
    <div style={{ borderRadius: 16, overflow: "hidden", border: "1px solid rgba(255,255,255,0.06)" }}>
      <div style={{ display: "grid", gridTemplateColumns: cols, padding: "14px 22px", background: "rgba(255,255,255,0.025)", borderBottom: "1px solid rgba(255,255,255,0.05)", fontFamily: "var(--u2-font-mono)", fontSize: 11, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.12em" }}>
        <span>Feature</span>
        {tiers.map((t, i) => <span key={t} style={{ color: i === hlIdx ? "#00f0ff" : "#fff", fontWeight: i === hlIdx ? 700 : 500 }}>{t}</span>)}
      </div>
      {rows.map((r, i) => (
        <div key={i} style={{
          display: "grid", gridTemplateColumns: cols,
          padding: "14px 22px", fontSize: 13, alignItems: "center",
          background: i % 2 ? "rgba(255,255,255,0.015)" : "transparent",
          borderBottom: i < rows.length - 1 ? "1px solid rgba(255,255,255,0.04)" : "none",
        }}>
          <span style={{ color: "#94a3b8" }}>{r.label}</span>
          {r.values.map((v, j) => (
            <span key={j} style={{
              color: v === "—" ? "#475569" : (j === hlIdx ? "#00f0ff" : "#fff"),
              fontFamily: "var(--u2-font-mono)", fontWeight: j === hlIdx ? 600 : 400,
            }}>{v}</span>
          ))}
        </div>
      ))}
    </div>
  );
}

/* ValueCard ─ icon + eyebrow + title + body, two variants */
function ValueCard({ icon, title, body, tag, variant = "outline", onClick }) {
  const glow = variant === "glow";
  return (
    <article onClick={onClick} style={{
      padding: 24, borderRadius: 16, cursor: onClick ? "pointer" : "default",
      background: glow ? "linear-gradient(135deg, rgba(0,240,255,0.06), rgba(10,10,26,0.2) 70%)" : "rgba(255,255,255,0.02)",
      border: `1px solid ${glow ? "rgba(0,240,255,0.2)" : "rgba(255,255,255,0.06)"}`,
      position: "relative", overflow: "hidden",
      display: "flex", flexDirection: "column", gap: 12,
      transition: "all 200ms var(--u2-ease-standard)",
    }}>
      {glow && <div aria-hidden style={{ position: "absolute", top: 0, right: 0, width: 120, height: 120, background: "radial-gradient(circle at top right, rgba(0,240,255,0.1), transparent 70%)", pointerEvents: "none" }} />}
      <div style={{ display: "flex", alignItems: "center", gap: 10, position: "relative" }}>
        {icon && (
          <div style={{
            width: 40, height: 40, borderRadius: 11,
            background: "rgba(0,240,255,0.08)", border: "1px solid rgba(0,240,255,0.2)",
            display: "grid", placeItems: "center", color: "#00f0ff",
          }}>
            <_Icon name={icon} size={18} strokeWidth={1.75} />
          </div>
        )}
        {tag && <span style={{ fontFamily: "var(--u2-font-mono)", fontSize: 10, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.14em" }}>{tag}</span>}
      </div>
      <h3 style={{ fontFamily: "var(--u2-font-display)", fontSize: 22, color: "#fff", fontWeight: 600, margin: 0, letterSpacing: "-0.02em" }}>{title}</h3>
      {body && <p style={{ color: "#94a3b8", fontSize: 14, lineHeight: 1.6, margin: 0 }}>{body}</p>}
    </article>
  );
}

/* SocialProofStats ─ 3-4 big numbers with optional count-up */
function SocialProofStats({ stats = [], animate = false, columns }) {
  const cols = columns || stats.length;
  return (
    <div style={{ display: "grid", gridTemplateColumns: `repeat(${cols}, 1fr)`, gap: 24 }}>
      {stats.map((s, i) => <_StatCell key={s.k} s={s} animate={animate} delay={i * 120} />)}
    </div>
  );
}
function _StatCell({ s, animate, delay }) {
  const [shown, setShown] = React.useState(!animate);
  const ref = React.useRef(null);
  React.useEffect(() => {
    if (!animate) return;
    const o = new IntersectionObserver((ents) => {
      ents.forEach((e) => { if (e.isIntersecting) { setTimeout(() => setShown(true), delay); o.disconnect(); } });
    }, { threshold: 0.3 });
    if (ref.current) o.observe(ref.current);
    return () => o.disconnect();
  }, [animate, delay]);
  return (
    <div ref={ref} style={{ opacity: shown ? 1 : 0, transform: shown ? "translateY(0)" : "translateY(8px)", transition: "all 500ms var(--u2-ease-out-expo)" }}>
      <div style={{ fontFamily: "var(--u2-font-display)", fontSize: 44, color: "#fff", fontWeight: 700, letterSpacing: "-0.03em", fontVariantNumeric: "tabular-nums" }}>{s.v}</div>
      <div style={{ color: "#94a3b8", fontSize: 13, marginTop: 4 }}>{s.k}</div>
      {s.sub && <div style={{ color: "#64748b", fontSize: 11, fontFamily: "var(--u2-font-mono)", marginTop: 2 }}>{s.sub}</div>}
    </div>
  );
}

/* WizardProgress ─ step-of-n + gradient bar + labels */
function WizardProgress({ step = 0, total = 1, labels = [], onStepClick }) {
  const pct = ((step + 1) / total) * 100;
  return (
    <div style={{ width: "100%" }}>
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
        <span style={{ color: "#94a3b8", fontSize: 11, fontFamily: "var(--u2-font-mono)", textTransform: "uppercase", letterSpacing: "0.12em" }}>Step {step + 1} of {total}</span>
        {labels[step] && <span style={{ color: "#00f0ff", fontSize: 11, fontFamily: "var(--u2-font-mono)" }}>{labels[step]}</span>}
      </div>
      <div style={{ height: 3, borderRadius: 2, background: "rgba(255,255,255,0.05)", overflow: "hidden" }}>
        <div style={{ width: `${pct}%`, height: "100%", background: "linear-gradient(90deg,#00f0ff,#a855f7)", transition: "width 300ms cubic-bezier(0.22, 1, 0.36, 1)" }} />
      </div>
      {onStepClick && (
        <div style={{ display: "flex", gap: 4, marginTop: 10 }}>
          {labels.map((l, i) => (
            <button key={i} onClick={() => onStepClick(i)} disabled={i > step} style={{
              flex: 1, padding: "4px 8px", borderRadius: 4, border: 0, cursor: i <= step ? "pointer" : "default",
              background: i === step ? "rgba(0,240,255,0.12)" : i < step ? "rgba(0,255,136,0.08)" : "rgba(255,255,255,0.03)",
              color: i === step ? "#00f0ff" : i < step ? "#00ff88" : "#475569",
              fontFamily: "var(--u2-font-mono)", fontSize: 10, textTransform: "uppercase", letterSpacing: "0.1em",
            }}>{l}</button>
          ))}
        </div>
      )}
    </div>
  );
}

/* WizardShell ─ topbar + body + sticky footer with canAdvance guard */
function WizardShell({ steps = [], initialStep = 0, onFinish, onExit, headerLeft, brandSlot }) {
  const [step, setStep] = React.useState(initialStep);
  const cur = steps[step];
  const canAdvance = cur && cur.validate ? cur.validate() : true;
  const advance = () => {
    if (step < steps.length - 1) setStep(step + 1);
    else onFinish && onFinish();
  };
  const back = () => {
    if (step > 0) setStep(step - 1);
    else onExit && onExit();
  };
  return (
    <div style={{ minHeight: "100vh", background: "#000", color: "#f8fafc", position: "relative" }}>
      <div style={{ padding: "24px 48px", borderBottom: "1px solid rgba(255,255,255,0.05)", display: "flex", alignItems: "center", gap: 20, position: "relative", zIndex: 2 }}>
        {brandSlot}
        <div style={{ flex: 1, maxWidth: 600, marginLeft: 32 }}>
          <WizardProgress step={step} total={steps.length} labels={steps.map((s) => s.label)} />
        </div>
        {headerLeft}
      </div>
      <div style={{ padding: "64px 48px 120px", position: "relative", zIndex: 2 }}>
        <div style={{ maxWidth: 900, margin: "0 auto" }}>
          {cur && cur.Component && <cur.Component />}
        </div>
      </div>
      <div style={{
        position: "fixed", left: 0, right: 0, bottom: 0, zIndex: 20,
        padding: "18px 48px",
        background: "rgba(5,5,14,0.85)", backdropFilter: "blur(20px)", WebkitBackdropFilter: "blur(20px)",
        borderTop: "1px solid rgba(255,255,255,0.06)",
        display: "flex", alignItems: "center", gap: 14,
      }}>
        <button onClick={back} style={{
          padding: "10px 18px", border: 0, background: "transparent", color: "#94a3b8",
          fontSize: 13, cursor: "pointer", display: "flex", alignItems: "center", gap: 6, fontFamily: "var(--u2-font-sans)",
        }}>
          <_Icon name="ArrowLeft" size={14} />{step > 0 ? "Back" : "Exit"}
        </button>
        <div style={{ flex: 1 }} />
        <span style={{ color: "#64748b", fontSize: 12, fontFamily: "var(--u2-font-mono)" }}>{step + 1} / {steps.length}</span>
        <Button variant="primary" size="md" trailing={step === steps.length - 1 ? "CheckCircle2" : "ArrowRight"} onClick={advance} disabled={!canAdvance}>
          {step === steps.length - 1 ? "Finish" : "Continue"}
        </Button>
      </div>
    </div>
  );
}

/* ScrollyReveal ─ intersection-observer entrance */
function ScrollyReveal({ children, direction = "up", threshold = 0.2, delay = 0, as: As = "div", style = {} }) {
  const ref = React.useRef(null);
  const [shown, setShown] = React.useState(false);
  const reduce = typeof window !== "undefined" && window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  React.useEffect(() => {
    if (reduce) { setShown(true); return; }
    const o = new IntersectionObserver((ents) => {
      ents.forEach((e) => { if (e.isIntersecting) { setTimeout(() => setShown(true), delay); o.disconnect(); } });
    }, { threshold });
    if (ref.current) o.observe(ref.current);
    return () => o.disconnect();
  }, [threshold, delay, reduce]);
  const offsets = { up: "translateY(24px)", down: "translateY(-24px)", left: "translateX(24px)", right: "translateX(-24px)" };
  return (
    <As ref={ref} style={{
      opacity: shown ? 1 : 0,
      transform: shown ? "none" : (offsets[direction] || offsets.up),
      transition: "opacity 600ms var(--u2-ease-out-expo), transform 600ms var(--u2-ease-out-expo)",
      ...style,
    }}>{children}</As>
  );
}

/* ─── export everything to window ─────────────────────────────── */
Object.assign(window, {
  Button, IconButton, AppLink, Badge, Chip, Pill,
  TextInput, NumericInput, Select, Combobox, Slider, Switch, Checkbox, Radio, DateRange,
  Toast, Banner, Modal, Drawer, Tooltip, Popover, ProgressBar, Skeleton, Spinner,
  Card, StatCard, Sparkline, Table, KpiTile, EmptyState, Avatar, Tag,
  Tabs, Breadcrumb, Pagination,
  // Phase 2.5 harvest
  SegmentedToggle, OAuthButtonRow, PasswordStrengthMeter, FaqAccordion,
  ComparisonTable, ValueCard, SocialProofStats, WizardProgress, WizardShell, ScrollyReveal,
  u2tokens: t,
});

// also global keyframes used above
(() => {
  const id = "u2-primitives-inline-keyframes";
  if (document.getElementById(id)) return;
  const s = document.createElement("style"); s.id = id;
  s.textContent = `
    @keyframes spin { to { transform: rotate(360deg); } }
    @keyframes slide-in-right { from { transform: translateX(100%); } to { transform: translateX(0); } }
    @keyframes slide-in-left { from { transform: translateX(-100%); } to { transform: translateX(0); } }
  `;
  document.head.appendChild(s);
})();
