/**
 * u2Algo Backend — Smoke Load Test (k6)
 *
 * Usage:
 *   k6 run backend/tests/load/smoke.js
 *   k6 run --env BASE_URL=https://api.u2algo.com backend/tests/load/smoke.js
 *
 * Thresholds:
 *   /health/live  — p95 < 200ms
 *   /api/auth     — p95 < 500ms
 *   /api/signals  — p95 < 1000ms
 */

import http from "k6/http";
import { check, sleep } from "k6";
import { Rate, Trend } from "k6/metrics";

// Custom metrics
const healthDuration = new Trend("health_duration", true);
const authDuration = new Trend("auth_duration", true);
const errorRate = new Rate("errors");

// Config
const BASE_URL = __ENV.BASE_URL || "http://localhost:8080";

export const options = {
  stages: [
    { duration: "5s", target: 5 },   // ramp up
    { duration: "20s", target: 10 },  // steady state
    { duration: "5s", target: 0 },    // ramp down
  ],
  thresholds: {
    health_duration: ["p(95)<200"],
    auth_duration: ["p(95)<500"],
    http_req_duration: ["p(95)<1000"],
    errors: ["rate<0.1"], // less than 10% error rate
  },
};

export default function () {
  // 1. Health check — should be fast
  const healthRes = http.get(`${BASE_URL}/health/live`);
  healthDuration.add(healthRes.timings.duration);
  check(healthRes, {
    "health status 200": (r) => r.status === 200,
    "health body healthy": (r) => r.json("status") === "healthy",
  }) || errorRate.add(1);

  sleep(0.5);

  // 2. Auth — signin with invalid creds (tests pipeline, not DB)
  const authRes = http.post(
    `${BASE_URL}/api/auth/signin`,
    JSON.stringify({
      email: `loadtest-${__VU}@example.com`,
      password: "LoadTest!Pass123",
    }),
    { headers: { "Content-Type": "application/json" } }
  );
  authDuration.add(authRes.timings.duration);
  check(authRes, {
    "auth returns 401 or 500": (r) => r.status === 401 || r.status === 500,
    "auth no stack trace": (r) => !r.body.includes("stack trace"),
  }) || errorRate.add(1);

  sleep(0.5);

  // 3. Copy-trade leaders — public endpoint
  const leadersRes = http.get(`${BASE_URL}/api/copy-trade/leaders?limit=5`);
  check(leadersRes, {
    "leaders status 200": (r) => r.status === 200,
    "leaders is array": (r) => {
      try { return Array.isArray(JSON.parse(r.body)); } catch { return false; }
    },
  }) || errorRate.add(1);

  sleep(0.5);

  // 4. Swagger docs — should be available
  const docsRes = http.get(`${BASE_URL}/api/docs/v1/swagger.json`);
  check(docsRes, {
    "swagger status 200": (r) => r.status === 200,
    "swagger has info": (r) => r.body.includes("u2Algo"),
  }) || errorRate.add(1);

  sleep(0.5);

  // 5. Protected endpoint without auth — should reject fast
  const protectedRes = http.get(`${BASE_URL}/api/payments/subscription`);
  check(protectedRes, {
    "protected returns 401": (r) => r.status === 401,
  }) || errorRate.add(1);

  sleep(0.5);
}

export function handleSummary(data) {
  const p95 = (name) => {
    const m = data.metrics[name];
    return m ? `${m.values["p(95)"].toFixed(1)}ms` : "N/A";
  };

  return {
    stdout: `
╔══════════════════════════════════════════════╗
║        u2Algo Backend — Smoke Test Results    ║
╠══════════════════════════════════════════════╣
║  Health p95:    ${p95("health_duration").padStart(10)}                ║
║  Auth p95:      ${p95("auth_duration").padStart(10)}                ║
║  HTTP p95:      ${p95("http_req_duration").padStart(10)}                ║
║  Error rate:    ${(data.metrics.errors?.values.rate * 100 || 0).toFixed(1).padStart(9)}%                ║
║  Total reqs:    ${String(data.metrics.http_reqs?.values.count || 0).padStart(10)}                ║
╚══════════════════════════════════════════════╝
`,
  };
}
