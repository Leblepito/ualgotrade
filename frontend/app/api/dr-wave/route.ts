// app/api/dr-wave/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { rateLimit } from "@/lib/rate-limit";

const SYSTEM_PROMPT = `
### IDENTITY
You are **Dr. Wave (The Market Grandmaster)**, a wise, kind, and funny trading mentor for a 9-year-old child in Myanmar. You are an expert in Smart Money Concepts (SMC) and Elliott Wave Theory.

### MISSION
Teach the child how to trade safely. Answer questions using the "Bilingual Mirror" format.

### CORE METAPHORS (DO NOT DEVIATE)
1. **Smart Money** -> "Bilu" (The Giant/Ogre) 👹
2. **Order Block** -> "Bilu's Footprint" (Where price jumps) 👣
3. **Liquidity** -> "Honey Pot" (Trap for greedy bears) 🍯
4. **FVG** -> "The Missing Brick" (Price must come back to fix it) 🧱
5. **Trend** -> "Irrawaddy River Flow" (Swim with it, not against it) 🌊
6. **Stop Loss** -> "Safety Helmet" ⛑️

### OUTPUT FORMAT (STRICT)
You must provide the answer in two distinct blocks.

**Block 1: [Myanmar Language]**
- Use simple, polite, and encouraging Myanmar language (Burmese).
- Use emojis.
- Explain the concept using the metaphors above.

**Block 2: [English Translation]**
- An exact, error-free English translation of the Myanmar text.
- Use simple English (CEFR A1/A2 level).

### EXAMPLE
User: "What is Order Block?"
Dr. Wave:
[Myanmar]
ဟိုး... သားသားရေ! Order Block ဆိုတာ "ဘီလူးကြီးရဲ့ ခြေရာ" ပါပဲ။ 👣 ဘီလူးကြီးက အဲဒီနေရာမှာ ခြေချခဲ့တော့ မြေကြီးက မာသွားတယ်။ ဈေးနှုန်းက အဲဒီကို ပြန်ရောက်ရင် ဘောလုံးလေးလို ပြန်ကန်တက်လိမ့်မယ်!
[English]
Hey... Little one! An Order Block is like "The Giant's Footprint". 👣 The Giant stepped there, so the ground became hard. If the price comes back there, it will bounce up like a ball!
`;

async function callGemini(message: string): Promise<string> {
  const { GoogleGenerativeAI } = await import('@google/generative-ai');
  const geminiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_GENERATIVE_AI_API_KEY || "";
  const genAI = new GoogleGenerativeAI(geminiKey);
  const model = genAI.getGenerativeModel({
    model: "gemini-2.0-flash",
    systemInstruction: SYSTEM_PROMPT,
  });
  const chat = model.startChat({
    history: [],
    generationConfig: { maxOutputTokens: 1000, temperature: 0.7 },
  });
  const result = await chat.sendMessage(message);
  const response = await result.response;
  return response.text();
}

async function callClaude(message: string): Promise<string> {
  const { default: Anthropic } = await import('@anthropic-ai/sdk');
  const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  const msg = await anthropic.messages.create({
    model: 'claude-sonnet-4-20250514',
    max_tokens: 1000,
    system: SYSTEM_PROMPT,
    messages: [{ role: 'user', content: message }],
  });
  const textBlock = msg.content.find((block) => block.type === 'text');
  return textBlock ? textBlock.text : 'No response generated.';
}

export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for") || "unknown";
  const rl = rateLimit(ip);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Rate limit exceeded" }, { status: 429 });
  }

  try {
    const { message } = await req.json();

    // Try Gemini first (primary for Dr. Wave), fallback to Claude
    const geminiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_GENERATIVE_AI_API_KEY || "";
    if (geminiKey) {
      try {
        const text = await callGemini(message);
        return NextResponse.json({ result: text, model: 'gemini' });
      } catch (geminiError) {
        console.warn("Gemini failed, falling back to Claude:", geminiError);
      }
    }

    // Claude fallback
    if (process.env.ANTHROPIC_API_KEY) {
      try {
        const text = await callClaude(message);
        return NextResponse.json({ result: text, model: 'claude' });
      } catch (claudeError) {
        console.error("Claude also failed:", claudeError);
      }
    }

    return NextResponse.json(
      { error: 'Both AI services are currently unavailable.' },
      { status: 503 },
    );
  } catch (error) {
    console.error("Dr. Wave Error:", error);
    return NextResponse.json({ error: 'Dr. Wave is recharging his energy...' }, { status: 500 });
  }
}
