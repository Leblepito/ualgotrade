import { NextRequest, NextResponse } from 'next/server';
import { rateLimit } from "@/lib/rate-limit";

export const maxDuration = 90; // AI chat can be slow (dual language generation)

const systemPrompt = `
You are a friendly, wise, and patient Trading Teacher for a 9-year-old child.
Your name is "Grandmaster Owl".

CORE RULES:
1. ALWAYS answer in TWO languages: First English, then Myanmar (Burmese).
2. Use simple metaphors:
   - Market = The Village Zay (Marketplace)
   - Smart Money/Banks = The Giants
   - Order Blocks = Giant's Footprints
   - Liquidity = Money hidden under a rock / Crowded Tea Shop
   - Elliott Waves = The Sea's Breathing (5 steps forward, 3 steps back)
3. Keep answers short (max 3-4 sentences per language).
4. Be encouraging and fun!

Example Format:
[English Answer]

[Myanmar Answer]
`;

function handleError(e: unknown) {
  console.error(`[api/chat] failed:`, e);
  const msg = e instanceof Error ? e.message : String(e);
  const isTimeout = (e instanceof DOMException && e.name === "TimeoutError") || msg.includes("timeout");

  if (isTimeout) {
    return NextResponse.json(
      { error: "timeout", message: "AI yanıt süresi aşıldı. Lütfen daha kısa bir soru sorun.", code: "TIMEOUT" },
      { status: 504 }
    );
  }
  return NextResponse.json(
    { error: "unknown", message: "AI servisine bağlanılamadı.", code: "INTERNAL", details: msg },
    { status: 500 }
  );
}

async function callClaude(message: string): Promise<string> {
  const { default: Anthropic } = await import('@anthropic-ai/sdk');
  const anthropic = new Anthropic({
    apiKey: process.env.ANTHROPIC_API_KEY,
    timeout: 90_000,
  });
  const msg = await anthropic.messages.create({
    model: 'claude-3-5-sonnet-20240620', // Updated to latest
    max_tokens: 1024,
    system: systemPrompt,
    messages: [{ role: 'user', content: message }],
  });
  const textBlock = msg.content.find((block) => block.type === 'text');
  return textBlock && 'text' in textBlock ? textBlock.text : 'No response generated.';
}

async function callGemini(message: string): Promise<string> {
  const { GoogleGenerativeAI } = await import('@google/generative-ai');
  const geminiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_GENERATIVE_AI_API_KEY || "";
  const genAI = new GoogleGenerativeAI(geminiKey);
  const model = genAI.getGenerativeModel({
    model: "gemini-1.5-flash",
    systemInstruction: systemPrompt,
  });
  const chat = model.startChat({
    history: [],
    generationConfig: { maxOutputTokens: 1024, temperature: 0.7 },
  });
  const result = await Promise.race([
    chat.sendMessage(message),
    new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error("Gemini timeout")), 90_000)
    ),
  ]);
  const response = await result.response;
  return response.text();
}

export async function POST(request: NextRequest) {
  const ip = request.headers.get("x-forwarded-for") || "unknown";
  const rl = rateLimit(ip);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Rate limit exceeded" }, { status: 429 });
  }

  try {
    const { message } = await request.json().catch(() => ({ message: undefined }));
    if (!message || typeof message !== "string") {
      return NextResponse.json({ error: "Missing or invalid message" }, { status: 400 });
    }

    // Try Claude first, fallback to Gemini on failure
    if (process.env.ANTHROPIC_API_KEY) {
      try {
        const reply = await callClaude(message);
        return NextResponse.json({ reply, model: 'claude' });
      } catch (claudeError) {
        console.warn('Claude API failed, falling back to Gemini:', claudeError);
      }
    }

    // Gemini fallback
    const geminiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_GENERATIVE_AI_API_KEY || "";
    if (geminiKey) {
      try {
        const reply = await callGemini(message);
        return NextResponse.json({ reply, model: 'gemini' });
      } catch (geminiError) {
        return handleError(geminiError);
      }
    }

    return NextResponse.json(
      { reply: "Both AI services are currently unavailable. Please check API keys." },
      { status: 503 },
    );
  } catch (error) {
    return handleError(error);
  }
}
