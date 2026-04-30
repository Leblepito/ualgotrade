"use client";

import { useCallback, useEffect, useState } from "react";
import {
  EfloudStrategyConfig,
  EfloudStrategyUpdate,
  fetchStrategyConfig,
  updateStrategyConfig,
} from "@/app/(platform)/bot/bot-types";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";

interface SliderRowProps {
  label: string;
  hint?: string;
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (v: number) => void;
  unit?: string;
  disabled?: boolean;
}

function SliderRow({
  label, hint, min, max, step, value, onChange, unit, disabled,
}: SliderRowProps) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <div>
          <label className="text-xs font-semibold uppercase tracking-wider"
                 style={{ color: "var(--u2-text-muted)" }}>
            {label}
          </label>
          {hint && (
            <p className="text-[10px] mt-0.5" style={{ color: "var(--u2-text-muted)" }}>
              {hint}
            </p>
          )}
        </div>
        <span className="text-sm font-mono font-bold tabular-nums"
              style={{ color: "var(--u2-text-primary)" }}>
          {value}{unit}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="w-full accent-[#00ff88] disabled:opacity-50 disabled:cursor-not-allowed"
      />
    </div>
  );
}

export function EfloudConfigPanel() {
  const [cfg, setCfg] = useState<EfloudStrategyConfig | null>(null);
  const [draft, setDraft] = useState<EfloudStrategyConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ msg: string; ok: boolean } | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    const data = await fetchStrategyConfig();
    setCfg(data);
    setDraft(data);
    setLoading(false);
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(id);
  }, [toast]);

  const dirty = cfg !== null && draft !== null && (
    Object.keys(cfg) as Array<keyof EfloudStrategyConfig>
  ).some((k) => cfg[k] !== draft[k]);

  const handleSave = async () => {
    if (!cfg || !draft || !dirty) return;
    setSaving(true);
    const updates: EfloudStrategyUpdate = {};
    (Object.keys(draft) as Array<keyof EfloudStrategyConfig>).forEach((k) => {
      if (cfg[k] !== draft[k]) {
        // Type-safe assignment via index — TS-narrow individual keys
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (updates as any)[k] = draft[k];
      }
    });
    const result = await updateStrategyConfig(updates);
    setSaving(false);
    if (result.ok && result.config) {
      setCfg(result.config);
      setDraft(result.config);
      setToast({ msg: "Strategy config saved.", ok: true });
    } else {
      setToast({ msg: result.error || "Save failed.", ok: false });
    }
  };

  const handleReset = () => setDraft(cfg);

  if (loading) {
    return (
      <div className="rounded-xl p-5 mb-6"
           style={{ border: "1px solid var(--u2-border-subtle)", background: "var(--u2-surface-raised)" }}>
        <p className="text-xs animate-pulse" style={{ color: "var(--u2-text-muted)" }}>
          Loading strategy config…
        </p>
      </div>
    );
  }

  if (!draft || !cfg) {
    return (
      <div className="rounded-xl p-5 mb-6"
           style={{ border: "1px solid var(--u2-border-subtle)", background: "var(--u2-surface-raised)" }}>
        <p className="text-xs" style={{ color: "var(--u2-text-muted)" }}>
          Could not load strategy config. AI Engine may be offline or migration 065 not applied yet.
        </p>
        <Button size="sm" variant="outline" onClick={refresh} className="mt-3">Retry</Button>
      </div>
    );
  }

  const isEfloud = draft.strategy === "efloud";

  return (
    <div className="rounded-xl p-5 mb-6 space-y-5"
         style={{ border: "1px solid var(--u2-border-subtle)", background: "var(--u2-surface-raised)" }}>
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2 mb-0.5">
            <h2 className="text-sm font-bold uppercase tracking-wider"
                style={{ color: "var(--u2-text-primary)" }}>
              Strategy Config
            </h2>
            <Badge variant="outline"
                   className={isEfloud
                     ? "border-[#00ff88]/30 text-[#00ff88] bg-[#00ff88]/10"
                     : "border-[#00f0ff]/30 text-[#00f0ff] bg-[#00f0ff]/10"}>
              {draft.strategy}
            </Badge>
            <Badge variant="outline"
                   className={draft.testnet
                     ? "border-[#ffaa00]/30 text-[#ffaa00] bg-[#ffaa00]/10"
                     : "border-[#ff3366]/30 text-[#ff3366] bg-[#ff3366]/10"}>
              {draft.testnet ? "TESTNET" : "MAINNET"}
            </Badge>
          </div>
          <p className="text-[10px]" style={{ color: "var(--u2-text-muted)" }}>
            DB-backed singleton (ualgo_bot_config). Saving persists; bot restart applies changes.
          </p>
        </div>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" onClick={handleReset} disabled={!dirty || saving}>
            Reset
          </Button>
          <Button size="sm" onClick={handleSave} disabled={!dirty || saving}>
            {saving ? "Saving…" : "Save"}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4">
        <div className="space-y-1.5">
          <label className="text-xs font-semibold uppercase tracking-wider"
                 style={{ color: "var(--u2-text-muted)" }}>
            Active Strategy
          </label>
          <select
            value={draft.strategy}
            onChange={(e) =>
              setDraft({ ...draft, strategy: e.target.value as "ew_smc" | "efloud" })
            }
            className="w-full rounded-md px-2.5 py-1.5 text-sm border"
            style={{
              background: "var(--u2-surface-overlay)",
              borderColor: "var(--u2-border-subtle)",
              color: "var(--u2-text-primary)",
            }}
          >
            <option value="ew_smc">EW+SMC (legacy)</option>
            <option value="efloud">Efloud SMC (new)</option>
          </select>
          <p className="text-[10px]" style={{ color: "var(--u2-text-muted)" }}>
            Bot must be restarted to load the new strategy.
          </p>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-semibold uppercase tracking-wider"
                 style={{ color: "var(--u2-text-muted)" }}>
            Network
          </label>
          <div className="flex items-center gap-3 pt-1">
            <label className="flex items-center gap-2 text-sm" style={{ color: "var(--u2-text-primary)" }}>
              <input
                type="radio"
                name="testnet"
                checked={draft.testnet}
                onChange={() => setDraft({ ...draft, testnet: true })}
              />
              Testnet
            </label>
            <label className="flex items-center gap-2 text-sm" style={{ color: "var(--u2-text-primary)" }}>
              <input
                type="radio"
                name="testnet"
                checked={!draft.testnet}
                onChange={() => setDraft({ ...draft, testnet: false })}
              />
              Mainnet
            </label>
          </div>
          <p className="text-[10px]" style={{ color: "var(--u2-text-muted)" }}>
            Mainnet requires <code>EFLOUD_ALLOW_MAINNET=1</code> on the AI engine.
          </p>
        </div>

        <SliderRow
          label="Min Confluence"
          hint="0-100. Below this score, signals are skipped."
          min={0} max={100} step={1} unit=""
          value={draft.min_confluence}
          onChange={(v) => setDraft({ ...draft, min_confluence: v })}
        />

        <SliderRow
          label="Min R:R"
          hint="Reject setups below this risk:reward."
          min={1.0} max={10.0} step={0.1} unit=""
          value={draft.min_rr}
          onChange={(v) => setDraft({ ...draft, min_rr: Math.round(v * 10) / 10 })}
        />

        <SliderRow
          label="Risk / Trade %"
          hint="Capped at 2.0% per CLAUDE.md invariant #9."
          min={0.1} max={2.0} step={0.05} unit="%"
          value={draft.risk_per_trade_pct}
          onChange={(v) => setDraft({ ...draft, risk_per_trade_pct: Math.round(v * 100) / 100 })}
        />

        <SliderRow
          label="Daily Loss Limit %"
          hint="Breaker trips when -X% reached today."
          min={0.5} max={10.0} step={0.1} unit="%"
          value={draft.daily_loss_limit_pct}
          onChange={(v) => setDraft({ ...draft, daily_loss_limit_pct: Math.round(v * 10) / 10 })}
        />

        <SliderRow
          label="Weekly Drawdown %"
          hint="Halts on cumulative drawdown from peak balance."
          min={1.0} max={20.0} step={0.5} unit="%"
          value={draft.weekly_drawdown_limit_pct}
          onChange={(v) => setDraft({ ...draft, weekly_drawdown_limit_pct: Math.round(v * 2) / 2 })}
        />

        <SliderRow
          label="Max Position Notional %"
          hint="Per-symbol exposure cap (vs total balance)."
          min={0.5} max={10.0} step={0.1} unit="%"
          value={draft.max_position_notional_pct}
          onChange={(v) => setDraft({ ...draft, max_position_notional_pct: Math.round(v * 10) / 10 })}
        />
      </div>

      {toast && (
        <div
          className={`flex items-center gap-2.5 rounded-lg border px-4 py-2 text-xs ${
            toast.ok
              ? "border-[#00ff88]/20 bg-[#00ff88]/10 text-[#00ff88]"
              : "border-[#ff3366]/20 bg-[#ff3366]/10 text-[#ff3366]"
          }`}
        >
          {toast.msg}
        </div>
      )}
    </div>
  );
}
