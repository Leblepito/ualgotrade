import ws from 'k6/ws';
import { check, sleep } from 'k6';
import { Rate, Trend, Counter } from 'k6/metrics';

// ---------------------------------------------------------------------------
// u2Algo WebSocket Load Test — connection + message latency
// ---------------------------------------------------------------------------

const WS_URL = __ENV.WS_URL || 'wss://u2algo.com/ws';

const connectSuccess = new Rate('ws_connect_success');
const messageLatency = new Trend('ws_message_latency', true);
const messagesReceived = new Counter('ws_messages_received');
const errorRate = new Rate('errors');

export const options = {
  stages: [
    { duration: '3m', target: 100 },  // ramp up to 100 connections
    { duration: '10m', target: 100 }, // hold 100 connections
    { duration: '2m', target: 0 },    // ramp down
  ],
  thresholds: {
    ws_connect_success: ['rate>0.99'],      // 99 % connections succeed
    ws_message_latency: ['p(95)<500'],       // message latency p95 < 500 ms
    errors: ['rate<0.02'],                   // error rate < 2 %
  },
};

// ---- scenario -------------------------------------------------------------

export default function () {
  const connectStart = Date.now();

  const res = ws.connect(WS_URL, {}, function (socket) {
    const connectElapsed = Date.now() - connectStart;

    // Track connection success
    connectSuccess.add(1);

    socket.on('open', () => {
      // Subscribe to a ticker channel after connecting
      socket.send(
        JSON.stringify({
          type: 'subscribe',
          channel: 'ticker',
          symbol: 'BTCUSDT',
        }),
      );
    });

    socket.on('message', (data) => {
      messagesReceived.add(1);

      // Measure latency if the message carries a server timestamp
      try {
        const msg = JSON.parse(data);
        if (msg.timestamp || msg.ts || msg.T) {
          const serverTs = msg.timestamp || msg.ts || msg.T;
          const latency = Date.now() - serverTs;
          if (latency >= 0 && latency < 30000) {
            // sanity-check
            messageLatency.add(latency);
          }
        }
      } catch (_) {
        // non-JSON message or parse error — still count it
      }
    });

    socket.on('error', (e) => {
      errorRate.add(1);
    });

    socket.on('close', () => {
      // Connection closed — normal during ramp-down
    });

    // Send periodic pings to keep the connection alive
    socket.setInterval(() => {
      socket.ping();
    }, 15000); // every 15 s

    // Hold the connection open for the full stage duration.
    // k6 will close sockets when VU count ramps down.
    socket.setTimeout(() => {
      socket.send(
        JSON.stringify({ type: 'unsubscribe', channel: 'ticker' }),
      );
      socket.close();
    }, 600000); // 10-minute max per connection
  });

  // If ws.connect itself fails (e.g. refused), track as error
  const connected = check(res, {
    'WS connection established': (r) => r && r.status === 101,
  });

  if (!connected) {
    connectSuccess.add(0);
    errorRate.add(1);
    sleep(5); // back off before retrying
  }
}
