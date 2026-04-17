import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate, Trend } from 'k6/metrics';

// ---------------------------------------------------------------------------
// u2Algo Frontend Load Test — public pages (homepage, pricing, blog)
// ---------------------------------------------------------------------------

const BASE_URL = __ENV.BASE_URL || 'https://u2algo.com';

const errorRate = new Rate('errors');
const homepageTime = new Trend('homepage_duration', true);
const pricingTime = new Trend('pricing_duration', true);
const blogTime = new Trend('blog_duration', true);

export const options = {
  stages: [
    { duration: '2m', target: 50 },  // ramp up to 50 VUs
    { duration: '5m', target: 50 },  // hold at 50 VUs
    { duration: '1m', target: 0 },   // ramp down
  ],
  thresholds: {
    http_req_duration: ['p(95)<2000'],  // global p95 < 2 s
    errors: ['rate<0.01'],               // error rate < 1 %
    homepage_duration: ['p(95)<2000'],
    pricing_duration: ['p(95)<2000'],
    blog_duration: ['p(95)<2000'],
  },
};

// ---- helpers --------------------------------------------------------------

function visitPage(url, trendMetric) {
  const res = http.get(url, { tags: { page: url } });
  trendMetric.add(res.timings.duration);

  const ok = check(res, {
    'status is 200': (r) => r.status === 200,
    'body is not empty': (r) => r.body && r.body.length > 0,
  });

  errorRate.add(!ok);
  return res;
}

// ---- scenario -------------------------------------------------------------

export default function () {
  // Homepage
  visitPage(`${BASE_URL}/`, homepageTime);
  sleep(1 + Math.random() * 2); // realistic think-time 1-3 s

  // Pricing page
  visitPage(`${BASE_URL}/pricing`, pricingTime);
  sleep(1 + Math.random() * 2);

  // Blog listing
  visitPage(`${BASE_URL}/blog`, blogTime);
  sleep(1 + Math.random() * 2);

  // Random blog-news page (simulates real browsing)
  visitPage(`${BASE_URL}/blognews`, blogTime);
  sleep(1 + Math.random());
}
