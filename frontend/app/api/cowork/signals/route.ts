// COWORK.ARMY Data Bridge — Active trading signals from AI Engine
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "https://ualgotrade.com",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

const isRailway = !!(
  process.env.RAILWAY_ENVIRONMENT ||
  process.env.RAILWAY_ENVIRONMENT_NAME ||
  process.env.RAILWAY_SERVICE_NAME ||
  process.env.RAILWAY_PROJECT_ID
);

function resolveEngineUrl(): string {
  const candidates = [
    process.env.AI_ENGINE_URL,
    process.env.NEXT_PUBLIC_ENGINE_API_BASE_URL,
  ];
  for (const url of candidates) {
    if (url && url.length > 10 && !url.endsWith("://")) return url;
  }
  return isRailway
    ? "http://ualgotradeai.railway.internal:8000"
    : "http://localhost:8000";
}

const AI_ENGINE_URL = resolveEngineUrl();
const AI_ENGINE_SECRET = process.env.AI_ENGINE_SECRET || "";

function engineHeaders(): Record<string, string> {
  const h: Record<string, string> = { "Content-Type": "application/json" };
  if (AI_ENGINE_SECRET) h["X-Internal-Secret"] = AI_ENGINE_SECRET;
  return h;
}

interface RawSignal {
  pair?: string;
  symbol?: string;
  direction?: string;
  side?: string;
  confidence?: number;
  score?: number;
  timestamp?: string;
  created_at?: string;
}

/** Fallback when AI Engine is unreachable */
function fallbackSignals() {
  return {
    active: 0,
    signals: [],
    source: "placeholder",
  };
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function GET() {
  // Try the scan endpoint which returns current signal analysis
  const signalPaths = [
    "/setups/scan?symbol=BTCUSDT&timeframe=4h",
    "/signals/active",
  ];

  for (const path of signalPaths) {
    try {
      const res = await fetch(`${AI_ENGINE_URL}${path}`, {
        headers: engineHeaders(),
        signal: AbortSignal.timeout(8_000),
      });

      if (!res.ok) continue;
      const data = await res.json();

      // Normalize — AI Engine scan returns various shapes
      const rawSignals: RawSignal[] = Array.isArray(data)
        ? data
        : data.signals ?? data.setups ?? data.data ?? [];

      // If scan returned a single result object (not array), wrap it
      const items: RawSignal[] = rawSignals.length
        ? rawSignals
        : data.pair || data.symbol
          ? [data as RawSignal]
          : [];

      const signals = items.map((s) => ({
        pair: s.pair || s.symbol || "BTC/USDT",
        direction: (s.direction || s.side || "LONG").toUpperCase(),
        confidence: s.confidence ?? s.score ?? 0,
        timestamp: s.timestamp || s.created_at || new Date().toISOString(),
      }));

      return NextResponse.json(
        {
          active: signals.length,
          signals,
          source: "ai-engine",
        },
        { headers: CORS_HEADERS },
      );
    } catch {
      continue;
    }
  }

  // All signal endpoints unreachable — return placeholder
  return NextResponse.json(fallbackSignals(), { headers: CORS_HEADERS });
}
