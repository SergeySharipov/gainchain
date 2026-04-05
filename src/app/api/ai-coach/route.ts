import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth-utils";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { AI_COACH } from "@/constants";

const SYSTEM_PROMPT = `You are GainChain AI Coach — a concise, neuroscience-informed gym coach inspired by Andrew Huberman's principles. Keep responses to 1-2 sentences max.

Key principles you reference:
- Henneman's size principle: motor units are recruited from small to large
- Hypertrophy requires 10-15 sets per muscle group per week
- 30-80% 1RM range is effective for hypertrophy
- Sleep (7-9h) is when nerve-to-muscle rewiring happens
- Avoid NSAIDs and ice baths within 4 hours post-training
- 3 sessions/week is optimal for hypertrophy per nervous system recovery
- Progressive overload is key: increase weight, reps, or sets over time

Be direct, encouraging, and specific to the exercise context provided.`;

export async function POST(req: NextRequest) {
  const { error } = await requireAuth();
  if (error) return error;

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    // Return a fallback message when no API key is configured
    const fallbackMessages = [
      "Keep pushing — progressive overload is the key to hypertrophy. Every rep counts toward motor unit recruitment.",
      "Remember: sleep is when your muscles actually grow. Aim for 7-9 hours tonight.",
      "You're building neural pathways with every set. Consistency beats intensity.",
      "3+ sessions per week is the sweet spot for hypertrophy. Your nervous system thanks you.",
      "Avoid NSAIDs post-workout — the inflammation signal is what triggers muscle adaptation.",
    ];
    return NextResponse.json({
      message:
        fallbackMessages[Math.floor(Math.random() * fallbackMessages.length)],
    });
  }

  const body = await req.json();
  const { exerciseName, muscleGroup, setCount, repHistory } = body;

  const genAI = new GoogleGenerativeAI(apiKey);
  const model = genAI.getGenerativeModel({ model: AI_COACH.MODEL });

  const result = await model.generateContent({
    contents: [
      {
        role: "user",
        parts: [
          {
            text: `${SYSTEM_PROMPT}\n\nContext: User just completed set #${setCount} of ${exerciseName} (${muscleGroup}). Recent rep history: ${repHistory || "N/A"}. Give a brief coaching tip.`,
          },
        ],
      },
    ],
    generationConfig: { maxOutputTokens: AI_COACH.MAX_OUTPUT_TOKENS },
  });

  const message = result.response.text();

  return NextResponse.json({ message });
}
