import type { ChatMessage, ChatSession } from "@/app/_lib/types";

const STORAGE_KEY = "ai-memo:sessions:v1";

export function loadSessions(): ChatSession[] {
  if (typeof window === "undefined") return [];

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];

    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    return parsed
      .map(toSession)
      .filter((session): session is ChatSession => session !== null);
  } catch {
    return [];
  }
}

export function saveSessions(sessions: ChatSession[]): void {
  if (typeof window === "undefined") return;

  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(sessions));
  } catch {
    // 용량 초과나 프라이빗 모드에서는 저장을 포기하고 메모리 상태만 유지한다.
  }
}

function toSession(value: unknown): ChatSession | null {
  if (typeof value !== "object" || value === null) return null;

  const { id, title, updatedAt, messages } = value as Record<string, unknown>;
  if (typeof id !== "string" || id.length === 0) return null;

  return {
    id,
    title: typeof title === "string" && title.length > 0 ? title : "새 채팅",
    updatedAt:
      typeof updatedAt === "string" ? updatedAt : new Date().toISOString(),
    messages: Array.isArray(messages)
      ? messages
          .map(toMessage)
          .filter((message): message is ChatMessage => message !== null)
      : [],
  };
}

function toMessage(value: unknown): ChatMessage | null {
  if (typeof value !== "object" || value === null) return null;

  const { id, role, content, status, createdAt, images } = value as Record<
    string,
    unknown
  >;
  if (typeof id !== "string" || id.length === 0) return null;
  if (role !== "user" && role !== "assistant") return null;
  if (typeof content !== "string") return null;

  const parsedImages = toImages(images);

  return {
    id,
    role,
    content,
    // 새로고침 이후에도 이어질 수 있는 스트리밍은 없다.
    status: status === "error" ? "error" : "complete",
    createdAt:
      typeof createdAt === "string" ? createdAt : new Date().toISOString(),
    ...(parsedImages.length > 0 ? { images: parsedImages } : {}),
  };
}

function toImages(value: unknown): NonNullable<ChatMessage["images"]> {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (typeof item !== "object" || item === null) return [];
    const { mimeType, data } = item as Record<string, unknown>;
    if (
      typeof mimeType !== "string" ||
      mimeType.length === 0 ||
      typeof data !== "string" ||
      data.length === 0
    ) {
      return [];
    }
    return [{ mimeType, data }];
  });
}
