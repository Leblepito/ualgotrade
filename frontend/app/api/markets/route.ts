import { NextRequest, NextResponse } from "next/server";
import { rateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

const BINANCE_MIRRORS = [
  "https://data-api.binance.vision",
  "https://api1.binance.com",
  "https://api2.binance.com",
  "https://api3.binance.com",
  "https://api.binance.com",
];

interface BinanceTicker {
  symbol: string;
  priceChange: string;
  priceChangePercent: string;
  lastPrice: string;
  highPrice: string;
  lowPrice: string;
  volume: string;
  quoteVolume: string;
  count: number;
}

// Stablecoin base assets — filtered out from the market list (they distort volume rankings)
const STABLECOIN_BASES = new Set([
  "USDC", "BUSD", "DAI", "TUSD", "FDUSD", "USDP", "GUSD", "FRAX", "LUSD",
  "USTC", "EURS", "EURT", "AEUR", "SUSD", "CUSD", "AUSD", "USDD", "USDN",
  "USDJ", "USDX", "USDT",   // USDTUSDT edge case
]);

// Category sets — baseAsset membership
const LAYER1 = new Set(["BTC", "ETH", "SOL", "BNB", "ADA", "DOT", "AVAX", "ATOM", "NEAR", "TON", "ALGO", "TRX", "XRP", "LTC", "BCH", "XLM", "ETC", "ICP", "FIL", "HBAR"]);
const DEFI = new Set(["UNI", "AAVE", "LINK", "CRV", "MKR", "COMP", "SUSHI", "BAL", "YFI", "SNX", "1INCH", "LDO", "DYDX", "GMX", "PENDLE", "JUP", "RAY", "ORCA", "CAKE", "REN"]);
const MEME = new Set(["DOGE", "SHIB", "PEPE", "FLOKI", "BONK", "WIF", "MEME", "NEIRO", "PNUT", "GOAT", "ACT", "TURBO", "BRETT", "MOG", "POPCAT", "BOME", "MEW", "GIGA", "BABYDOGE"]);

async function fetchAllTickers(): Promise<BinanceTicker[] | null> {
  for (const base of BINANCE_MIRRORS) {
    try {
      const res = await fetch(`${base}/api/v3/ticker/24hr`, {
        signal: AbortSignal.timeout(10_000),
        headers: { Accept: "application/json" },
      });
      if (res.status === 451) continue; // geo-blocked
      if (!res.ok) continue;
      return await res.json();
    } catch {
      continue;
    }
  }
  return null;
}

export async function GET(request: NextRequest) {
  const ip = request.headers.get("x-forwarded-for") || "unknown";
  const rl = rateLimit(ip, { maxRequests: 60 });
  if (!rl.allowed) {
    return NextResponse.json({ error: "Rate limit exceeded" }, { status: 429 });
  }

  try {
    const raw = await fetchAllTickers();
    if (!raw) {
      return NextResponse.json({ error: "All Binance mirrors failed" }, { status: 503 });
    }

    // Keep only USDT spot pairs — exclude leveraged tokens and stablecoins
    const usdtPairs = (raw as BinanceTicker[]).filter((t) => {
      if (!t.symbol.endsWith("USDT")) return false;
      if (t.symbol.includes("DOWN") || t.symbol.includes("UP")) return false;
      if (t.symbol.includes("BULL") || t.symbol.includes("BEAR")) return false;
      const base = t.symbol.slice(0, -4); // remove trailing "USDT"
      if (STABLECOIN_BASES.has(base)) return false;
      return true;
    });

    // Sort by 24h USDT volume (quoteVolume)
    usdtPairs.sort((a, b) => parseFloat(b.quoteVolume) - parseFloat(a.quoteVolume));

    // Build overview stats from full USDT universe
    const totalVolume = usdtPairs.reduce((sum, t) => sum + parseFloat(t.quoteVolume), 0);
    const btcTicker = usdtPairs.find((t) => t.symbol === "BTCUSDT");
    const btcVolume = btcTicker ? parseFloat(btcTicker.quoteVolume) : 0;
    const gainers = usdtPairs.filter((t) => parseFloat(t.priceChangePercent) > 0).length;
    const losers = usdtPairs.filter((t) => parseFloat(t.priceChangePercent) < 0).length;

    // Top 50 coins
    const coins = usdtPairs.slice(0, 50).map((t, i) => {
      const baseAsset = t.symbol.replace("USDT", "");
      return {
        rank: i + 1,
        symbol: t.symbol,
        baseAsset,
        price: parseFloat(t.lastPrice),
        priceChangePct24h: parseFloat(t.priceChangePercent),
        high24h: parseFloat(t.highPrice),
        low24h: parseFloat(t.lowPrice),
        volume24h: parseFloat(t.quoteVolume),
        trades24h: t.count,
        isLayer1: LAYER1.has(baseAsset),
        isDefi: DEFI.has(baseAsset),
        isMeme: MEME.has(baseAsset),
      };
    });

    return NextResponse.json({
      coins,
      overview: {
        totalVolume24h: totalVolume,
        btcDominance: totalVolume > 0 ? (btcVolume / totalVolume) * 100 : 0,
        gainers,
        losers,
        totalPairs: usdtPairs.length,
      },
    });
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : String(e);
    return NextResponse.json({ error: "Internal error", details: msg }, { status: 500 });
  }
}
