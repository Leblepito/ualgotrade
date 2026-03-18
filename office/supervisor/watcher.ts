/* ------------------------------------------------------------------ */
/*  Virtual Office Supervisor — File Watcher                         */
/* ------------------------------------------------------------------ */

import { watch, type FSWatcher } from "chokidar";
import { execSync } from "node:child_process";
import path from "node:path";
import { DOMAIN_MAP } from "./config.js";

export type FileChangeHandler = (
  event: "add" | "change" | "unlink",
  filePath: string,
  domain: string | null,
) => void;

/**
 * Watches project directories for file changes and maps each change
 * to its domain using the patterns defined in config.ts.
 *
 * NOTE: Only watches frontend/ directory.  backend/ and ai-engine/
 * are excluded — those domains are event-driven, not file-watch-driven.
 */
export class ProjectWatcher {
  private watcher: FSWatcher | null = null;
  private handler: FileChangeHandler | null = null;
  private readonly projectRoot: string;

  constructor(projectRoot: string) {
    this.projectRoot = projectRoot;
  }

  /* ---------------------------------------------------------------- */
  /*  Lifecycle                                                       */
  /* ---------------------------------------------------------------- */

  start(handler: FileChangeHandler): void {
    this.handler = handler;

    const watchPaths = [path.join(this.projectRoot, "frontend")];

    this.watcher = watch(watchPaths, {
      ignored: [
        "**/node_modules/**",
        "**/.next/**",
        "**/dist/**",
        "**/.git/**",
      ],
      persistent: true,
      ignoreInitial: true,
      awaitWriteFinish: {
        stabilityThreshold: 300,
        pollInterval: 100,
      },
    });

    this.watcher.on("add", (fp) => this.onFileEvent("add", fp));
    this.watcher.on("change", (fp) => this.onFileEvent("change", fp));
    this.watcher.on("unlink", (fp) => this.onFileEvent("unlink", fp));

    this.log("Watcher started — monitoring frontend/");
  }

  async stop(): Promise<void> {
    if (this.watcher) {
      await this.watcher.close();
      this.watcher = null;
      this.log("Watcher stopped");
    }
  }

  /* ---------------------------------------------------------------- */
  /*  Event handling                                                  */
  /* ---------------------------------------------------------------- */

  private onFileEvent(event: "add" | "change" | "unlink", filePath: string): void {
    const relative = path.relative(this.projectRoot, filePath).replace(/\\/g, "/");
    const domain = this.detectDomain(relative);
    this.log(`${event}: ${relative} -> domain: ${domain ?? "unknown"}`);
    this.handler?.(event, relative, domain);
  }

  /* ---------------------------------------------------------------- */
  /*  Domain detection                                                */
  /* ---------------------------------------------------------------- */

  /**
   * Match a relative file path against DOMAIN_MAP path patterns.
   * Returns the first matching domain key, or null.
   */
  detectDomain(relativePath: string): string | null {
    for (const [domain, cfg] of Object.entries(DOMAIN_MAP)) {
      for (const pattern of cfg.pathPatterns) {
        const prefix = pattern.replace("/**", "").replace("/*", "");
        if (relativePath.startsWith(prefix)) {
          return domain;
        }
      }
    }
    return null;
  }

  /* ---------------------------------------------------------------- */
  /*  Git helpers                                                     */
  /* ---------------------------------------------------------------- */

  /** Return current git status (short format). */
  gitStatus(): string {
    try {
      return execSync("git status --short", {
        cwd: this.projectRoot,
        encoding: "utf-8",
        timeout: 5_000,
      }).trim();
    } catch {
      return "";
    }
  }

  /** Return recent git log entries (one-line format). */
  gitLog(count = 5): string {
    try {
      return execSync(`git log --oneline -n ${count}`, {
        cwd: this.projectRoot,
        encoding: "utf-8",
        timeout: 5_000,
      }).trim();
    } catch {
      return "";
    }
  }

  /* ---------------------------------------------------------------- */
  /*  Internal logging                                                */
  /* ---------------------------------------------------------------- */

  private log(text: string): void {
    const ts = new Date().toISOString().slice(11, 19);
    console.log(`[office-watch ${ts}] ${text}`);
  }
}
