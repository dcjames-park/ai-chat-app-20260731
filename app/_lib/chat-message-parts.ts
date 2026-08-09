import type { ChatToolCall, ChatToolCallStatus } from "@/app/_lib/types";

export type { ChatToolCallStatus };

export type ParsedToolCall = ChatToolCall;

const TOOL_LINE_PATTERN =
  /^[ \t]*_(?:⚙️|✓|⚠️)[ \t]+`([^`]+)`[ \t]+(실행 중…|완료|실행에 실패했어요\.)_[ \t]*$/gm;

export function splitAssistantContent(content: string): {
  body: string;
  tools: ParsedToolCall[];
} {
  const tools: ParsedToolCall[] = [];
  const seen = new Map<string, ParsedToolCall>();

  for (const match of content.matchAll(TOOL_LINE_PATTERN)) {
    const label = match[1]?.trim() ?? "";
    const phrase = match[2] ?? "";
    if (!label) continue;

    const status: ChatToolCallStatus =
      phrase === "실행 중…"
        ? "running"
        : phrase === "실행에 실패했어요."
          ? "error"
          : "done";

    const existing = seen.get(label);
    if (existing) {
      existing.status = status;
      continue;
    }

    const item: ParsedToolCall = {
      id: `tool-${seen.size + 1}-${label}`,
      label,
      status,
    };
    seen.set(label, item);
    tools.push(item);
  }

  const body = content
    .replace(TOOL_LINE_PATTERN, "")
    // 스트리밍 타자기 효과로 마커가 덜 들어온 줄도 본문에 보이지 않게 한다.
    .replace(/^[ \t]*_?(?:⚙️|✓|⚠️)[^\n]*$/gm, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  return { body, tools };
}

export function plainAssistantText(content: string): string {
  return splitAssistantContent(content).body;
}
