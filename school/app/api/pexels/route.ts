import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const PEXELS_API_KEY = process.env.PEXELS_API_KEY || "";

export async function GET(request: NextRequest) {
  if (!PEXELS_API_KEY) {
    return NextResponse.json({ error: "Pexels API key not configured" }, { status: 503 });
  }

  const query = request.nextUrl.searchParams.get("query") || "trading finance";
  const perPage = Math.min(parseInt(request.nextUrl.searchParams.get("per_page") || "10", 10), 30);
  const page = parseInt(request.nextUrl.searchParams.get("page") || "1", 10);

  try {
    const res = await fetch(
      `https://api.pexels.com/v1/search?query=${encodeURIComponent(query)}&per_page=${perPage}&page=${page}`,
      {
        headers: { Authorization: PEXELS_API_KEY },
        signal: AbortSignal.timeout(10_000),
      },
    );

    if (!res.ok) {
      return NextResponse.json(
        { error: `Pexels API error: ${res.status}` },
        { status: res.status },
      );
    }

    const data = await res.json();
    return NextResponse.json({
      photos: data.photos?.map((p: Record<string, unknown>) => ({
        id: p.id,
        alt: p.alt,
        photographer: p.photographer,
        src: (p.src as Record<string, string>)?.medium || (p.src as Record<string, string>)?.small,
        srcLarge: (p.src as Record<string, string>)?.large,
      })) ?? [],
      totalResults: data.total_results,
      page: data.page,
    });
  } catch (err) {
    return NextResponse.json(
      { error: "Pexels API unreachable", details: String(err) },
      { status: 503 },
    );
  }
}
