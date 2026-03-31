import { NextRequest, NextResponse } from "next/server";
import { QUIZ_REGISTRY, stripAnswers } from "@/lib/server/quiz-registry";
import { getTokenFromRequest, validateAuth } from "@/lib/server/auth-guard";
import { rateLimit } from "@/lib/server/rate-limit";

export const dynamic = "force-dynamic";

/**
 * GET /api/quiz/[moduleId] — returns questions WITHOUT correctIndex
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ moduleId: string }> },
) {
  const { moduleId } = await params;
  const questions = QUIZ_REGISTRY[moduleId];

  if (!questions) {
    return NextResponse.json({ error: "Unknown module" }, { status: 404 });
  }

  return NextResponse.json({
    moduleId,
    questions: stripAnswers(questions),
    total: questions.length,
  });
}

/**
 * POST /api/quiz/[moduleId] — validate a single answer
 * Body: { questionIdx: number, selectedIdx: number }
 * Returns: { correct: boolean, correctIndex: number, explanation: string }
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ moduleId: string }> },
) {
  const { moduleId } = await params;

  // Auth required for answer validation
  const token = getTokenFromRequest(request);
  if (!token) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }
  const user = await validateAuth(token);
  if (!user) {
    return NextResponse.json({ error: "Invalid token" }, { status: 401 });
  }

  // Rate limit: 60/min per user (one per question per second is generous)
  const rl = rateLimit(`quiz-validate:${user.userId}`, 60, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Rate limit exceeded" }, { status: 429 });
  }

  const questions = QUIZ_REGISTRY[moduleId];
  if (!questions) {
    return NextResponse.json({ error: "Unknown module" }, { status: 404 });
  }

  const body = await request.json();
  const { questionIdx, selectedIdx } = body as {
    questionIdx: number;
    selectedIdx: number;
  };

  if (
    typeof questionIdx !== "number" ||
    typeof selectedIdx !== "number" ||
    questionIdx < 0 ||
    questionIdx >= questions.length ||
    selectedIdx < 0
  ) {
    return NextResponse.json({ error: "Invalid question or answer index" }, { status: 400 });
  }

  const q = questions[questionIdx];
  if (selectedIdx >= q.options.length) {
    return NextResponse.json({ error: "Invalid answer index" }, { status: 400 });
  }

  const correct = selectedIdx === q.correctIndex;

  return NextResponse.json({
    correct,
    correctIndex: q.correctIndex,
    explanation: q.explanation,
  });
}
