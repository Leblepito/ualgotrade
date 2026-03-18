/**
 * office/supervisor/auditor.ts
 * Auditor — reviews agent work against blueprint audit criteria,
 * checks domain scope violations, and broadcasts results via WebSocket.
 */

import { getBlueprint, BLUEPRINTS } from "./blueprints.js";
import type {
  AgentBlueprint,
  AgentName,
  AuditResult,
  Task,
  WsEvent,
} from "./types.js";

/* ================================================================== */
/*  Helpers                                                            */
/* ================================================================== */

/**
 * Minimal glob-style matcher. Supports `*` (single segment) and `**`
 * (any depth). Good enough for domain-path checks without pulling in
 * a heavy dependency.
 */
function matchGlob(pattern: string, filePath: string): boolean {
  // Normalise separators
  const normPattern = pattern.replace(/\\/g, "/");
  const normPath = filePath.replace(/\\/g, "/");

  // Convert glob to regex
  const regexStr = normPattern
    .replace(/[.+^${}()|[\]]/g, "\\$&") // escape regex specials (not * / ?)
    .replace(/\*\*/g, "{{GLOBSTAR}}")
    .replace(/\*/g, "[^/]*")
    .replace(/\?/g, "[^/]")
    .replace(/\{\{GLOBSTAR\}\}/g, ".*");

  return new RegExp(`^${regexStr}$`).test(normPath);
}

/**
 * Check whether a file falls within an agent's domain paths.
 */
function isInDomain(domainPaths: string[], filePath: string): boolean {
  return domainPaths.some((pattern) => matchGlob(pattern, filePath));
}

/* ================================================================== */
/*  WebSocket broadcaster (pluggable)                                  */
/* ================================================================== */

type BroadcastFn = (event: WsEvent<AuditResult>) => void;

let _broadcast: BroadcastFn = () => {
  /* no-op until setBroadcast is called */
};

/**
 * Inject the WebSocket broadcast function at runtime so the auditor
 * stays decoupled from any specific WS implementation.
 */
export function setBroadcast(fn: BroadcastFn): void {
  _broadcast = fn;
}

/* ================================================================== */
/*  Auditor                                                            */
/* ================================================================== */

export class Auditor {
  /* -------------------------------------------------------------- */
  /*  Core audit                                                     */
  /* -------------------------------------------------------------- */

  /**
   * Run an audit for a given agent against the files it changed.
   *
   * The method:
   *   1. Resolves the agent's blueprint (falls back to generic).
   *   2. Checks every changed file against domain scope.
   *   3. Evaluates each audit criterion (currently structural).
   *   4. Computes a 0-100 score.
   *   5. Broadcasts the result over WebSocket.
   */
  audit(
    agentId: string,
    agentName: AgentName | string,
    taskId: string,
    changedFiles: string[],
  ): AuditResult {
    const blueprint = getBlueprint(agentName);
    const passed: string[] = [];
    const failed: string[] = [];
    const warnings: string[] = [];

    // ---- Domain scope check ----
    const outOfScope = changedFiles.filter(
      (f) => !isInDomain(blueprint.domainPaths, f),
    );

    if (outOfScope.length > 0) {
      warnings.push(
        `Files outside agent domain: ${outOfScope.join(", ")}`,
      );
    }

    if (outOfScope.length === 0 && changedFiles.length > 0) {
      passed.push("All changed files are within agent domain scope");
    }

    // ---- Audit criteria (structural checks) ----
    for (const criterion of blueprint.auditCriteria) {
      // At this layer we record criteria as pending-verification.
      // The Supervisor will feed `generateAuditPrompt` output to an
      // LLM for deep semantic checking; here we mark them so the
      // result object is complete.
      warnings.push(`Requires review: ${criterion}`);
    }

    // ---- File count sanity ----
    if (changedFiles.length === 0) {
      failed.push("No files were changed — task may be incomplete");
    } else {
      passed.push(`${changedFiles.length} file(s) changed`);
    }

    // ---- Score calculation ----
    const score = this.calculateScore(passed, failed, warnings);

    const result: AuditResult = {
      agentId,
      agentName: blueprint.name,
      taskId,
      passed,
      failed,
      warnings,
      score,
      timestamp: new Date().toISOString(),
    };

    // ---- Broadcast ----
    _broadcast({
      type: "audit:result",
      payload: result,
      ts: result.timestamp,
    });

    return result;
  }

  /* -------------------------------------------------------------- */
  /*  Prompt generation                                              */
  /* -------------------------------------------------------------- */

  /**
   * Generate a prompt the Supervisor can send to an LLM to perform a
   * deep audit of the agent's work.
   */
  generateAuditPrompt(
    agentName: AgentName | string,
    task: Pick<Task, "title" | "description">,
    changedFiles: string[],
  ): string {
    const blueprint = getBlueprint(agentName);

    const sections: string[] = [];

    sections.push(
      "# Audit Review Request",
      `You are auditing the work of **${blueprint.role}** (${blueprint.name}).`,
    );

    sections.push(
      "## Task that was assigned",
      `**${task.title}**`,
      task.description,
    );

    sections.push(
      "## Files changed",
      changedFiles.map((f) => `- \`${f}\``).join("\n") || "_none_",
    );

    sections.push(
      "## Domain scope",
      `Allowed patterns:\n${blueprint.domainPaths.map((p: string) => `- \`${p}\``).join("\n")}`,
      "",
      "Flag any file that falls outside these patterns.",
    );

    sections.push(
      "## Audit criteria — check each one",
      blueprint.auditCriteria.map((c: string, i: number) => `${i + 1}. ${c}`).join("\n"),
    );

    sections.push(
      "## Output format",
      [
        "Return a JSON object with this shape:",
        "```json",
        "{",
        '  "passed": ["criterion that passed", ...],',
        '  "failed": ["criterion that failed with reason", ...],',
        '  "warnings": ["non-blocking observation", ...],',
        '  "score": 0-100',
        "}",
        "```",
      ].join("\n"),
    );

    return sections.join("\n\n");
  }

  /* -------------------------------------------------------------- */
  /*  Score helpers                                                   */
  /* -------------------------------------------------------------- */

  private calculateScore(
    passed: string[],
    failed: string[],
    warnings: string[],
  ): number {
    const total = passed.length + failed.length;
    if (total === 0) return 50; // indeterminate

    // Base score from pass/fail ratio
    const baseScore = Math.round((passed.length / total) * 100);

    // Deduct up to 20 points for warnings (2 pts each, capped)
    const warningPenalty = Math.min(warnings.length * 2, 20);

    return Math.max(0, Math.min(100, baseScore - warningPenalty));
  }
}

/* ================================================================== */
/*  Singleton export                                                   */
/* ================================================================== */

export const auditor = new Auditor();
