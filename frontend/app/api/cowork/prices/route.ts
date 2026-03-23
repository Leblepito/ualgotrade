// COWORK.ARMY Data Bridge — Live price feed for BTC & ETH
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "https://ualgotrade.com",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

/** Binance multi-mirror fallback (reuses same mirrors as /api/binance) */
const BINANCE_MIRRORS = [
  "https://data-api.binance.vision",
  "https://api1.binance.com",
  "https://api2.binance.com",
  "https://api3.binance.com",
  "https://api.binance.com",
];

async function fetchTicker24h(
  symbols: string[],
): Promise<Record<string, { price: number; change24h: number }> | null> {
  const symbolList = JSON.stringify(symbols);

  for (const base of BINANCE_MIRRORS) {
    try {
      const url = `${base}/api/v3/ticker/24hr?symbols=${encodeURIComponent(symbolList)}`;
      const res = await fetch(url, {
        signal: AbortSignal.timeout(8_000),
        headers: { Accept: "application/json" },
      });
      if (res.status === 451) continue; // geo-blocked
      if (!res.ok) continue;

      const data = (await res.json()) as Array<{
        symbol: string;
        lastPrice: string;
        priceChangePercent: string;
      }>;

      const result: Record<string, { price: number; change24h: number }> = {};
      for (const t of data) {
        result[t.symbol] = {
          price: parseFloat(t.lastPrice),
          change24h: parseFloat(t.priceChangePercent),
        };
      }
      return result;
    } catch {
      continue;
    }
  }
  return null;
}

/** Fallback placeholder when Binance is unreachable */
function fallbackPrices() {
  return {
    btc: { price: 64250.0, change24h: 0.0 },
    eth: { price: 3120.5, change24h: 0.0 },
    timestamp: new Date().toISOString(),
    source: "placeholder",
  };
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function GET() {
  try {
    const tickers = await fetchTicker24h(["BTCUSDT", "ETHUSDT"]);

    if (!tickers) {
      return NextResponse.json(fallbackPrices(), { headers: CORS_HEADERS });
    }

    const btc = tickers["BTCUSDT"];
    const eth = tickers["ETHUSDT"];

    return NextResponse.json(
      {
        btc: { price: btc?.price ?? 0, change24h: btc?.change24h ?? 0 },
        eth: { price: eth?.price ?? 0, change24h: eth?.change24h ?? 0 },
        timestamp: new Date().toISOString(),
        source: "binance",
      },
      { headers: CORS_HEADERS },
    );
  } catch (e) {
    console.error("[cowork/prices] error:", e);
    return NextResponse.json(
      { error: "Failed to fetch prices", status: 500 },
      { status: 500, headers: CORS_HEADERS },
    );
  }
}
