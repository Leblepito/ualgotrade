/**
 * office/supervisor/blueprints.ts
 * Agent Blueprints — defines the role, expertise, rules, and audit
 * criteria for every agent type the Supervisor can spawn.
 */

import type { AgentBlueprint, AgentName, Task } from "./types.js";

/* ================================================================== */
/*  Blueprint Definitions                                              */
/* ================================================================== */

export const BLUEPRINTS: Record<AgentName, AgentBlueprint> = {
  /* ---------------------------------------------------------------- */
  "trading-core": {
    name: "trading-core",
    role: "Trading Core Engineer",
    expertise: [
      "bot management",
      "signal generation",
      "technical analysis",
      "backtesting engine",
      "performance analytics",
      "custom indicators",
      "order execution pipeline",
    ],
    skillsBefore: ["brainstorming", "test-driven-development"],
    skillsAfter: [
      "verification-before-completion",
      "requesting-code-review",
      "simplify",
    ],
    rules: [
      "TDD is mandatory — write failing tests before implementation",
      "Every external API call must have timeout and retry logic",
      "Maintain a full audit trail for bot state transitions",
      "Never expose internal service URLs to the client",
      "All async data views must use skeleton loading states",
      "Position sizing math must be covered by property-based tests",
    ],
    auditCriteria: [
      "Tests exist for every new public function",
      "No hardcoded URLs — use environment config",
      "Error boundaries wrap every async UI section",
      "Retry logic present on every network call",
      "Strict TypeScript — no `any` casts without justification comment",
    ],
    domainPaths: [
      "ai-engine/**",
      "frontend/app/bot/**",
      "frontend/app/signals/**",
      "frontend/app/backtest/**",
      "frontend/app/performance/**",
      "frontend/hooks/useBot*",
      "frontend/hooks/useWebSocket*",
      "frontend/components/SignalFeed*",
      "frontend/components/AgentStatusCard*",
    ],
  },

  /* ---------------------------------------------------------------- */
  "platform-infra": {
    name: "platform-infra",
    role: "Platform Infrastructure Engineer",
    expertise: [
      "authentication (JWT / 2FA / OAuth)",
      "admin panel and role management",
      "payment integration (Stripe, Iyzico, PayTR, crypto)",
      "user settings and preferences",
      "marketplace backend",
      "internationalisation (i18n)",
      "database migrations",
    ],
    skillsBefore: ["brainstorming", "test-driven-development"],
    skillsAfter: [
      "verification-before-completion",
      "requesting-code-review",
      "simplify",
    ],
    rules: [
      "OWASP Top-10 compliance on every endpoint",
      "Never log tokens, passwords, card numbers, or PII",
      "Admin role checks must be enforced server-side, not client-only",
      "Payment webhooks must be idempotent (use idempotency keys)",
      "All state-changing forms require CSRF tokens",
      "Rate-limit auth endpoints (max 5 attempts / minute)",
    ],
    auditCriteria: [
      "No sensitive data appears in log output",
      "Admin-only routes have server-side guard middleware",
      "Webhook handlers use idempotency keys",
      "CSRF protection on all mutating endpoints",
      "All user input is validated and sanitised",
    ],
    domainPaths: [
      "backend/**",
      "database/**",
      "frontend/app/admin/**",
      "frontend/app/settings/**",
      "frontend/app/marketplace/**",
      "frontend/lib/auth*",
      "frontend/lib/i18n/**",
      "frontend/components/admin/**",
      "frontend/components/marketplace/**",
    ],
  },

  /* ---------------------------------------------------------------- */
  "frontend-ui": {
    name: "frontend-ui",
    role: "Frontend UI/UX Engineer",
    expertise: [
      "React 19 / Next.js 16 App Router",
      "Tailwind CSS 4 and design tokens",
      "responsive design (mobile-first)",
      "accessibility (WCAG 2.1 AA)",
      "micro-animations and transitions",
      "Core Web Vitals optimisation",
      "shadcn/ui component library",
    ],
    skillsBefore: ["brainstorming", "test-driven-development"],
    skillsAfter: [
      "verification-before-completion",
      "requesting-code-review",
      "simplify",
    ],
    rules: [
      "Every page must handle loading, empty, and error states",
      "Minimum touch target size is 44x44 px",
      "No horizontal scroll on any viewport width",
      "Text contrast ratio must be >= 4.5:1 (WCAG AA)",
      "Use design tokens from globals.css — no magic colour values",
      "Images must use next/image with explicit width/height",
      "Lazy-load any component bundle > 50 KB",
    ],
    auditCriteria: [
      "Responsive at 4 breakpoints: 375, 768, 1024, 1440 px",
      "Loading / empty / error states present on every async view",
      "CLS < 0.1 — no layout shifts from late-loading content",
      "Accessible: aria labels, focus rings, skip-to-content link",
      "Design tokens used — no raw hex or rgb values",
    ],
    domainPaths: [
      "frontend/app/layout.tsx",
      "frontend/app/page.tsx",
      "frontend/app/globals.css",
      "frontend/app/error.tsx",
      "frontend/app/global-error.tsx",
      "frontend/components/layout/**",
      "frontend/components/Footer*",
      "frontend/components/ui/**",
      "frontend/public/brand/**",
    ],
  },

  /* ---------------------------------------------------------------- */
  "education-games": {
    name: "education-games",
    role: "Education & Games Engineer",
    expertise: [
      "education hub architecture",
      "school curriculum module",
      "kids-safe learning mode",
      "7 interactive trading games",
      "React Three Fiber (3D)",
      "gamification (XP, levels, rewards)",
      "Dr. Wave AI tutor integration",
    ],
    skillsBefore: ["brainstorming", "test-driven-development"],
    skillsAfter: [
      "verification-before-completion",
      "requesting-code-review",
      "simplify",
    ],
    rules: [
      "Games must maintain 60 fps — profile before merging",
      "Persist game state to localStorage with versioned keys",
      "Debounce leaderboard writes (max 1 write / 2 seconds)",
      "No external links allowed in kids mode",
      "XP earned in games must reconcile with the global XP ledger",
      "Dispose all Three.js geometries, materials, and textures on unmount",
      "Every game must include: tutorial, scoring, leaderboard, reward flow",
    ],
    auditCriteria: [
      "60 fps verified — no dropped-frame warnings in profiler",
      "Game state persists across page reloads",
      "XP totals are consistent between game and profile",
      "Three.js resources disposed — no WebGL context leaks",
      "Kids mode: zero external navigation possible",
    ],
    domainPaths: [
      "frontend/app/education/**",
      "frontend/components/education/**",
      "frontend/lib/kids-slides*",
      "frontend/lib/games/**",
    ],
  },

  /* ---------------------------------------------------------------- */
  "marketing-seo": {
    name: "marketing-seo",
    role: "Marketing & SEO Engineer",
    expertise: [
      "blog CMS and content rendering",
      "technical SEO (meta, sitemap, canonical)",
      "social media integration",
      "marketing swarm orchestration",
      "content strategy automation",
      "analytics and conversion tracking",
    ],
    skillsBefore: ["brainstorming", "test-driven-development"],
    skillsAfter: [
      "verification-before-completion",
      "requesting-code-review",
      "simplify",
    ],
    rules: [
      "Every page needs unique <title>, <meta description>, and canonical URL",
      "OG image must be present and sized 1200x630",
      "Add JSON-LD structured data for articles, products, and FAQs",
      "Blog content must be XSS-safe — sanitise all HTML before render",
      "External links require rel='noopener noreferrer'",
      "Auto-generate sitemap.xml on every content change",
      "Lighthouse SEO score must be > 90",
    ],
    auditCriteria: [
      "Every route has unique title, description, and canonical meta tags",
      "JSON-LD structured data validates at schema.org validator",
      "No XSS vectors in rendered blog/marketing content",
      "sitemap.xml is complete and includes all public routes",
      "Social share previews render correctly (OG + Twitter cards)",
    ],
    domainPaths: [
      "frontend/app/blog/**",
      "frontend/app/blognews/**",
      "frontend/app/api/marketing/**",
      "frontend/components/marketing/**",
      "frontend/lib/blog*",
      "ai-engine/src/api/marketing_router*",
    ],
  },
};

/* ================================================================== */
/*  Helpers                                                            */
/* ================================================================== */

/**
 * Retrieve a blueprint by name.
 * Returns a generic fallback if the name is not recognised so the
 * Supervisor never crashes on an unknown agent type.
 */
export function getBlueprint(name: string): AgentBlueprint {
  if (name in BLUEPRINTS) {
    return BLUEPRINTS[name as AgentName];
  }

  // Generic fallback — still enforces superpowers protocol
  return {
    name: name as AgentName,
    role: `General Engineer (${name})`,
    expertise: ["full-stack development", "code review"],
    skillsBefore: ["brainstorming", "test-driven-development"],
    skillsAfter: [
      "verification-before-completion",
      "requesting-code-review",
      "simplify",
    ],
    rules: [
      "Follow existing project conventions",
      "Write tests for new functionality",
      "No `any` types without justification",
    ],
    auditCriteria: [
      "Tests exist",
      "No lint errors",
      "TypeScript strict mode passes",
    ],
    domainPaths: ["**/*"],
  };
}

/* ------------------------------------------------------------------ */

/**
 * Build a complete system prompt for an agent given its blueprint and
 * the task it has been assigned.
 *
 * Prompt structure:
 *   1. Identity & role
 *   2. Expertise context
 *   3. Hard rules (MUST follow)
 *   4. Superpowers skills protocol (before + after)
 *   5. The actual task
 */
export function generateAgentPrompt(
  blueprint: AgentBlueprint,
  task: Pick<Task, "title" | "description" | "scopePaths">,
): string {
  const sections: string[] = [];

  // 1 — Identity
  sections.push(
    `# Role\nYou are **${blueprint.role}** (agent: ${blueprint.name}).`,
  );

  // 2 — Expertise
  sections.push(
    `# Expertise\n${blueprint.expertise.map((e: string) => `- ${e}`).join("\n")}`,
  );

  // 3 — Rules
  sections.push(
    `# Rules — you MUST follow every rule below\n${blueprint.rules.map((r: string, i: number) => `${i + 1}. ${r}`).join("\n")}`,
  );

  // 4 — Superpowers skills protocol
  const beforeList = blueprint.skillsBefore
    .map((s: string) => `  /${s}`)
    .join("\n");
  const afterList = blueprint.skillsAfter
    .map((s: string) => `  /${s}`)
    .join("\n");

  sections.push(
    [
      "# Superpowers Skills Protocol",
      "Before starting implementation, run these skills:",
      beforeList,
      "",
      "After implementation is complete, run these skills:",
      afterList,
    ].join("\n"),
  );

  // 5 — Task
  const scopeNote =
    task.scopePaths && task.scopePaths.length > 0
      ? `\n\nExpected file scope:\n${task.scopePaths.map((p: string) => `- ${p}`).join("\n")}`
      : "";

  sections.push(
    `# Task\n**${task.title}**\n\n${task.description}${scopeNote}`,
  );

  return sections.join("\n\n");
}
