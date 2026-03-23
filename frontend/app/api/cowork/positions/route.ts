// COWORK.ARMY Data Bridge — Bot positions from AI Engine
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

interface RawPosition {
  pair?: string;
  symbol?: string;
  side?: string;
  pnl?: number;
  unrealizedPnl?: number;
  unrealized_pnl?: number;
  entry?: number;
  entryPrice?: number;
  entry_price?: number;
}

/** Fallback when AI Engine is unreachable */
function fallbackPositions() {
  return {
    open: 0,
    totalPnl: 0,
    positions: [],
    source: "placeholder",
  };
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function GET() {
  // Try fetching real positions from the bot API (same path used by /api/bot?action=positions)
  const botPaths = ["/setups/bot/positions", "/setups/hedge/bot/positions"];

  for (const path of botPaths) {
    try {
      const res = await fetch(`${AI_ENGINE_URL}${path}`, {
        headers: engineHeaders(),
        signal: AbortSignal.timeout(8_000),
      });

      if (!res.ok) continue;
      const data = await res.json();

      // Normalize — AI Engine may return various shapes
      const rawPositions: RawPosition[] = Array.isArray(data)
        ? data
        : data.positions ?? data.data ?? [];

      const positions = rawPositions.map((p) => ({
        pair: p.pair || p.symbol || "UNKNOWN",
        side: (p.side || "LONG").toUpperCase(),
        pnl: p.pnl ?? p.unrealizedPnl ?? p.unrealized_pnl ?? 0,
        entry: p.entry ?? p.entryPrice ?? p.entry_price ?? 0,
      }));

      const totalPnl = positions.reduce((sum, p) => sum + p.pnl, 0);

      return NextResponse.json(
        {
          open: positions.length,
          totalPnl: Math.round(totalPnl * 100) / 100,
          positions,
          source: "ai-engine",
        },
        { headers: CORS_HEADERS },
      );
    } catch {
      continue;
    }
  }

  // All bot endpoints unreachable — return placeholder
  return NextResponse.json(fallbackPositions(), { headers: CORS_HEADERS });
}
