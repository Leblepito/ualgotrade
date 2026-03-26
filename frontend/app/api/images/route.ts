import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const PEXELS_API_KEY = process.env.PEXELS_API_KEY ?? "";
const PEXELS_BASE = "https://api.pexels.com/v1";
const PEXELS_VIDEO_BASE = "https://api.pexels.com/videos";

export interface PexelsResult {
  id: number;
  url: string;
  thumbnail: string;
  alt: string;
  photographer: string;
  avgColor?: string;
  videoUrl?: string;
}

export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams;
  const query = sp.get("q") || "technology";
  const type = sp.get("type") || "photos";
  const perPage = Math.min(Number(sp.get("per_page")) || 5, 15);
  const orientation = sp.get("orientation") || "landscape";

  if (!PEXELS_API_KEY) {
    return NextResponse.json([], {
      status: 200,
      headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" },
    });
  }

  try {
    const url =
      type === "videos"
        ? `${PEXELS_VIDEO_BASE}/search?query=${encodeURIComponent(query)}&per_page=${perPage}&orientation=${orientation}`
        : `${PEXELS_BASE}/search?query=${encodeURIComponent(query)}&per_page=${perPage}&orientation=${orientation}`;

    const res = await fetch(url, {
      headers: { Authorization: PEXELS_API_KEY },
      signal: AbortSignal.timeout(5000),
    });

    if (!res.ok) {
      return NextResponse.json([], {
        status: 200,
        headers: { "Cache-Control": "public, s-maxage=60" },
      });
    }

    const data = await res.json();

    let results: PexelsResult[];

    if (type === "videos") {
      results = (data.videos || []).map((v: Record<string, unknown>) => {
        const files = (v.video_files as Array<Record<string, unknown>>) || [];
        const hd = files.find((f) => f.quality === "hd") || files[0];
        const img = (v.video_pictures as Array<Record<string, unknown>>) || [];
        return {
          id: v.id as number,
          url: (v.url as string) || "",
          thumbnail: (img[0]?.picture as string) || "",
          alt: `Video by ${v.user ? (v.user as Record<string, string>).name : "Unknown"}`,
          photographer: v.user ? (v.user as Record<string, string>).name : "Unknown",
          videoUrl: (hd?.link as string) || "",
        };
      });
    } else {
      results = (data.photos || []).map((p: Record<string, unknown>) => {
        const src = p.src as Record<string, string>;
        return {
          id: p.id as number,
          url: src?.large2x || src?.large || src?.original || "",
          thumbnail: src?.medium || src?.small || "",
          alt: (p.alt as string) || `Photo by ${p.photographer as string}`,
          photographer: (p.photographer as string) || "Unknown",
          avgColor: (p.avg_color as string) || undefined,
        };
      });
    }

    return NextResponse.json(results, {
      status: 200,
      headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" },
    });
  } catch {
    return NextResponse.json([], {
      status: 200,
      headers: { "Cache-Control": "public, s-maxage=60" },
    });
  }
}
