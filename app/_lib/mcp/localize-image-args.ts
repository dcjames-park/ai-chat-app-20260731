import "server-only";

import {
  containsHangul,
  translateToEnglish,
} from "@/app/_lib/llm/gemini";

const PROMPT_ARG_KEYS = new Set([
  "prompt",
  "text",
  "query",
  "description",
  "caption",
  "input",
  "content",
  "message",
]);

export function isImageGenerationTool(toolName: string): boolean {
  const name = toolName.toLowerCase();
  return (
    name.includes("image") ||
    name.includes("img") ||
    name.includes("picture") ||
    name.includes("draw") ||
    name.includes("dall") ||
    name.includes("flux") ||
    name.includes("imagen")
  );
}

/**
 * 이미지 생성 도구의 문자열 인자 중 한국어가 있으면 영어로 바꾼다.
 * 프롬프트성 키를 우선하고, 없으면 Hangul이 들어 있는 문자열 전체를 대상에 넣는다.
 */
export async function localizeImageGenerationArgs(
  toolName: string,
  args: Record<string, unknown>
): Promise<{
  arguments: Record<string, unknown>;
  translatedKeys: string[];
}> {
  if (!isImageGenerationTool(toolName)) {
    return { arguments: args, translatedKeys: [] };
  }

  const entries = Object.entries(args);
  const promptEntries = entries.filter(
    ([key, value]) =>
      typeof value === "string" &&
      containsHangul(value) &&
      PROMPT_ARG_KEYS.has(key.toLowerCase())
  );
  const fallbackEntries =
    promptEntries.length > 0
      ? promptEntries
      : entries.filter(
          ([, value]) => typeof value === "string" && containsHangul(value)
        );

  if (fallbackEntries.length === 0) {
    return { arguments: args, translatedKeys: [] };
  }

  const next: Record<string, unknown> = { ...args };
  const translatedKeys: string[] = [];

  for (const [key, value] of fallbackEntries) {
    if (typeof value !== "string") continue;
    next[key] = await translateToEnglish(value);
    translatedKeys.push(key);
  }

  return { arguments: next, translatedKeys };
}
