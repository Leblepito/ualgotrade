import http from 'k6/http';
import { check, sleep, group } from 'k6';
import { Rate, Trend } from 'k6/metrics';

// ---------------------------------------------------------------------------
// u2Algo AI Engine Load Test — /health, /api/v1/analyze, /api/v1/signals
// Lower VU count because AI inference is expensive.
// ---------------------------------------------------------------------------

const BASE_URL =
  __ENV.AI_ENGINE_URL || __ENV.BASE_URL || 'https://ai.u2algo.com';
const AI_SECRET = __ENV.AI_ENGINE_SECRET || '';

const errorRate = new Rate('errors');
const healthDuration = new Trend('ai_health_duration', true);
const analyzeDuration = new Trend('ai_analyze_duration', true);
const signalsDuration = new Trend('ai_signals_duration', true);

export const options = {
  stages: [
    { duration: '2m', target: 20 }, // ramp up to 20 VUs
    { duration: '5m', target: 20 }, // hold at 20 VUs
    { duration: '1m', target: 0 },  // ramp down
  ],
  thresholds: {
    ai_health_duration: ['p(95)<1000'],   // health: p95 < 1 s
    ai_analyze_duration: ['p(95)<5000'],  // AI inference: p95 < 5 s
    ai_signals_duration: ['p(95)<5000'],  // AI signals: p95 < 5 s
    errors: ['rate<0.05'],                // allow up to 5 % errors (AI can be flaky under load)
  },
};

// ---- helpers --------------------------------------------------------------

function authHeaders() {
  const h = { 'Content-Type': 'application/json' };
  if (AI_SECRET) {
    h['X-AI-Engine-Secret'] = AI_SECRET;
  }
  return { headers: h };
}

// ---- scenario -------------------------------------------------------------

export default function () {
  // 1. Health check
  group('ai-health', () => {
    const res = http.get(`${BASE_URL}/health`);
    healthDuration.add(res.timings.duration);

    const ok = check(res, {
      'AI health status 200': (r) => r.status === 200,
    });
    errorRate.add(!ok);
  });

  sleep(1);

  // 2. Analyze endpoint (POST)
  group('ai-analyze', () => {
    const payload = JSON.stringify({
      symbol: 'BTCUSDT',
      interval: '1h',
      indicators: ['rsi', 'macd', 'bollinger'],
    });

    const res = http.post(
      `${BASE_URL}/api/v1/analyze`,
      payload,
      authHeaders(),
    );
    analyzeDuration.add(res.timings.duration);

    const ok = check(res, {
      'analyze responded (200/202/401/403)': (r) =>
        [200, 202, 401, 403].includes(r.status),
    });
    errorRate.add(!ok);
  });

  // Longer pause — AI inference is heavy, don't hammer
  sleep(3 + Math.random() * 4);

  // 3. Signals endpoint (GET)
  group('ai-signals', () => {
    const res = http.get(
      `${BASE_URL}/api/v1/signals?symbol=BTCUSDT`,
      authHeaders(),
    );
    signalsDuration.add(res.timings.duration);

    const ok = check(res, {
      'signals responded (200/401/403)': (r) =>
        [200, 401, 403].includes(r.status),
    });
    errorRate.add(!ok);
  });

  sleep(2 + Math.random() * 3);
}
