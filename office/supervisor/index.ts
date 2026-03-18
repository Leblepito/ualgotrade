/* ------------------------------------------------------------------ */
/*  Virtual Office Supervisor — Daemon Entry Point                   */
/* ------------------------------------------------------------------ */

import path from "node:path";
import { OfficeState } from "./state.js";
import { Orchestrator } from "./orchestrator.js";
import { OfficeWSServer } from "./ws-server.js";
import { ProjectWatcher } from "./watcher.js";
import { STATE_FILE, WS_PORT } from "./config.js";

const PROJECT_ROOT = path.resolve(import.meta.dirname ?? ".", "../..");
const BROADCAST_INTERVAL_MS = 5_000;

async function main(): Promise<void> {
  console.log("=== Virtual Office Supervisor starting ===");

  /* 1. State -------------------------------------------------------- */
  const state = new OfficeState(STATE_FILE);
  state.load();
  console.log("[boot] State loaded from", STATE_FILE);

  /* 2. Orchestrator ------------------------------------------------- */
  const orchestrator = new Orchestrator(state);
  orchestrator.boot();
  state.save();
  console.log(
    `[boot] Orchestrator ready — ${state.getAllAgents().length} agents, ${state.getAllRooms().length} rooms`,
  );

  /* 3. WebSocket server --------------------------------------------- */
  const wsServer = new OfficeWSServer(state, orchestrator, WS_PORT);
  wsServer.start();

  /* 4. File watcher ------------------------------------------------- */
  const watcher = new ProjectWatcher(PROJECT_ROOT);
  watcher.start((event, filePath, domain) => {
    wsServer.broadcast({
      kind: "log",
      text: `[watcher] ${event} ${filePath} (domain: ${domain ?? "?"})`,
      level: "info",
    });

    // Auto-wake sleeping agents when their domain has activity
    if (domain) {
      for (const agent of orchestrator.findByDomain(domain)) {
        if (agent.status === "sleeping") {
          orchestrator.wakeAgent(agent.id);
          wsServer.broadcast({
            kind: "agent-update",
            agent: state.getAgent(agent.id)!,
          });
          wsServer.broadcast({
            kind: "log",
            text: `[orchestrator] Auto-woke ${agent.name} due to ${domain} activity`,
            level: "info",
          });
        }
      }
    }
  });

  /* 5. Periodic broadcast ------------------------------------------- */
  const broadcastTimer = setInterval(() => {
    wsServer.broadcastState();
    state.save();
  }, BROADCAST_INTERVAL_MS);

  /* 6. Graceful shutdown -------------------------------------------- */
  const shutdown = async (): Promise<void> => {
    console.log("\n[shutdown] Graceful shutdown initiated...");
    clearInterval(broadcastTimer);
    await watcher.stop();
    wsServer.stop();
    state.save();
    console.log("[shutdown] State saved. Goodbye.");
    process.exit(0);
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);

  console.log("=== Virtual Office Supervisor running ===");
  console.log(`  WebSocket: ws://localhost:${WS_PORT}`);
  console.log(`  Agents:    ${state.getAllAgents().length}`);
  console.log(`  Rooms:     ${state.getAllRooms().length}`);
  console.log("  Press Ctrl+C to stop.\n");
}

main().catch((err) => {
  console.error("[fatal]", err);
  process.exit(1);
});
