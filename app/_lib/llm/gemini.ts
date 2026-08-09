import "server-only";
import { GoogleGenAI } from "@google/genai";
import {
  extractGeminiUsageMetadata,
  recordGeminiUsage,
} from "@/app/_lib/resources/gemini-usage";

export interface LlmImagePart {
  mimeType: string;
  data: string;
}

export interface LlmMessage {
  role: "user" | "assistant";
  content: string;
  images?: LlmImagePart[];
}

/** 환경변수 누락처럼 배포 설정이 잘못된 경우. 값 자체는 절대 담지 않는다. */
export class LlmConfigError extends Error {
  constructor(missingKey: string) {
    super(`Missing environment variable: ${missingKey}`);
    this.name = "LlmConfigError";
  }
}

let cachedClient: GoogleGenAI | null = null;

export function getGeminiClient(): { ai: GoogleGenAI; model: string } {
  const apiKey = process.env.GEMINI_API_KEY;
  const model = process.env.GEMINI_LLM_MODEL;

  if (!apiKey) throw new LlmConfigError("GEMINI_API_KEY");
  if (!model) throw new LlmConfigError("GEMINI_LLM_MODEL");

  cachedClient ??= new GoogleGenAI({ apiKey });
  return { ai: cachedClient, model };
}

const HANGUL_PATTERN = /[\uAC00-\uD7A3]/;

export function containsHangul(text: string): boolean {
  return HANGUL_PATTERN.test(text);
}

/**
 * 이미지 생성 프롬프트용 짧은 번역. 한국어가 없으면 원문을 그대로 반환한다.
 */
export async function translateToEnglish(text: string): Promise<string> {
  const trimmed = text.trim();
  if (trimmed.length === 0 || !containsHangul(trimmed)) {
    return text;
  }

  const { ai, model } = getGeminiClient();
  const response = await ai.models.generateContent({
    model,
    contents: [
      {
        role: "user",
        parts: [
          {
            text: `Translate the following Korean image-generation prompt into natural English suitable for an image model. Output only the English translation with no quotes or extra commentary.\n\n${trimmed}`,
          },
        ],
      },
    ],
  });

  recordGeminiUsage(extractGeminiUsageMetadata(response) ?? undefined);

  const translated = response.text?.trim();
  return translated && translated.length > 0 ? translated : text;
}
