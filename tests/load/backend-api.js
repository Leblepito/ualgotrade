import http from 'k6/http';
import { check, sleep, group } from 'k6';
import { Rate, Trend, Counter } from 'k6/metrics';

// ---------------------------------------------------------------------------
// u2Algo Backend API Load Test — health, auth, signals
// ---------------------------------------------------------------------------

const BASE_URL = __ENV.BACKEND_URL || __ENV.BASE_URL || 'https://api.u2algo.com';

// Rate-limiter awareness
// Auth endpoints: 20 req/min per IP
// Global anonymous: 60 req/min per IP
const AUTH_RATE_LIMIT = 20;   // per minute
const GLOBAL_RATE_LIMIT = 60; // per minute (anonymous)

const errorRate = new Rate('errors');
const rateLimited = new Counter('rate_limited');
const healthDuration = new Trend('health_duration', true);
const authDuration = new Trend('auth_duration', true);
const signalsDuration = new Trend('signals_duration', true);

export const options = {
  stages: [
    { duration: '3m', target: 100 }, // ramp up to 100 VUs
    { duration: '5m', target: 100 }, // hold at 100 VUs
    { duration: '1m', target: 0 },   // ramp down
  ],
  thresholds: {
    health_duration: ['p(95)<500'],   // health check: p95 < 500 ms
    auth_duration: ['p(95)<1000'],    // auth flow: p95 < 1 s
    signals_duration: ['p(95)<1000'], // signals API: p95 < 1 s
    errors: ['rate<0.01'],            // error rate < 1 %
  },
};

// ---- helpers --------------------------------------------------------------

const jsonHeaders = { headers: { 'Content-Type': 'application/json' } };

function isRateLimited(res) {
  if (res.status === 429) {
    rateLimited.add(1);
    // Back off when rate-limited
    sleep(3 + Math.random() * 2);
    return true;
  }
  return false;
}

// ---- scenario -------------------------------------------------------------

export default function () {
  // 1. Health check (lightweight, always works)
  group('health', () => {
    const res = http.get(`${BASE_URL}/health`);
    healthDuration.add(res.timings.duration);

    const ok = check(res, {
      'health status 200': (r) => r.status === 200,
    });
    errorRate.add(!ok);
  });

  sleep(0.5);

  // 2. Auth flow — register / login (respect rate limits)
  group('auth', () => {
    // Generate unique test user per iteration
    const uniqueId = `${__VU}-${__ITER}-${Date.now()}`;
    const payload = JSON.stringify({
      email: `loadtest+${uniqueId}@test.u2algo.dev`,
      password: 'LoadTest_Str0ng!Pass',
      username: `lt_${uniqueId}`,
    });

    // Attempt login (expect 401 for non-existent user — that is OK)
    const loginRes = http.post(
      `${BASE_URL}/api/auth/login`,
      JSON.stringify({
        email: `loadtest+${uniqueId}@test.u2algo.dev`,
        password: 'LoadTest_Str0ng!Pass',
      }),
      jsonHeaders,
    );
    authDuration.add(loginRes.timings.duration);

    if (!isRateLimited(loginRes)) {
      const ok = check(loginRes, {
        'login responded (200 or 401)': (r) =>
          r.status === 200 || r.status === 401,
      });
      errorRate.add(!ok);
    }

    // Throttle auth requests to stay within rate limit window
    // With 100 VUs we need ~5 s spacing to stay under 20/min per path
    sleep(1 + Math.random() * 2);
  });

  sleep(0.5);

  // 3. Signals API (public or authenticated)
  group('signals', () => {
    const res = http.get(`${BASE_URL}/api/signals`, {
      headers: { Accept: 'application/json' },
    });
    signalsDuration.add(res.timings.duration);

    if (!isRateLimited(res)) {
      const ok = check(res, {
        'signals status 200 or 401': (r) =>
          r.status === 200 || r.status === 401 || r.status === 403,
      });
      errorRate.add(!ok);
    }
  });

  // Think-time between iterations — keep aggregate request rate sane
  sleep(1 + Math.random() * 2);
}
