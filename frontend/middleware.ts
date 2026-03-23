// COWORK.ARMY Data Bridge — CORS middleware for /api/cowork/* endpoints
import { NextRequest, NextResponse } from "next/server";

const ALLOWED_ORIGIN = "https://ualgotrade.com";

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Only apply CORS to /api/cowork/* paths
  if (!pathname.startsWith("/api/cowork")) {
    return NextResponse.next();
  }

  // Handle preflight
  if (request.method === "OPTIONS") {
    return new NextResponse(null, {
      status: 204,
      headers: {
        "Access-Control-Allow-Origin": ALLOWED_ORIGIN,
        "Access-Control-Allow-Methods": "GET, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type",
        "Access-Control-Max-Age": "86400",
      },
    });
  }

  // Attach CORS headers to all responses
  const response = NextResponse.next();
  response.headers.set("Access-Control-Allow-Origin", ALLOWED_ORIGIN);
  response.headers.set("Access-Control-Allow-Methods", "GET, OPTIONS");
  response.headers.set("Access-Control-Allow-Headers", "Content-Type");

  return response;
}

export const config = {
  matcher: "/api/cowork/:path*",
};
