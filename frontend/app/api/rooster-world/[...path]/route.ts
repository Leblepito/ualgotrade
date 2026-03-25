import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const isRailway = !!(
  process.env.RAILWAY_ENVIRONMENT ||
  process.env.RAILWAY_ENVIRONMENT_NAME ||
  process.env.RAILWAY_SERVICE_NAME ||
  process.env.RAILWAY_PROJECT_ID
);

const BACKEND_URL =
  process.env.BACKEND_INTERNAL_URL ||
  process.env.BACKEND_URL ||
  (isRailway ? "http://backend.railway.internal:8080" : "http://localhost:8080");

const HOP_BY_HOP = new Set([
  "host",
  "connection",
  "keep-alive",
  "transfer-encoding",
  "te",
  "upgrade",
  "trailer",
]);

async function handler(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> },
): Promise<NextResponse> {
  const { path: segments } = await params;
  const subPath = segments.join("/");
  const backendPath = `/api/rooster-world/${subPath}`;
  const target = `${BACKEND_URL}${backendPath}${request.nextUrl.search}`;

  const fwdHeaders = new Headers();
  request.headers.forEach((value, key) => {
    if (!HOP_BY_HOP.has(key.toLowerCase()) && key.toLowerCase() !== "host") {
      fwdHeaders.set(key, value);
    }
  });

  const isWrite = request.method !== "GET" && request.method !== "HEAD";
  const timeout = isWrite ? 30_000 : 10_000;

  const init: RequestInit = {
    method: request.method,
    headers: fwdHeaders,
    signal: AbortSignal.timeout(timeout),
  };

  if (isWrite) {
    init.body = request.body;
    // @ts-expect-error duplex required for streaming bodies in Node.js 18+
    init.duplex = "half";
  }

  try {
    const res = await fetch(target, init);

    const response = new NextResponse(res.body, {
      status: res.status,
      statusText: res.statusText,
    });

    res.headers.forEach((value, key) => {
      if (!HOP_BY_HOP.has(key.toLowerCase())) {
        response.headers.append(key, value);
      }
    });

    return response;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`[rooster-world proxy] ${request.method} ${backendPath} failed: ${message}`);

    if (message.includes("TimeoutError") || message.includes("AbortError")) {
      return NextResponse.json(
        { error: "Request timed out", path: backendPath },
        { status: 504 },
      );
    }

    return NextResponse.json(
      {
        error: "Backend service unavailable",
        details: message,
        hint: isRailway
          ? "Check BACKEND_INTERNAL_URL matches your Railway backend service name"
          : "Ensure .NET backend is running on port 8080",
      },
      { status: 503 },
    );
  }
}

export const GET = handler;
export const POST = handler;
export const PUT = handler;
export const PATCH = handler;
export const DELETE = handler;
