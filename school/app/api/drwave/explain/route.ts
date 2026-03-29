import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const isRailway = !!(process.env.RAILWAY_ENVIRONMENT || process.env.RAILWAY_PROJECT_ID);
const BACKEND_URL =
  process.env.BACKEND_INTERNAL_URL ||
  (isRailway ? "http://backend.railway.internal:8080" : "http://localhost:8080");

export async function POST(request: NextRequest) {
  try {
    const authHeader = request.headers.get("Authorization") || "";
    const body = await request.json();
    const { term } = body as { term: string };

    if (!term) {
      return NextResponse.json({ error: "Missing required field: term" }, { status: 400 });
    }

    if (term.length > 300) {
      return NextResponse.json({ error: "Input too long" }, { status: 400 });
    }

    const explainPrompt = `Please explain this trading concept in simple terms with examples: "${term}". Include the formula if applicable, common mistakes traders make, and a practical tip.`;

    const res = await fetch(`${BACKEND_URL}/api/education/drwave/chat`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(authHeader ? { Authorization: authHeader } : {}),
      },
      body: JSON.stringify({
        message: explainPrompt,
        context: "concept_explain",
      }),
      signal: AbortSignal.timeout(30_000),
    });

    if (!res.ok) {
      return NextResponse.json({ error: `Backend ${res.status}` }, { status: res.status });
    }
    return NextResponse.json(await res.json());
  } catch (err) {
    return NextResponse.json(
      { error: "Dr. Wave explain service unreachable", details: String(err) },
      { status: 503 },
    );
  }
}
