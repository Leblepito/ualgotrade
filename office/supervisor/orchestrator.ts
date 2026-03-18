/* ------------------------------------------------------------------ */
/*  Virtual Office Supervisor — Orchestrator                         */
/* ------------------------------------------------------------------ */

import crypto from "node:crypto";
import type { Agent } from "./types.js";
import type { OfficeState } from "./state.js";
import type {
  MasterConsultant,
  ConsultationRequest,
  ConsultationResponse,
} from "./master-consultant.js";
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
  private master: MasterConsultant | null = null;

  constructor(private readonly state: OfficeState) {}

  /** Inject the Master Consultant (called after both are constructed). */
  setMaster(master: MasterConsultant): void {
    this.master = master;
  }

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
  /*  Master Consultation                                              */
  /* ---------------------------------------------------------------- */

  /**
   * Before asking the user a question, consult the Master Consultant.
   * If Master answers with confidence > 70 and does not escalate,
   * the answer is used directly. Otherwise, a PendingAction is created
   * for user review.
   */
  async consultBeforeAsking(
    question: string,
    context: string,
    from: string,
  ): Promise<{ answered: boolean; response?: ConsultationResponse }> {
    if (!this.master) {
      // Master not yet initialised — fall through to user
      this.state.addPendingAction({
        id: crypto.randomUUID(),
        type: "wake",
        payload: { question, from, context },
        createdAt: new Date().toISOString(),
      });
      return { answered: false };
    }

    const request: ConsultationRequest = {
      id: crypto.randomUUID(),
      from,
      question,
      context,
      urgency: "medium",
      timestamp: Date.now(),
    };

    const response = await this.master.consult(request);

    if (!response.escalateToUser && response.confidence > 70) {
      return { answered: true, response };
    }

    // Escalate to user via pending action
    this.state.addPendingAction({
      id: crypto.randomUUID(),
      type: "wake",
      payload: { question, from, context, masterReasoning: response.reasoning },
      createdAt: new Date().toISOString(),
    });
    return { answered: false };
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
