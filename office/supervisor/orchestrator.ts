/* ------------------------------------------------------------------ */
/*  Virtual Office Supervisor — Orchestrator                         */
/* ------------------------------------------------------------------ */

import crypto from "node:crypto";
import type { Agent } from "./types.js";
import type { OfficeState } from "./state.js";
import {
  PERMANENT_AGENTS,
  CONTRACT_AGENTS,
  PROMOTE_THRESHOLD,
  DOMAIN_MAP,
  type AgentSeed,
} from "./config.js";

/**
 * Orchestrator manages the agent lifecycle: booting, waking, promoting,
 * creating temporary helpers, and domain-based lookups.
 */
export class Orchestrator {
  constructor(private readonly state: OfficeState) {}

  /* ---------------------------------------------------------------- */
  /*  Boot                                                            */
  /* ---------------------------------------------------------------- */

  /** Initialise all permanent and contract agents + default rooms. */
  boot(): void {
    // Create default rooms from domain map
    for (const [key, cfg] of Object.entries(DOMAIN_MAP)) {
      const roomId = `room-${cfg.defaultRoom}`;
      if (!this.state.getRoom(roomId)) {
        this.state.addRoom({
          id: roomId,
          name: cfg.defaultRoom,
          status: "empty",
          assignedAgents: [],
          domain: key,
          createdAt: new Date().toISOString(),
        });
      }
    }

    // Boot permanent agents (idle)
    for (const seed of PERMANENT_AGENTS) {
      this.bootAgent(seed, "permanent", "idle");
    }

    // Boot contract agents (sleeping)
    for (const seed of CONTRACT_AGENTS) {
      this.bootAgent(seed, "contract", "sleeping");
    }
  }

  private bootAgent(
    seed: AgentSeed,
    type: Agent["type"],
    status: Agent["status"],
  ): void {
    const id = `agent-${seed.name}`;
    if (this.state.getAgent(id)) return; // already exists

    const roomId = DOMAIN_MAP[seed.domain]
      ? `room-${DOMAIN_MAP[seed.domain].defaultRoom}`
      : null;

    this.state.addAgent({
      id,
      name: seed.name,
      type,
      status,
      domain: seed.domain,
      currentRoom: type === "permanent" ? roomId : null,
      skills: seed.skills,
      promotionScore: 0,
      lastActive: new Date().toISOString(),
    });
  }

  /* ---------------------------------------------------------------- */
  /*  Wake / Promote                                                  */
  /* ---------------------------------------------------------------- */

  /** Wake a sleeping agent to idle status. */
  wakeAgent(agentId: string): boolean {
    const agent = this.state.getAgent(agentId);
    if (!agent || agent.status !== "sleeping") return false;

    const roomId = DOMAIN_MAP[agent.domain]
      ? `room-${DOMAIN_MAP[agent.domain].defaultRoom}`
      : null;

    this.state.updateAgent(agentId, {
      status: "idle",
      currentRoom: roomId,
      lastActive: new Date().toISOString(),
    });
    return true;
  }

  /**
   * Attempt to promote a contract agent to permanent.
   * Returns true if promotion succeeded (score >= threshold after +1).
   */
  promote(agentId: string): boolean {
    const agent = this.state.getAgent(agentId);
    if (!agent || agent.type !== "contract") return false;

    const newScore = agent.promotionScore + 1;
    if (newScore >= PROMOTE_THRESHOLD) {
      this.state.updateAgent(agentId, {
        type: "permanent",
        promotionScore: newScore,
        lastActive: new Date().toISOString(),
      });
      return true;
    }

    this.state.updateAgent(agentId, { promotionScore: newScore });
    return false;
  }

  /* ---------------------------------------------------------------- */
  /*  Lookup                                                          */
  /* ---------------------------------------------------------------- */

  /** Find all agents assigned to a given domain. */
  findByDomain(domain: string): Agent[] {
    return this.state.getAllAgents().filter((a) => a.domain === domain);
  }

  /* ---------------------------------------------------------------- */
  /*  Temporary agents                                                */
  /* ---------------------------------------------------------------- */

  /** Spin up a short-lived helper agent. */
  createTemporary(
    name: string,
    domain: string,
    skills: string[],
  ): Agent {
    const id = `agent-tmp-${crypto.randomUUID().slice(0, 8)}`;
    const roomId = DOMAIN_MAP[domain]
      ? `room-${DOMAIN_MAP[domain].defaultRoom}`
      : null;

    const agent: Agent = {
      id,
      name,
      type: "temporary",
      status: "idle",
      domain,
      currentRoom: roomId,
      skills,
      promotionScore: 0,
      lastActive: new Date().toISOString(),
    };

    this.state.addAgent(agent);
    return agent;
  }

  /* ---------------------------------------------------------------- */
  /*  Prompt generation (placeholder for future LLM integration)      */
  /* ---------------------------------------------------------------- */

  /** Generate a system prompt for a given agent based on its role. */
  generatePrompt(agentId: string): string {
    const agent = this.state.getAgent(agentId);
    if (!agent) return "";

    const domainCfg = DOMAIN_MAP[agent.domain];
    const domainName = domainCfg?.name ?? agent.domain;

    return [
      `You are ${agent.name}, a ${agent.type} agent in the u2Algo virtual office.`,
      `Domain: ${domainName}.`,
      `Skills: ${agent.skills.join(", ")}.`,
      `Status: ${agent.status}.`,
      agent.currentRoom
        ? `Current room: ${agent.currentRoom}.`
        : "Not assigned to a room.",
    ].join("\n");
  }
}
