/**
 * office/supervisor/subagent-manager.ts
 * Manages temporary sub-agents spawned by team agents.
 * Each team agent can have at most MAX_SUB_AGENTS active sub-agents.
 */

import type { AgentBlueprint, SubAgent } from "./types.js";

const MAX_SUB_AGENTS = 3;

let nextId = 1;

export class SubagentManager {
  /** parentId → Set of sub-agent IDs */
  private ownership = new Map<string, Set<string>>();
  /** subAgentId → SubAgent record */
  private subagents = new Map<string, SubAgent>();
  /** Optional blueprint lookup for prompt generation */
  private blueprints = new Map<string, AgentBlueprint>();

  /* ---------- blueprint registration (optional) ---------- */

  registerBlueprint(agentId: string, bp: AgentBlueprint): void {
    this.blueprints.set(agentId, bp);
  }

  /* ---------- public API ---------- */

  canCreateSubagent(teamAgentId: string): boolean {
    const owned = this.ownership.get(teamAgentId);
    return !owned || owned.size < MAX_SUB_AGENTS;
  }

  createSubagent(
    teamAgentId: string,
    name: string,
    task: string,
    domain?: string[],
  ): SubAgent {
    if (!this.canCreateSubagent(teamAgentId)) {
      throw new Error(
        `Agent ${teamAgentId} already has ${MAX_SUB_AGENTS} active sub-agents`,
      );
    }

    const id = `sub-${nextId++}`;
    const parentBp = this.blueprints.get(teamAgentId);

    const sub: SubAgent = {
      id,
      parentId: teamAgentId,
      name,
      task,
      domain: domain ?? parentBp?.domainPaths ?? [],
      createdAt: new Date().toISOString(),
    };

    this.subagents.set(id, sub);

    if (!this.ownership.has(teamAgentId)) {
      this.ownership.set(teamAgentId, new Set());
    }
    this.ownership.get(teamAgentId)!.add(id);

    return sub;
  }

  getSubagentPrompt(teamAgentId: string, task: string): string {
    const bp = this.blueprints.get(teamAgentId);
    const header = bp
      ? `You are a temporary sub-agent of "${bp.name}" (${bp.role}).`
      : `You are a temporary sub-agent.`;

    const rules = [
      "Complete the assigned task only — do not expand scope.",
      "Do not create other sub-agents.",
      "Report results back to your parent agent when done.",
    ];

    if (bp?.rules) {
      rules.push(...bp.rules);
    }

    return [
      header,
      "",
      `## Task`,
      task,
      "",
      `## Rules`,
      ...rules.map((r) => `- ${r}`),
    ].join("\n");
  }

  completeSubagent(subAgentId: string): boolean {
    const sub = this.subagents.get(subAgentId);
    if (!sub) return false;

    this.subagents.delete(subAgentId);
    const owned = this.ownership.get(sub.parentId);
    if (owned) {
      owned.delete(subAgentId);
      if (owned.size === 0) {
        this.ownership.delete(sub.parentId);
      }
    }
    return true;
  }

  getSubagentsOf(teamAgentId: string): SubAgent[] {
    const owned = this.ownership.get(teamAgentId);
    if (!owned) return [];
    return [...owned]
      .map((id) => this.subagents.get(id))
      .filter((s): s is SubAgent => s !== undefined);
  }
}
