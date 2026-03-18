"use client";

import { useState } from "react";
import { Navbar } from "@/components/layout/Navbar";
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

function useAction() {
    const [result, setResult] = useState<ActionResult>({ status: "idle", message: "" });

    const run = async (action: () => Promise<Response>) => {
        setResult({ status: "loading", message: "" });
        try {
            const res = await action();
            const data = await res.json();
            if (res.ok) {
                setResult({ status: "success", message: data.message || "Started successfully." });
            } else {
                setResult({ status: "error", message: data.detail || data.error || "Request failed." });
            }
        } catch (err) {
            setResult({ status: "error", message: String(err) });
        }
    };

    return { result, run };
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
    children,
}: {
    icon: React.ElementType;
    title: string;
    description: string;
    buttonLabel: string;
    buttonColor: string;
    onRun: () => void;
    result: ActionResult;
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
                    disabled={result.status === "loading"}
                    className={`px-4 py-1.5 text-xs font-semibold rounded-lg border transition-all disabled:opacity-50 ${buttonColor}`}
                >
                    {result.status === "loading" ? "Running..." : buttonLabel}
                </button>
                <StatusBadge status={result.status} message={result.message} />
            </div>
        </div>
    );
}

export default function MarketingDashboard() {
    const weeklyCycle = useAction();
    const socialCycle = useAction();
    const seoAudit = useAction();
    const metaTags = useAction();

    const [socialTopic, setSocialTopic] = useState("");
    const [numArticles, setNumArticles] = useState(3);

    return (
        <div className="min-h-screen" style={{ background: 'var(--u2-bg-base)' }}>
            <Navbar />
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

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    {/* Weekly Content Cycle */}
                    <ActionCard
                        icon={RefreshCw}
                        title="Weekly Content Cycle"
                        description="Run the full 5-step pipeline: SEO plan → article writing → localization (6 languages) → social posts → analytics."
                        buttonLabel="Run Weekly Cycle"
                        buttonColor="border-[#00f0ff]/30 text-[#00f0ff] hover:bg-[#00f0ff]/10"
                        onRun={() =>
                            weeklyCycle.run(() =>
                                fetch("/api/marketing?action=run-weekly-cycle", {
                                    method: "POST",
                                    headers: { "Content-Type": "application/json" },
                                    body: JSON.stringify({ num_articles: numArticles }),
                                })
                            )
                        }
                        result={weeklyCycle.result}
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
                        onRun={() => {
                            if (!socialTopic.trim()) return;
                            socialCycle.run(() =>
                                fetch("/api/marketing?action=run-social-cycle", {
                                    method: "POST",
                                    headers: { "Content-Type": "application/json" },
                                    body: JSON.stringify({ topic: socialTopic }),
                                })
                            );
                        }}
                        result={socialCycle.result}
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
                    </ActionCard>

                    {/* SEO Audit */}
                    <ActionCard
                        icon={Globe}
                        title="SEO Audit"
                        description="Run a full SEO audit of u2algo.com. Results saved to docs/marketing/reports/. Analyzes keyword rankings, meta tags, and content gaps."
                        buttonLabel="Run SEO Audit"
                        buttonColor="border-[#ffaa00]/30 text-[#ffaa00] hover:bg-[#ffaa00]/10"
                        onRun={() =>
                            seoAudit.run(() =>
                                fetch("/api/marketing?action=seo-audit", {
                                    method: "POST",
                                })
                            )
                        }
                        result={seoAudit.result}
                    />

                    {/* Meta Tags */}
                    <ActionCard
                        icon={Megaphone}
                        title="Generate All Meta Tags"
                        description="Generate optimized meta tags for all key pages (/, /indicators, /backtest, /pricing, /education, /blog) in all 6 languages."
                        buttonLabel="Generate Meta Tags"
                        buttonColor="border-purple-500/30 text-purple-400 hover:bg-purple-500/10"
                        onRun={() =>
                            metaTags.run(() =>
                                fetch("/api/marketing?action=generate-all-meta-tags", {
                                    method: "POST",
                                })
                            )
                        }
                        result={metaTags.result}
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
