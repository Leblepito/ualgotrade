/* ------------------------------------------------------------------ */
/*  Virtual Office Supervisor — Configuration                        */
/* ------------------------------------------------------------------ */

import path from "node:path";
import type { DomainConfig } from "./types.js";

/** WebSocket port for supervisor <-> 3D UI communication */
export const WS_PORT = 3334;

/** Port the 3D office front-end runs on (for reference) */
export const OFFICE_3D_PORT = 3333;

/** Path to the JSON file used for state persistence */
export const STATE_FILE = path.resolve(
  process.cwd(),
  ".office-state.json",
);

/** Number of successful reviews before a contract agent is promoted */
export const PROMOTE_THRESHOLD = 3;

/* ------------------------------------------------------------------ */
/*  Agent roster                                                      */
/* ------------------------------------------------------------------ */

export interface AgentSeed {
  name: string;
  domain: string;
  skills: string[];
}

/** Permanent agents — always present in the office */
export const PERMANENT_AGENTS: AgentSeed[] = [
  {
    name: "trading-core",
    domain: "trading",
    skills: ["python", "binance-api", "risk-management", "backtesting"],
  },
  {
    name: "platform-infra",
    domain: "infra",
    skills: ["dotnet", "docker", "postgres", "ci-cd"],
  },
  {
    name: "frontend-ui",
    domain: "frontend",
    skills: ["react", "nextjs", "tailwind", "typescript"],
  },
  {
    name: "education-games",
    domain: "education",
    skills: ["gamification", "react", "content-design", "i18n"],
  },
];

/** Contract agents — hired per sprint, can be promoted */
export const CONTRACT_AGENTS: AgentSeed[] = [
  {
    name: "marketing-seo",
    domain: "marketing",
    skills: ["seo", "copywriting", "social-media", "analytics"],
  },
];

/* ------------------------------------------------------------------ */
/*  Domain map                                                        */
/* ------------------------------------------------------------------ */

export const DOMAIN_MAP: Record<string, DomainConfig> = {
  trading: {
    name: "Trading Core",
    pathPatterns: ["ai-engine/**", "bots/**"],
    defaultRoom: "trading-floor",
  },
  infra: {
    name: "Platform Infrastructure",
    pathPatterns: ["backend/**", "database/**", "deploy*", "docker*"],
    defaultRoom: "server-room",
  },
  frontend: {
    name: "Frontend UI",
    pathPatterns: ["frontend/**"],
    defaultRoom: "design-studio",
  },
  education: {
    name: "Education & Games",
    pathPatterns: ["school/**", "games/**", "frontend/app/education/**"],
    defaultRoom: "classroom",
  },
  marketing: {
    name: "Marketing & SEO",
    pathPatterns: [
      "frontend/app/blog/**",
      "frontend/app/blognews/**",
      "docs/marketing/**",
    ],
    defaultRoom: "war-room",
  },
};
