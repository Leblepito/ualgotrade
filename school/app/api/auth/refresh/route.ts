import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const BACKEND_URL =
  process.env.BACKEND_INTERNAL_URL ||
  (process.env.RAILWAY_ENVIRONMENT || process.env.RAILWAY_PROJECT_ID
    ? "http://backend.railway.internal:8080"
    : "http://localhost:8080");

const COOKIE_NAME = "school_access_token";
const IS_PROD = process.env.NODE_ENV === "production";

export async function POST(request: NextRequest) {
  try {
    const existingToken = request.cookies.get(COOKIE_NAME)?.value;

    const res = await fetch(`${BACKEND_URL}/api/auth/refresh`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(existingToken ? { Authorization: `Bearer ${existingToken}` } : {}),
      },
      body: JSON.stringify({}),
      signal: AbortSignal.timeout(15_000),
    });

    if (!res.ok) {
      const errResponse = NextResponse.json(
        { error: "Token refresh failed" },
        { status: res.status },
      );
      errResponse.cookies.delete(COOKIE_NAME);
      return errResponse;
    }

    const data = await res.json();
    const { accessToken, ...publicData } = data;

    const response = NextResponse.json(publicData);

    response.cookies.set(COOKIE_NAME, accessToken, {
      httpOnly: true,
      secure: IS_PROD,
      sameSite: "strict",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });

    return response;
  } catch {
    return NextResponse.json({ error: "Auth service unreachable" }, { status: 503 });
  }
}
