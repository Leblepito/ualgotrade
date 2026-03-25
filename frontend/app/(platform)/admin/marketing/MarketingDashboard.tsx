"use client";

import { useState } from "react";
import {
    RefreshCw,
    Globe,
    BarChart2,
    Twitter,
    Megaphone,
    CheckCircle2,
    AlertCircle,
    Loader2,
} from "lucide-react";

type ActionStatus = "idle" | "loading" | "success" | "error";

interface ActionResult {
    status: ActionStatus;
    message: string;
}


function StatusBadge({ status, message }: { status: ActionStatus; message: string }) {
    if (status === "idle") return null;
    if (status === "loading") return (
        <span className="flex items-center gap-1.5 text-xs text-[var(--u2-text-muted)]">
            <Loader2 className="w-3.5 h-3.5 animate-spin" /> Running...
        </span>
    );
    if (status === "success") return (
        <span className="flex items-center gap-1.5 text-xs text-[#00ff88]">
            <CheckCircle2 className="w-3.5 h-3.5" /> {message}
        </span>
    );
    return (
        <span className="flex items-center gap-1.5 text-xs text-red-400">
            <AlertCircle className="w-3.5 h-3.5" /> {message}
        </span>
    );
}

function ActionCard({
    icon: Icon,
    title,
    description,
    buttonLabel,
    buttonColor,
    onRun,
    result,
    disabled,
    children,
}: {
    icon: React.ElementType<{ className?: string; style?: React.CSSProperties }>;
    title: string;
    description: string;
    buttonLabel: string;
    buttonColor: string;
    onRun: () => void;
    result: ActionResult;
    disabled?: boolean;
    children?: React.ReactNode;
}) {
    return (
        <div className="p-5 rounded-xl border" style={{ borderColor: 'var(--u2-border-default)', background: 'var(--u2-surface-raised)' }}>
            <div className="flex items-start gap-3 mb-3">
                <div className="p-2 rounded-lg" style={{ background: 'var(--u2-surface-overlay)' }}>
                    <Icon className="w-4 h-4" style={{ color: 'var(--u2-text-muted)' }} />
                </div>
                <div className="flex-1">
                    <h3 className="text-sm font-semibold text-[var(--u2-text-primary)] mb-0.5">{title}</h3>
                    <p className="text-xs text-[var(--u2-text-muted)] leading-relaxed">{description}</p>
                </div>
            </div>
            {children}
            <div className="flex items-center gap-3 mt-4">
                <button
                    type="button"
                    onClick={onRun}
                    disabled={disabled || result.status === "loading"}
                    className={`px-4 py-1.5 text-xs font-semibold rounded-lg border transition-all disabled:opacity-50 disabled:cursor-not-allowed ${buttonColor}`}
                >
                    {disabled ? `${buttonLabel} (Phase 5)` : result.status === "loading" ? "Running..." : buttonLabel}
                </button>
                {!disabled && <StatusBadge status={result.status} message={result.message} />}
            </div>
        </div>
    );
}

export default function MarketingDashboard() {
    const [numArticles, setNumArticles] = useState(3);
    const [socialTopic, setSocialTopic] = useState("");
    const [region, setRegion] = useState("tr");
    const [platform, setPlatform] = useState("x_twitter");
    const [weeklyResult, setWeeklyResult] = useState<ActionResult>({ status: "idle", message: "" });
    const [socialResult, setSocialResult] = useState<ActionResult>({ status: "idle", message: "" });
    const [seoResult, setSeoResult] = useState<ActionResult>({ status: "idle", message: "" });
    const [metaResult, setMetaResult] = useState<ActionResult>({ status: "idle", message: "" });

    const callSwarm = async (action: string, body: Record<string, unknown>, setResult: (r: ActionResult) => void) => {
        setResult({ status: "loading", message: "" });
        try {
            const res = await fetch(`/api/swarm?action=${action}`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(body),
                signal: AbortSignal.timeout(30_000),
            });
            if (!res.ok) {
                const err = await res.json().catch(() => ({}));
                setResult({ status: "error", message: err.error || `Error ${res.status}` });
                return;
            }
            const data = await res.json();
            setResult({ status: "success", message: data.message || "Task submitted successfully" });
        } catch (e) {
            const msg = e instanceof DOMException && e.name === "TimeoutError"
                ? "Request timed out (30s)" : "AI Engine unreachable";
            setResult({ status: "error", message: msg });
        }
    };

    return (
        <div className="min-h-screen" style={{ background: 'var(--u2-bg-base)' }}>
            <div className="max-w-5xl mx-auto px-4 py-10 sm:px-6 lg:px-8">
                {/* Header */}
                <div className="mb-8">
                    <h1 className="text-2xl font-bold text-[var(--u2-text-primary)] font-display mb-1">
                        Marketing Dashboard
                    </h1>
                    <p className="text-sm text-[var(--u2-text-muted)]">
                        Manage content pipeline, social media, SEO, and analytics for u2Algo.
                    </p>
                </div>

                <div className="mb-4 flex items-center gap-3">
                    <label className="text-xs text-[var(--u2-text-muted)]">Region:</label>
                    <select value={region} onChange={(e) => setRegion(e.target.value)}
                        className="px-3 py-1.5 text-xs rounded-lg border outline-none"
                        style={{ borderColor: 'var(--u2-border-default)', background: 'var(--u2-surface-overlay)', color: 'var(--u2-text-primary)' }}>
                        <option value="tr">Turkce (TR)</option>
                        <option value="en">English (EN)</option>
                        <option value="th">Thai (TH)</option>
                        <option value="ar">Arabic (AR)</option>
                        <option value="ru">Russian (RU)</option>
                        <option value="zh">Chinese (ZH)</option>
                    </select>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    {/* Weekly Content Cycle */}
                    <ActionCard
                        icon={RefreshCw}
                        title="Weekly Content Cycle"
                        description="Run the full 5-step pipeline: SEO plan -> article writing -> localization (6 languages) -> social posts -> analytics."
                        buttonLabel="Run Weekly Cycle"
                        buttonColor="border-[#00f0ff]/30 text-[#00f0ff] hover:bg-[#00f0ff]/10"
                        onRun={() => callSwarm("marketing-weekly-cycle", { num_articles: numArticles, target_locales: [region], primary_locale: region }, setWeeklyResult)}
                        result={weeklyResult}
                    >
                        <div className="mt-2 mb-1">
                            <label className="text-xs text-[var(--u2-text-muted)] mb-1 block">Articles to produce</label>
                            <input
                                type="number"
                                min={1}
                                max={10}
                                value={numArticles}
                                onChange={(e) => setNumArticles(Number(e.target.value))}
                                className="w-20 px-2 py-1 text-xs rounded-lg border outline-none"
                                style={{
                                    borderColor: 'var(--u2-border-default)',
                                    background: 'var(--u2-surface-overlay)',
                                    color: 'var(--u2-text-primary)',
                                }}
                            />
                        </div>
                    </ActionCard>

                    {/* Social Media Only */}
                    <ActionCard
                        icon={Twitter}
                        title="Quick Social Post"
                        description="Generate X, Facebook, Instagram, and TradingView posts for a single topic without writing a full article."
                        buttonLabel="Generate Social Posts"
                        buttonColor="border-pink-500/30 text-pink-400 hover:bg-pink-500/10"
                        onRun={() => callSwarm("marketing-social-cycle", { topic: socialTopic, locale: region, platforms: [platform] }, setSocialResult)}
                        result={socialResult}
                    >
                        <div className="mt-2 mb-1">
                            <label className="text-xs text-[var(--u2-text-muted)] mb-1 block">Topic</label>
                            <input
                                type="text"
                                placeholder="e.g. BTC Elliott Wave breakout"
                                value={socialTopic}
                                onChange={(e) => setSocialTopic(e.target.value)}
                                className="w-full px-2 py-1 text-xs rounded-lg border outline-none"
                                style={{
                                    borderColor: 'var(--u2-border-default)',
                                    background: 'var(--u2-surface-overlay)',
                                    color: 'var(--u2-text-primary)',
                                }}
                            />
                        </div>
                        <div className="mt-2 mb-1">
                            <label className="text-xs text-[var(--u2-text-muted)] mb-1 block">Platform</label>
                            <select value={platform} onChange={(e) => setPlatform(e.target.value)}
                                className="w-full px-2 py-1 text-xs rounded-lg border outline-none"
                                style={{ borderColor: 'var(--u2-border-default)', background: 'var(--u2-surface-overlay)', color: 'var(--u2-text-primary)' }}>
                                <option value="x_twitter">X (Twitter)</option>
                                <option value="meta_fb">Facebook</option>
                                <option value="meta_ig">Instagram</option>
                                <option value="youtube">YouTube</option>
                                <option value="seo_blog">Blog</option>
                            </select>
                        </div>
                    </ActionCard>

                    {/* SEO Audit */}
                    <ActionCard
                        icon={Globe}
                        title="SEO Audit"
                        description="Run a full SEO audit of u2algo.com. Results saved to docs/marketing/reports/. Analyzes keyword rankings, meta tags, and content gaps."
                        buttonLabel="Run SEO Audit"
                        buttonColor="border-[#ffaa00]/30 text-[#ffaa00] hover:bg-[#ffaa00]/10"
                        onRun={() => callSwarm("marketing-seo-audit", {}, setSeoResult)}
                        result={seoResult}
                    />

                    {/* Meta Tags */}
                    <ActionCard
                        icon={Megaphone}
                        title="Generate All Meta Tags"
                        description="Generate optimized meta tags for all key pages (/, /indicators, /backtest, /pricing, /education, /blog) in all 6 languages."
                        buttonLabel="Generate Meta Tags"
                        buttonColor="border-purple-500/30 text-purple-400 hover:bg-purple-500/10"
                        onRun={() => callSwarm("marketing-meta-tags", {}, setMetaResult)}
                        result={metaResult}
                    />
                </div>

                {/* Info panel */}
                <div className="mt-8 p-5 rounded-xl border" style={{ borderColor: 'var(--u2-border-default)', background: 'var(--u2-surface-raised)' }}>
                    <div className="flex items-center gap-2 mb-3">
                        <BarChart2 className="w-4 h-4 text-[#00f0ff]" />
                        <h3 className="text-sm font-semibold text-[var(--u2-text-primary)]">Marketing Swarm Agents</h3>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                        {["SEO Strategist", "Content Creator", "Localization (6 langs)", "Social Media Swarm", "Analytics Agent"].map((agent) => (
                            <div key={agent} className="px-3 py-2 rounded-lg text-center text-xs font-medium" style={{ background: 'var(--u2-surface-overlay)', color: 'var(--u2-text-secondary)' }}>
                                {agent}
                            </div>
                        ))}
                    </div>
                    <p className="text-xs text-[var(--u2-text-muted)] mt-3">
                        All cycles run in the AI Engine background. Reports are saved to <code className="text-[#00f0ff]">docs/marketing/reports/</code> and articles to <code className="text-[#00f0ff]">frontend/content/blog/</code>.
                    </p>
                </div>
            </div>
        </div>
    );
}
