"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { signIn, signUp, validate2FA, validateBackupCode } from "@/lib/auth";
import TwoFactorInput from "@/components/TwoFactorInput";
import { useI18n } from "@/lib/i18n/context";
import { LOCALES, LOCALE_FLAGS, LOCALE_NAMES, type Locale } from "@/lib/i18n/locales";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { signUpSchema, signInSchema } from "@/lib/schemas";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function AuthClient() {
  const router = useRouter();
  const { t, locale, setLocale } = useI18n();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [selectedLang, setSelectedLang] = useState<Locale>(locale);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [touched, setTouched] = useState({ name: false, email: false, password: false });
  const [needs2FA, setNeeds2FA] = useState(false);
  const [tempToken, setTempToken] = useState("");
  const [twoFAError, setTwoFAError] = useState("");

  const emailOk = EMAIL_RE.test(email.trim());
  const pwLenOk = password.length >= 12 && password.length <= 128;
  const pwLowerOk = /[a-z]/.test(password);
  const pwUpperOk = /[A-Z]/.test(password);
  const pwDigitOk = /\d/.test(password);
  const pwSymbolOk = /[^A-Za-z0-9]/.test(password);
  const passwordOk =
    mode === "signin"
      ? password.length > 0
      : pwLenOk && pwLowerOk && pwUpperOk && pwDigitOk && pwSymbolOk;
  const nameOk = mode === "signin" ? true : name.trim().length >= 2;
  const canSubmit = emailOk && passwordOk && nameOk && !loading;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTouched({ name: true, email: true, password: true });

    // Validate with Zod schema
    const schema = mode === "signin" ? signInSchema : signUpSchema;
    const payload = mode === "signin"
      ? { email: email.trim(), password }
      : { email: email.trim(), password, displayName: name.trim() || undefined };
    const result = schema.safeParse(payload);
    if (!result.success) {
      setError(result.error.issues[0]?.message || "Validation failed");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      if (mode === "signin") {
        const signInResult = await signIn(email.trim(), password);
        if ("requires2FA" in signInResult && signInResult.requires2FA) {
          setNeeds2FA(true);
          setTempToken(signInResult.tempToken);
          setLoading(false);
          return;
        }
      } else {
        await signUp(email.trim(), password, name.trim(), selectedLang);
        setLocale(selectedLang);
      }
      router.push("/indicators");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex" style={{ backgroundColor: "var(--u2-surface-base)" }}>
      {/* Left panel */}
      <div className="hidden lg:flex lg:w-1/2 relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-[#0d1117] via-[#0d1117] to-cyan-900/20" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,_var(--tw-gradient-stops))] from-[#00f0ff]/10 via-transparent to-transparent" />

        <div
          className="absolute inset-0 opacity-[0.02]"
          style={{
            backgroundImage: `url("data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%23ffffff' fill-opacity='1'%3E%3Cpath d='M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E")`,
          }}
        />

        <div className="relative z-10 flex flex-col justify-center px-12 xl:px-20">
          <Link href="/" className="flex items-center gap-3 mb-12">
            <Image
              src="/brand/logo-mark.svg"
              alt="U2Algo"
              width={48}
              height={48}
              className="w-12 h-12 rounded-lg border border-[var(--u2-border-subtle)] bg-[var(--u2-surface-raised)]"
              draggable={false}
              unoptimized
            />
            <div className="flex flex-col">
              <span className="text-2xl font-bold tracking-tight text-[var(--u2-text-primary)] font-space font-display">U2ALGO</span>
              <span className="text-xs font-medium text-[var(--u2-text-secondary)] tracking-wider sm:tracking-widest uppercase">
                BACKTEST & SIGNAL PLATFORM
              </span>
            </div>
          </Link>

          <h1 className="text-4xl xl:text-5xl font-bold font-display text-[var(--u2-text-primary)] leading-tight mb-6">
            {t("auth_hero_title")}
            <br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#00f0ff] to-blue-500">
              {t("auth_hero_subtitle")}
            </span>
          </h1>

          <p className="text-[var(--u2-text-secondary)] text-lg leading-relaxed max-w-md mb-10">
            {t("auth_hero_desc")}
          </p>

          <div className="flex items-center gap-8">
            <div className="flex flex-col">
              <span className="text-3xl font-bold text-[var(--u2-text-primary)] font-mono-nums">3+</span>
              <span className="text-sm text-[var(--u2-text-muted)]">{t("auth_stat_indicators")}</span>
            </div>
            <div className="w-px h-12 bg-[var(--u2-surface-hover)]" />
            <div className="flex flex-col">
              <span className="text-3xl font-bold text-[var(--u2-text-primary)]">Real-time</span>
              <span className="text-sm text-[var(--u2-text-muted)]">{t("auth_stat_data")}</span>
            </div>
            <div className="w-px h-12 bg-[var(--u2-surface-hover)]" />
            <div className="flex flex-col">
              <span className="text-3xl font-bold text-[var(--u2-text-primary)]">Pro</span>
              <span className="text-sm text-[var(--u2-text-muted)]">{t("auth_stat_charts")}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Right panel */}
      <div className="w-full lg:w-1/2 flex items-center justify-center p-8">
        <div className="w-full max-w-md">
          <Link href="/" className="flex items-center gap-3 mb-8 lg:hidden">
            <Image
              src="/brand/logo-mark.svg"
              alt="U2Algo"
              width={40}
              height={40}
              className="w-10 h-10 rounded-lg border border-[var(--u2-border-subtle)] bg-[var(--u2-surface-raised)]"
              draggable={false}
              unoptimized
            />
            <div className="flex flex-col">
              <span className="text-lg font-bold tracking-tight text-[var(--u2-text-primary)] font-space font-display">U2ALGO</span>
              <span className="text-xs font-medium text-[var(--u2-text-secondary)] tracking-wider sm:tracking-widest uppercase">
                BACKTEST & SIGNAL PLATFORM
              </span>
            </div>
          </Link>

          {needs2FA && (
            <TwoFactorInput
              onSubmit={async (code) => {
                setTwoFAError("");
                try {
                  await validate2FA(tempToken, code);
                  router.push("/indicators");
                } catch (err) {
                  setTwoFAError(err instanceof Error ? err.message : "Invalid code");
                }
              }}
              onBackupCode={async () => {
                const code = prompt("Enter backup code:");
                if (!code) return;
                try {
                  await validateBackupCode(tempToken, code);
                  router.push("/indicators");
                } catch (err) {
                  setTwoFAError(err instanceof Error ? err.message : "Invalid backup code");
                }
              }}
              error={twoFAError}
            />
          )}

          {!needs2FA && (<>
          {/* Sign In / Sign Up toggle */}
          <div className="flex gap-1 p-1 bg-[var(--u2-surface-raised)] rounded-xl mb-8 border border-[var(--u2-border-subtle)]">
            <button
              type="button"
              onClick={() => { setMode("signin"); setError(null); }}
              className={`flex-1 py-2.5 text-sm font-semibold rounded-lg transition-all ${
                mode === "signin"
                  ? "bg-[var(--u2-surface-hover)] text-[var(--u2-text-primary)] shadow-sm"
                  : "text-[var(--u2-text-muted)] hover:text-[var(--u2-text-primary)]"
              }`}
            >
              {t("auth_sign_in")}
            </button>
            <button
              type="button"
              onClick={() => { setMode("signup"); setError(null); }}
              className={`flex-1 py-2.5 text-sm font-semibold rounded-lg transition-all ${
                mode === "signup"
                  ? "bg-[var(--u2-surface-hover)] text-[var(--u2-text-primary)] shadow-sm"
                  : "text-[var(--u2-text-muted)] hover:text-[var(--u2-text-primary)]"
              }`}
            >
              {t("auth_create_account")}
            </button>
          </div>

          <h2 className="text-2xl font-bold font-display text-[var(--u2-text-primary)] mb-2">
            {mode === "signin" ? t("auth_welcome_back") : t("auth_get_started")}
          </h2>
          <p className="text-[var(--u2-text-secondary)] mb-8">
            {mode === "signin" ? t("auth_enter_credentials") : t("auth_create_desc")}
          </p>

          {error && (
            <div className="mb-5 flex items-start gap-3 rounded-xl border border-[#ff3366]/25 bg-[#ff3366]/8 px-4 py-3.5 text-sm text-rose-300">
              <svg className="w-4 h-4 flex-shrink-0 mt-0.5 text-[#ff3366]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
              </svg>
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            {mode === "signup" && (
              <div>
                <label htmlFor="name" className="block text-sm font-medium mb-1" style={{ color: "var(--u2-text-secondary)" }}>{t("auth_full_name")}</label>
                <Input
                  id="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  onBlur={() => setTouched((t) => ({ ...t, name: true }))}
                  placeholder="John Doe"
                  required
                />
                {touched.name && !nameOk && <p className="mt-1 text-xs text-rose-400">{t("auth_name_hint")}</p>}
              </div>
            )}

            <div>
              <label htmlFor="email" className="block text-sm font-medium mb-1" style={{ color: "var(--u2-text-secondary)" }}>{t("auth_email")}</label>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                onBlur={() => setTouched((t) => ({ ...t, email: true }))}
                placeholder="you@example.com"
                required
              />
              {touched.email && !emailOk && <p className="mt-1 text-xs text-rose-400">{t("auth_email_hint")}</p>}
            </div>

            <div>
              <label htmlFor="password" className="block text-sm font-medium mb-1" style={{ color: "var(--u2-text-secondary)" }}>{t("auth_password")}</label>
              <Input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onBlur={() => setTouched((t) => ({ ...t, password: true }))}
                placeholder="••••••••••••"
                required
              />
              {touched.password && mode === "signup" && !passwordOk && <p className="mt-1 text-xs text-rose-400">{t("auth_pw_hint")}</p>}

              {mode === "signup" && (
                <div className="mt-3 grid grid-cols-1 gap-1.5 text-[11px]">
                  <Rule ok={pwLenOk} label={t("auth_pw_len")} />
                  <Rule ok={pwLowerOk} label={t("auth_pw_lower")} />
                  <Rule ok={pwUpperOk} label={t("auth_pw_upper")} />
                  <Rule ok={pwDigitOk} label={t("auth_pw_digit")} />
                  <Rule ok={pwSymbolOk} label={t("auth_pw_symbol")} />
                </div>
              )}
            </div>

            {/* Language selection — only on signup */}
            {mode === "signup" && (
              <div>
                <label className="block text-sm font-medium text-[var(--u2-text-secondary)] mb-2">
                  {t("auth_select_language")}
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {LOCALES.map((loc) => (
                    <button
                      key={loc}
                      type="button"
                      onClick={() => setSelectedLang(loc as Locale)}
                      className={`flex items-center gap-2 px-3 py-2.5 rounded-lg border text-sm font-medium transition-all ${
                        selectedLang === loc
                          ? "border-[#00f0ff]/60 bg-[#00f0ff]/10 text-[#00f0ff]"
                          : "border-[var(--u2-border-subtle)] bg-[var(--u2-surface-raised)] text-[var(--u2-text-secondary)] hover:border-white/20 hover:bg-[var(--u2-surface-overlay)]"
                      }`}
                    >
                      <span className="text-base">{LOCALE_FLAGS[loc as Locale]}</span>
                      <span className="truncate">{LOCALE_NAMES[loc as Locale]}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <Button
              type="submit"
              disabled={!canSubmit}
              size="lg"
              className="w-full transition-all hover:scale-[1.01] active:scale-[0.99]"
            >
              {loading ? (
                <span className="flex items-center justify-center gap-2">
                  <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                  {mode === "signin" ? "Signing in…" : "Creating account…"}
                </span>
              ) : mode === "signin" ? t("auth_sign_in") : t("auth_create_account")}
            </Button>
          </form>

          <p className="mt-8 text-center text-sm text-[var(--u2-text-muted)]">
            {t("auth_terms_prefix")}{" "}
            <a href="/terms-of-service" className="text-[#00f0ff] hover:text-[#00f0ff]">
              {t("auth_terms_link")}
            </a>{" "}
            {t("auth_and")}{" "}
            <a href="/privacy-policy" className="text-[#00f0ff] hover:text-[#00f0ff]">
              {t("auth_privacy_link")}
            </a>
          </p>
          </>)}
        </div>
      </div>
    </div>
  );
}

function Rule({ ok, label }: { ok: boolean; label: string }) {
  return (
    <div className={`flex items-center gap-2 ${ok ? "text-[#00ff88]" : "text-[var(--u2-text-muted)]"}`}>
      <span
        className={`inline-flex h-4 w-4 items-center justify-center rounded-full border ${
          ok ? "border-[#00ff88]/40 bg-[#00ff88]/10" : "border-[var(--u2-border-subtle)] bg-[var(--u2-surface-overlay)]"
        }`}
      >
        {ok ? (
          <svg className="h-3 w-3" viewBox="0 0 20 20" fill="currentColor">
            <path
              fillRule="evenodd"
              d="M16.704 5.29a1 1 0 010 1.42l-7.2 7.2a1 1 0 01-1.42 0l-3.49-3.49a1 1 0 011.42-1.42l2.78 2.78 6.49-6.49a1 1 0 011.42 0z"
              clipRule="evenodd"
            />
          </svg>
        ) : (
          <span className="h-1.5 w-1.5 rounded-full bg-slate-600" />
        )}
      </span>
      <span>{label}</span>
    </div>
  );
}
