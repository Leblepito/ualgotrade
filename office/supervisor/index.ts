/* ------------------------------------------------------------------ */
/*  Virtual Office Supervisor — Daemon Entry Point                   */
/* ------------------------------------------------------------------ */

import http from "node:http";
import path from "node:path";
import { OfficeState } from "./state.js";
import { Orchestrator } from "./orchestrator.js";
import { MasterConsultant } from "./master-consultant.js";
import { OfficeWSServer } from "./ws-server.js";
import { ProjectWatcher } from "./watcher.js";
import { STATE_FILE, WS_PORT } from "./config.js";

const PROJECT_ROOT =
  process.env.OFFICE_PROJECT_ROOT ||
  path.resolve(import.meta.dirname ?? ".", "../..");

const BROADCAST_INTERVAL_MS = 5_000;
const HEALTH_PORT = 3335;

process.title = "u2algo-supervisor";

async function main(): Promise<void> {
  const bootTime = new Date().toISOString();
  console.log(`=== Virtual Office Supervisor starting === (${bootTime})`);
  console.log(`  Project root: ${PROJECT_ROOT}`);
  console.log(`  PID: ${process.pid}`);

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

  /* 3b. Master Consultant ------------------------------------------- */
  const master = new MasterConsultant(state, wsServer);
  orchestrator.setMaster(master);
  console.log("   Master Consultant: ready (trading + marketing expert)");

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

  /* 5. Health check HTTP endpoint ----------------------------------- */
  const healthServer = http.createServer((_req, res) => {
    const status = {
      service: "u2algo-supervisor",
      status: "ok",
      uptime: process.uptime(),
      bootTime,
      pid: process.pid,
      agents: state.getAllAgents().length,
      rooms: state.getAllRooms().length,
      wsPort: WS_PORT,
      projectRoot: PROJECT_ROOT,
    };
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify(status, null, 2));
  });

  healthServer.listen(HEALTH_PORT, () => {
    console.log(`[boot] Health endpoint: http://localhost:${HEALTH_PORT}/health`);
  });

  /* 6. Periodic broadcast ------------------------------------------- */
  const broadcastTimer = setInterval(() => {
    wsServer.broadcastState();
    state.save();
  }, BROADCAST_INTERVAL_MS);

  /* 7. Graceful shutdown -------------------------------------------- */
  const shutdown = async (): Promise<void> => {
    console.log("\n[shutdown] Graceful shutdown initiated...");
    clearInterval(broadcastTimer);
    await watcher.stop();
    wsServer.stop();
    healthServer.close();
    state.save();
    console.log("[shutdown] State saved. Goodbye.");
    process.exit(0);
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);

  console.log("=== Virtual Office Supervisor running ===");
  console.log(`  WebSocket: ws://localhost:${WS_PORT}`);
  console.log(`  Health:    http://localhost:${HEALTH_PORT}/health`);
  console.log(`  Agents:    ${state.getAllAgents().length}`);
  console.log(`  Rooms:     ${state.getAllRooms().length}`);
  console.log(`  Mode:      daemon (pm2 managed)\n`);
}

main().catch((err) => {
  console.error("[fatal]", err);
  process.exit(1);
});
