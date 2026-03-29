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
    const { question, wrongAnswer, correctAnswer } = body as {
      question: string;
      wrongAnswer: string;
      correctAnswer: string;
    };

    if (!question || !wrongAnswer || !correctAnswer) {
      return NextResponse.json(
        { error: "Missing required fields: question, wrongAnswer, correctAnswer" },
        { status: 400 },
      );
    }

    if (question.length > 500 || wrongAnswer.length > 200 || correctAnswer.length > 200) {
      return NextResponse.json({ error: "Input too long" }, { status: 400 });
    }

    const hintPrompt = `The student got this quiz question wrong. Question: "${question}". They chose "${wrongAnswer}" but the correct answer is "${correctAnswer}". Please explain why the correct answer is right, what misconception led to the wrong answer, and give a helpful hint to remember this concept.`;

    const res = await fetch(`${BACKEND_URL}/api/education/drwave/chat`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(authHeader ? { Authorization: authHeader } : {}),
      },
      body: JSON.stringify({
        message: hintPrompt,
        context: "quiz_hint",
      }),
      signal: AbortSignal.timeout(30_000),
    });

    if (!res.ok) {
      return NextResponse.json({ error: `Backend ${res.status}` }, { status: res.status });
    }
    return NextResponse.json(await res.json());
  } catch (err) {
    return NextResponse.json(
      { error: "Dr. Wave hint service unreachable", details: String(err) },
      { status: 503 },
    );
  }
}
