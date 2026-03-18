/* ------------------------------------------------------------------ */
/*  Virtual Office — Master Consultant                               */
/*  Highest-level AI agent in the hierarchy.                         */
/*  Oracle, visionary, and expert for all u2Algo domains.            */
/* ------------------------------------------------------------------ */

import type { OfficeState } from "./state.js";
import type { OfficeWSServer } from "./ws-server.js";

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

export interface ConsultationRequest {
  id: string;
  from: string; // agent name
  question: string;
  context: string;
  urgency: "low" | "medium" | "high" | "critical";
  timestamp: number;
}

export interface ConsultationResponse {
  requestId: string;
  answer: string;
  confidence: number; // 0-100
  reasoning: string;
  escalateToUser: boolean;
  suggestedActions: string[];
  skillsUsed: string[];
}

interface DomainKnowledge {
  expertise: string[];
  answer: (question: string) => {
    answer: string;
    reasoning: string;
    suggestedActions: string[];
  };
}

interface ProjectKnowledge {
  trading: DomainKnowledge;
  marketing: DomainKnowledge;
  architecture: DomainKnowledge;
  education: DomainKnowledge;
  uiux: DomainKnowledge;
}

/* ------------------------------------------------------------------ */
/*  Master Consultant                                                  */
/* ------------------------------------------------------------------ */

/**
 * The Master Consultant is the ultimate authority on the u2Algo project.
 *
 * It knows every service (frontend, backend, ai-engine, database, games,
 * school), algorithmic trading bot development at the deepest level,
 * digital marketing automation, SEO, and the project's vision, roadmap,
 * and architecture.
 *
 * Hierarchy:
 *   Master Consultant  (top — oracle, visionary, expert)
 *     └── Supervisor    (manages team agents, consults Master)
 *           └── Team Agents  (domain specialists)
 *                 └── Sub-agents  (temporary workers)
 *
 * Key behaviour:
 *   - When the Supervisor would normally ask the user a question, it asks
 *     Master first.
 *   - Only if Master cannot answer (needs the user's business/personal
 *     preference), the question is escalated to the user.
 */
export class MasterConsultant {
  private knowledgeBase: ProjectKnowledge;
  private consultationLog: Array<{
    request: ConsultationRequest;
    response: ConsultationResponse;
  }> = [];

  constructor(
    private readonly state: OfficeState,
    private readonly wsServer: OfficeWSServer,
  ) {
    this.knowledgeBase = this.buildKnowledgeBase();
  }

  /* ---------------------------------------------------------------- */
  /*  Core consultation                                                */
  /* ---------------------------------------------------------------- */

  /**
   * Supervisor (or any agent) asks Master instead of the user.
   * Returns a ConsultationResponse with an answer or an escalation flag.
   */
  async consult(
    request: ConsultationRequest,
  ): Promise<ConsultationResponse> {
    this.wsServer.broadcast({
      kind: "log",
      text: `[master-consultant] Consulting on: "${request.question}" (from: ${request.from})`,
      level: "info",
    });

    // Determine whether this is within Master's expertise
    const canAnswer = this.canAnswer(request);

    if (!canAnswer) {
      const escalation: ConsultationResponse = {
        requestId: request.id,
        answer: "",
        confidence: 0,
        reasoning:
          "This requires the project owner's personal preference or business decision.",
        escalateToUser: true,
        suggestedActions: ["Ask the user directly"],
        skillsUsed: [],
      };
      this.consultationLog.push({ request, response: escalation });
      return escalation;
    }

    // Generate answer from knowledge base
    const response = this.generateResponse(request);

    // Log for learning
    this.consultationLog.push({ request, response });

    this.wsServer.broadcast({
      kind: "log",
      text: `[master-consultant] Answered with ${response.confidence}% confidence: ${response.answer.substring(0, 100)}...`,
      level: response.confidence > 70 ? "info" : "warn",
    });

    return response;
  }

  /* ---------------------------------------------------------------- */
  /*  Escalation logic                                                 */
  /* ---------------------------------------------------------------- */

  /**
   * Determine whether the Master can answer or needs to escalate.
   * User-only topics (budget, hiring, legal, etc.) are escalated.
   */
  private canAnswer(request: ConsultationRequest): boolean {
    const userOnlyTopics = [
      "budget",
      "pricing decision",
      "hiring",
      "personal preference",
      "business strategy change",
      "partnership",
      "legal",
      "deadline change",
      "feature prioritization by business value",
    ];

    const question = request.question.toLowerCase();
    return !userOnlyTopics.some((topic) => question.includes(topic));
  }

  /* ---------------------------------------------------------------- */
  /*  Response generation                                              */
  /* ---------------------------------------------------------------- */

  private generateResponse(
    request: ConsultationRequest,
  ): ConsultationResponse {
    const question = request.question.toLowerCase();
    const response: ConsultationResponse = {
      requestId: request.id,
      answer: "",
      confidence: 0,
      reasoning: "",
      escalateToUser: false,
      suggestedActions: [],
      skillsUsed: ["superpowers:brainstorming"],
    };

    // Trading domain
    if (
      this.matchesDomain(question, [
        "bot",
        "trading",
        "signal",
        "backtest",
        "indicator",
        "strategy",
      ])
    ) {
      response.confidence = 95;
      response.skillsUsed.push("superpowers:test-driven-development");
      Object.assign(response, this.knowledgeBase.trading.answer(question));
    }
    // Marketing domain
    else if (
      this.matchesDomain(question, [
        "seo",
        "marketing",
        "blog",
        "social",
        "content",
        "conversion",
      ])
    ) {
      response.confidence = 90;
      Object.assign(response, this.knowledgeBase.marketing.answer(question));
    }
    // Architecture domain
    else if (
      this.matchesDomain(question, [
        "architecture",
        "database",
        "api",
        "deploy",
        "scale",
        "performance",
      ])
    ) {
      response.confidence = 90;
      response.skillsUsed.push("superpowers:writing-plans");
      Object.assign(
        response,
        this.knowledgeBase.architecture.answer(question),
      );
    }
    // Education domain
    else if (
      this.matchesDomain(question, [
        "education",
        "game",
        "school",
        "kids",
        "learning",
        "quiz",
      ])
    ) {
      response.confidence = 85;
      Object.assign(response, this.knowledgeBase.education.answer(question));
    }
    // UI/UX domain
    else if (
      this.matchesDomain(question, [
        "ui",
        "ux",
        "design",
        "responsive",
        "mobile",
        "animation",
      ])
    ) {
      response.confidence = 85;
      response.skillsUsed.push("frontend-design:frontend-design");
      Object.assign(response, this.knowledgeBase.uiux.answer(question));
    }
    // General — lower confidence
    else {
      response.confidence = 60;
      response.answer =
        "I can provide general guidance. Let me analyse the question in context.";
      response.reasoning =
        "Question doesn't match a specific domain expertise area.";
      response.suggestedActions = [
        "Break down the question into domain-specific sub-questions",
      ];
    }

    return response;
  }

  private matchesDomain(question: string, keywords: string[]): boolean {
    return keywords.some((kw) => question.includes(kw));
  }

  /* ---------------------------------------------------------------- */
  /*  Knowledge base                                                   */
  /* ---------------------------------------------------------------- */

  private buildKnowledgeBase(): ProjectKnowledge {
    return {
      trading: {
        expertise: [
          "Binance Futures API (USDT-M perpetual contracts)",
          "Elliott Wave theory + Smart Money Concepts (SMC) hybrid strategy",
          "Multi-bot architecture: EW-SMC bot + Hedge bot",
          "Real-time WebSocket for order book, fills, and signals",
          "Risk management: kill switch, max drawdown, position sizing",
          "Backtesting engine with multi-indicator compare mode",
          "Signal generation: AlphaScout + TechnicalAnalyst + RiskSentinel consensus",
        ],
        answer: (q: string) => ({
          answer: this.getTradingAnswer(q),
          reasoning:
            "Based on deep knowledge of the u2Algo trading system architecture.",
          suggestedActions: this.getTradingSuggestions(q),
        }),
      },
      marketing: {
        expertise: [
          "SEO: technical SEO, structured data (JSON-LD), Core Web Vitals",
          "Content pipeline: blog CMS, markdown, auto-sitemap",
          "Social media swarm: X, Facebook, Instagram, TradingView agents",
          "Conversion optimization: landing page, pricing, onboarding funnel",
          "Email marketing automation",
          "Analytics: user tracking, funnel analysis, A/B testing",
        ],
        answer: (q: string) => ({
          answer: this.getMarketingAnswer(q),
          reasoning:
            "Based on SEO and digital marketing best practices for fintech SaaS.",
          suggestedActions: this.getMarketingSuggestions(q),
        }),
      },
      architecture: {
        expertise: [
          "Next.js 16 + React 19 frontend (Turbopack, standalone)",
          ".NET 9 backend (Clean Architecture, PostgreSQL 15)",
          "Python FastAPI ai-engine (async, WebSocket, APScheduler)",
          "Railway deployment (Docker, multi-service)",
          "43 PostgreSQL migrations, connection pooling",
          "Sentry + Prometheus + structured logging across all layers",
        ],
        answer: (q: string) => ({
          answer: this.getArchitectureAnswer(q),
          reasoning:
            "Based on the current u2Algo multi-service architecture.",
          suggestedActions: [
            "Review existing patterns before making changes",
            "Write tests first",
          ],
        }),
      },
      education: {
        expertise: [
          "7 interactive trading games (2D canvas, upgrading to 3D)",
          "School curriculum: beginner/intermediate/advanced tracks",
          "Kids mode: age-appropriate, simplified UI",
          "Gamification: XP, levels, U2Coin rewards, leaderboards",
          "Dr. Wave AI tutor for contextual help",
        ],
        answer: (_q: string) => ({
          answer:
            "Education features should follow the gamification funnel: learn → practice → earn → compete.",
          reasoning: "Engagement-driven education with trading context.",
          suggestedActions: [
            "Ensure XP consistency between frontend and backend",
            "Test all games at 60fps",
          ],
        }),
      },
      uiux: {
        expertise: [
          "Tailwind CSS 4 + design tokens",
          "u2Algo brand: dark theme, cyan-indigo-violet gradient",
          "Responsive: 375px to 1440px",
          "shadcn/ui component patterns",
          "Loading skeletons, empty states, error states",
          "Accessibility: WCAG 2.1 AA",
        ],
        answer: (_q: string) => ({
          answer:
            "Follow u2Algo's dark theme with cyan-indigo-violet brand colours. Every page needs loading/empty/error states.",
          reasoning: "Consistent design system across all pages.",
          suggestedActions: [
            "Use design tokens from lib/design-tokens.ts",
            "Test at mobile breakpoints",
          ],
        }),
      },
    };
  }

  /* ---------------------------------------------------------------- */
  /*  Domain-specific answers                                          */
  /* ---------------------------------------------------------------- */

  private getTradingAnswer(q: string): string {
    if (q.includes("bot") && q.includes("stop")) {
      return "Bot stop should: 1) Cancel all open orders, 2) Close positions if configured, 3) Log to audit trail, 4) Update state, 5) Notify via WebSocket. Never force-close without kill switch check.";
    }
    if (q.includes("signal")) {
      return "Signal generation uses 3-agent consensus: AlphaScout (trend detection), TechnicalAnalyst (EW+SMC), RiskSentinel (risk check). 2/3 agreement = strong signal. Each agent runs async in parallel with 30s timeout.";
    }
    if (q.includes("backtest")) {
      return "Backtest engine supports single and multi-indicator modes. Compare mode runs up to 3 strategies in parallel. Results include equity curve, drawdown, Sharpe ratio, profit factor, and monthly returns heatmap.";
    }
    return "Trading decisions should be validated against the existing EW+SMC hybrid strategy. Always consider risk management (kill switch, max drawdown) before implementing new features.";
  }

  private getTradingSuggestions(q: string): string[] {
    const suggestions = ["Write tests before changing trading logic"];
    if (q.includes("bot"))
      suggestions.push(
        "Check ai-engine/src/services/bot/ for current architecture",
      );
    if (q.includes("signal"))
      suggestions.push(
        "Review ai-engine/src/agents/ for agent consensus logic",
      );
    return suggestions;
  }

  private getMarketingAnswer(q: string): string {
    if (q.includes("seo")) {
      return "SEO priorities: 1) All pages need unique meta title/description, 2) JSON-LD structured data (Organization, Product, Course), 3) Sitemap auto-updates, 4) Core Web Vitals targets: LCP<2.5s, FID<100ms, CLS<0.1. Lighthouse SEO>90.";
    }
    if (q.includes("blog")) {
      return "Blog strategy: technical trading content + platform tutorials + market analysis. Each post needs: featured image, excerpt, reading time, category tags, social share buttons, related posts. RSS feed at /feed.xml.";
    }
    return "Digital marketing for u2Algo should focus on the education-to-trader funnel: attract with free education content, convert with backtesting tools, retain with bot and signal features.";
  }

  private getMarketingSuggestions(_q: string): string[] {
    return [
      "Check Lighthouse scores after changes",
      "Verify OG images render correctly on social platforms",
    ];
  }

  private getArchitectureAnswer(q: string): string {
    if (q.includes("database")) {
      return "PostgreSQL 15 with 43 migrations. Use asyncpg for ai-engine, Npgsql for .NET backend. Never DROP existing tables — only ADD columns or CREATE new tables. All migrations must be backwards-compatible.";
    }
    if (q.includes("deploy")) {
      return "Railway deployment: Docker-based, GitHub auto-deploy on main push. Frontend builds with Dockerfile (standalone output). Backend builds with dotnet publish. ai-engine uses uvicorn. Always check build logs after push.";
    }
    return "Architecture follows clean separation: Frontend (Next.js) → Backend (.NET) → AI Engine (Python) with PostgreSQL shared. Changes to one service should not break others.";
  }

  /* ---------------------------------------------------------------- */
  /*  Vision development                                               */
  /* ---------------------------------------------------------------- */

  /** Master suggests strategic improvements for the platform. */
  generateVisionUpdate(): string[] {
    return [
      "Consider adding copy-trading feature to increase user engagement",
      "Implement Telegram bot for signal alerts — reduces dependency on web app",
      "Add multi-exchange support (Bybit, OKX) to expand user base",
      "Build API marketplace — let users sell their custom indicators",
      "Implement social trading features — follow top traders, see their signals",
      "Add on-chain data analysis to improve signal quality",
      "Consider white-label offering for institutional clients",
    ];
  }

  /* ---------------------------------------------------------------- */
  /*  Consultation history                                             */
  /* ---------------------------------------------------------------- */

  /** Return the full consultation log for analysis and learning. */
  getConsultationLog() {
    return this.consultationLog;
  }
}
