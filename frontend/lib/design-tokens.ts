/**
 * U2Algo Design Token System
 *
 * Merkezi renk, tipografi, aralık ve efekt tanımları.
 * CSS custom properties (globals.css) ile senkronize.
 * Tüm ui/ componentleri bu tokenları referans alır.
 */

// ── Renkler ──────────────────────────────────────────────
export const colors = {
  // Brand
  primary: "#06b6d4", // cyan-500
  primaryLight: "#22d3ee", // cyan-400 (hover)
  primaryDark: "#0891b2", // cyan-600
  primaryMuted: "rgba(6,182,212,0.1)",
  primaryBorder: "rgba(6,182,212,0.3)",

  secondary: "#3b82f6", // blue-500
  secondaryDark: "#2563eb", // blue-600

  accent: "#a855f7", // violet-500
  accentMuted: "rgba(168,85,247,0.1)",
  accentBorder: "rgba(168,85,247,0.3)",

  // Semantic / status
  success: "#34d399", // emerald-400
  successBg: "rgba(52,211,153,0.1)",
  danger: "#f87171", // red-400
  dangerBg: "rgba(248,113,113,0.1)",
  warning: "#fbbf24", // amber-400
  warningBg: "rgba(251,191,36,0.1)",
  info: "#22d3ee", // cyan-400

  // Trading
  long: "#34d399",
  short: "#f87171",

  // Surfaces (dark)
  surfaceBase: "#000000",
  surfaceRaised: "rgba(15,23,42,0.6)", // slate-900/60
  surfaceOverlay: "rgba(30,41,59,0.4)", // slate-800/40
  surfaceHover: "rgba(30,41,59,0.6)", // slate-800/60

  // Borders
  borderSubtle: "rgba(255,255,255,0.05)",
  borderDefault: "rgba(255,255,255,0.1)",
  borderHover: "rgba(255,255,255,0.2)",

  // Text
  textPrimary: "#f8fafc", // slate-50
  textSecondary: "#94a3b8", // slate-400
  textMuted: "#64748b", // slate-500

  // Light mode overrides
  light: {
    surfaceBase: "#f8fafc",
    surfaceRaised: "rgba(255,255,255,0.85)",
    surfaceOverlay: "rgba(255,255,255,0.6)",
    borderDefault: "rgba(0,0,0,0.08)",
    borderSubtle: "rgba(0,0,0,0.04)",
    textPrimary: "#0f172a",
    textSecondary: "#334155",
    textMuted: "#94a3b8",
    navBg: "rgba(255,255,255,0.9)",
  },
} as const;

// ── Tipografi ────────────────────────────────────────────
export const typography = {
  fontFamily: {
    sans: "var(--font-inter), system-ui, -apple-system, sans-serif",
    display: "var(--font-space), system-ui, sans-serif",
    mono: "ui-monospace, 'Cascadia Code', 'Fira Code', monospace",
  },
  fontSize: {
    xs: "0.75rem", // 12px
    sm: "0.875rem", // 14px
    base: "1rem", // 16px
    lg: "1.125rem", // 18px
    xl: "1.25rem", // 20px
    "2xl": "1.5rem", // 24px
    "3xl": "1.875rem", // 30px
    "4xl": "2.25rem", // 36px
    "5xl": "3rem", // 48px
    "6xl": "3.75rem", // 60px
    "7xl": "4.5rem", // 72px
  },
} as const;

// ── Aralık / Spacing ────────────────────────────────────
export const spacing = {
  px: "1px",
  0.5: "2px",
  1: "4px",
  1.5: "6px",
  2: "8px",
  3: "12px",
  4: "16px",
  5: "20px",
  6: "24px",
  8: "32px",
  10: "40px",
  12: "48px",
  16: "64px",
} as const;

// ── Border Radius ───────────────────────────────────────
export const radius = {
  sm: "6px",
  md: "8px",
  lg: "12px",
  xl: "16px",
  "2xl": "20px",
  full: "9999px",
} as const;

// ── Gölge / Efektler ────────────────────────────────────
export const effects = {
  glassBlur: "24px",
  glassBg: colors.surfaceRaised,
  glassBorder: colors.borderDefault,

  shadowGlow: `0 0 20px rgba(6,182,212,0.25)`,
  shadowLg: "0 25px 50px -12px rgba(0,0,0,0.25)",
  shadowSm: "0 1px 3px rgba(0,0,0,0.2)",
} as const;

// ── Animasyon ───────────────────────────────────────────
export const animation = {
  duration: {
    fast: "150ms",
    normal: "250ms",
    slow: "500ms",
  },
  easing: {
    default: "ease-out",
    spring: "cubic-bezier(0.34, 1.56, 0.64, 1)",
  },
} as const;
