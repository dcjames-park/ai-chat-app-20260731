export type ChatErrorCode =
  | "INVALID_REQUEST"
  | "AUTH"
  | "RATE_LIMIT"
  | "UPSTREAM";

export type ChatStreamEvent =
  | { type: "delta"; text: string }
  | {
      type: "tool";
      phase: "start" | "end";
      name: string;
      serverName: string;
      isError?: boolean;
    }
  | { type: "notice"; level: "success" | "error"; message: string }
  | { type: "image"; mimeType: string; data: string }
  | { type: "image_start"; id: string; mimeType: string }
  | { type: "image_chunk"; id: string; data: string }
  | { type: "image_end"; id: string }
  | { type: "error"; code: ChatErrorCode; message: string }
  | { type: "done" };

export function encodeSseEvent(event: ChatStreamEvent): string {
  return `data: ${JSON.stringify(event)}\n\n`;
}

/**
 * POST 요청이라 `EventSource`를 쓸 수 없어 fetch 응답 본문을 직접 파싱한다.
 * 알 수 없는 형식의 이벤트는 조용히 버린다.
 */
export async function* readSseEvents(
  body: ReadableStream<Uint8Array>
): AsyncGenerator<ChatStreamEvent> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });

      let boundary = buffer.indexOf("\n\n");
      while (boundary !== -1) {
        const rawEvent = buffer.slice(0, boundary);
        buffer = buffer.slice(boundary + 2);

        const event = parseSseEvent(rawEvent);
        if (event) yield event;

        boundary = buffer.indexOf("\n\n");
      }
    }
  } finally {
    reader.releaseLock();
  }
}

function parseSseEvent(rawEvent: string): ChatStreamEvent | null {
  const data = rawEvent
    .split("\n")
    .map((line) => line.replace(/\r$/, ""))
    .filter((line) => line.startsWith("data:"))
    .map((line) => line.slice(5).trimStart())
    .join("\n");

  if (!data) return null;

  try {
    return toChatStreamEvent(JSON.parse(data));
  } catch {
    return null;
  }
}

function toChatStreamEvent(value: unknown): ChatStreamEvent | null {
  if (typeof value !== "object" || value === null) return null;
  const candidate = value as Record<string, unknown>;

  if (candidate.type === "delta" && typeof candidate.text === "string") {
    return { type: "delta", text: candidate.text };
  }
  if (
    candidate.type === "tool" &&
    (candidate.phase === "start" || candidate.phase === "end") &&
    typeof candidate.name === "string" &&
    typeof candidate.serverName === "string"
  ) {
    return {
      type: "tool",
      phase: candidate.phase,
      name: candidate.name,
      serverName: candidate.serverName,
      isError: candidate.isError === true,
    };
  }
  if (
    candidate.type === "notice" &&
    (candidate.level === "success" || candidate.level === "error") &&
    typeof candidate.message === "string" &&
    candidate.message.length > 0
  ) {
    return {
      type: "notice",
      level: candidate.level,
      message: candidate.message,
    };
  }
  if (
    candidate.type === "image" &&
    typeof candidate.mimeType === "string" &&
    typeof candidate.data === "string" &&
    candidate.mimeType.length > 0 &&
    candidate.data.length > 0
  ) {
    return {
      type: "image",
      mimeType: candidate.mimeType,
      data: candidate.data,
    };
  }
  if (
    candidate.type === "image_start" &&
    typeof candidate.id === "string" &&
    typeof candidate.mimeType === "string" &&
    candidate.id.length > 0 &&
    candidate.mimeType.length > 0
  ) {
    return {
      type: "image_start",
      id: candidate.id,
      mimeType: candidate.mimeType,
    };
  }
  if (
    candidate.type === "image_chunk" &&
    typeof candidate.id === "string" &&
    typeof candidate.data === "string" &&
    candidate.id.length > 0 &&
    candidate.data.length > 0
  ) {
    return {
      type: "image_chunk",
      id: candidate.id,
      data: candidate.data,
    };
  }
  if (
    candidate.type === "image_end" &&
    typeof candidate.id === "string" &&
    candidate.id.length > 0
  ) {
    return {
      type: "image_end",
      id: candidate.id,
    };
  }
  if (
    candidate.type === "error" &&
    typeof candidate.message === "string" &&
    isChatErrorCode(candidate.code)
  ) {
    return { type: "error", code: candidate.code, message: candidate.message };
  }
  if (candidate.type === "done") {
    return { type: "done" };
  }
  return null;
}

function isChatErrorCode(value: unknown): value is ChatErrorCode {
  return (
    value === "INVALID_REQUEST" ||
    value === "AUTH" ||
    value === "RATE_LIMIT" ||
    value === "UPSTREAM"
  );
}
