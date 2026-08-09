import { ApiError } from "@google/genai";
import {
  requireAuthUser,
  unauthorizedResponse,
} from "@/app/_lib/auth/session";
import { streamChat } from "@/app/_lib/llm/chat-agent";
import {
  ALLOWED_CHAT_IMAGE_TYPES,
  MAX_CHAT_ATTACHMENTS,
  MAX_CHAT_ATTACHMENT_BYTES,
} from "@/app/_lib/chat-attachments";
import {
  LlmConfigError,
  type LlmImagePart,
  type LlmMessage,
} from "@/app/_lib/llm/gemini";
import {
  encodeSseEvent,
  type ChatErrorCode,
  type ChatStreamEvent,
} from "@/app/_lib/sse";

const MAX_HISTORY = 20;
const MAX_CONTENT_LENGTH = 8000;
const MAX_IMAGE_BASE64_LENGTH = Math.ceil(MAX_CHAT_ATTACHMENT_BYTES * (4 / 3)) + 8;

const ERROR_MESSAGES: Record<ChatErrorCode, string> = {
  INVALID_REQUEST: "메시지를 다시 확인해 주세요.",
  AUTH: "AI 서비스 인증에 문제가 있어요. 설정을 확인해 주세요.",
  RATE_LIMIT: "요청이 많아요. 잠시 후 다시 시도해 주세요.",
  UPSTREAM: "일시적인 오류가 발생했어요. 다시 시도해 주세요.",
};

function toUserMessage(code: ChatErrorCode, error: unknown): string {
  if (
    error instanceof Error &&
    (error.name === "TimeoutError" ||
      error.message.toLowerCase().includes("timed out"))
  ) {
    return "응답이 너무 오래 걸려 중단했어요. 다시 시도해 주세요.";
  }
  return ERROR_MESSAGES[code];
}

class InvalidRequestError extends Error {}

export async function POST(request: Request): Promise<Response> {
  const user = await requireAuthUser();
  if (!user) {
    return unauthorizedResponse();
  }

  let messages: LlmMessage[];
  try {
    messages = parseMessages(await request.json());
  } catch {
    return Response.json(
      { code: "INVALID_REQUEST", message: ERROR_MESSAGES.INVALID_REQUEST },
      { status: 400 }
    );
  }

  const encoder = new TextEncoder();
  let isClosed = false;

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: ChatStreamEvent) => {
        if (isClosed) return;
        try {
          controller.enqueue(encoder.encode(encodeSseEvent(event)));
        } catch {
          isClosed = true;
        }
      };

      try {
        for await (const event of streamChat({
          messages,
          signal: request.signal,
        })) {
          send(event);
        }
        send({ type: "done" });
      } catch (error) {
        if (!isClientAbort(error, request.signal)) {
          const code = toErrorCode(error);
          logFailure(code, error);
          send({ type: "error", code, message: toUserMessage(code, error) });
        }
      } finally {
        if (!isClosed) {
          isClosed = true;
          try {
            controller.close();
          } catch {
            // 클라이언트가 이미 끊은 경우
          }
        }
      }
    },
    cancel() {
      isClosed = true;
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}

function parseMessages(body: unknown): LlmMessage[] {
  if (typeof body !== "object" || body === null) {
    throw new InvalidRequestError();
  }

  const raw = (body as { messages?: unknown }).messages;
  if (!Array.isArray(raw) || raw.length === 0) {
    throw new InvalidRequestError();
  }

  const messages = raw.map(toLlmMessage);

  const trimmed = messages.slice(-MAX_HISTORY);
  while (trimmed.length > 0 && trimmed[0].role !== "user") {
    trimmed.shift();
  }

  if (trimmed.length === 0 || trimmed[trimmed.length - 1].role !== "user") {
    throw new InvalidRequestError();
  }
  return trimmed;
}

function toLlmMessage(value: unknown): LlmMessage {
  if (typeof value !== "object" || value === null) {
    throw new InvalidRequestError();
  }

  const { role, content, images } = value as {
    role?: unknown;
    content?: unknown;
    images?: unknown;
  };
  if (role !== "user" && role !== "assistant") {
    throw new InvalidRequestError();
  }
  if (typeof content !== "string" || content.length > MAX_CONTENT_LENGTH) {
    throw new InvalidRequestError();
  }

  const parsedImages = role === "user" ? parseImages(images) : undefined;
  const hasImages = (parsedImages?.length ?? 0) > 0;
  if (content.trim().length === 0 && !hasImages) {
    throw new InvalidRequestError();
  }

  return {
    role,
    content,
    ...(parsedImages && parsedImages.length > 0
      ? { images: parsedImages }
      : {}),
  };
}

function parseImages(value: unknown): LlmImagePart[] | undefined {
  if (value === undefined) return undefined;
  if (!Array.isArray(value) || value.length > MAX_CHAT_ATTACHMENTS) {
    throw new InvalidRequestError();
  }

  return value.map((item) => {
    if (typeof item !== "object" || item === null) {
      throw new InvalidRequestError();
    }
    const { mimeType, data } = item as {
      mimeType?: unknown;
      data?: unknown;
    };
    if (
      typeof mimeType !== "string" ||
      !ALLOWED_CHAT_IMAGE_TYPES.has(mimeType) ||
      typeof data !== "string" ||
      data.length === 0 ||
      data.length > MAX_IMAGE_BASE64_LENGTH
    ) {
      throw new InvalidRequestError();
    }
    return { mimeType, data };
  });
}

function toErrorCode(error: unknown): ChatErrorCode {
  if (error instanceof LlmConfigError) return "AUTH";

  if (error instanceof ApiError) {
    if (error.status === 401 || error.status === 403) return "AUTH";
    if (error.status === 429) return "RATE_LIMIT";
    if (error.status === 400 && error.message.includes("API_KEY_INVALID")) {
      return "AUTH";
    }
  }

  if (
    error instanceof Error &&
    (error.name === "TimeoutError" ||
      error.message.toLowerCase().includes("timed out"))
  ) {
    return "UPSTREAM";
  }

  return "UPSTREAM";
}

function isClientAbort(error: unknown, signal: AbortSignal): boolean {
  // SDK/타임아웃 AbortError와 구분한다. 클라이언트가 끊은 경우만 조용히 종료한다.
  return signal.aborted;
}

function logFailure(code: ChatErrorCode, error: unknown): void {
  const status = error instanceof ApiError ? error.status : undefined;
  const name = error instanceof Error ? error.name : "UnknownError";
  const message =
    error instanceof Error ? error.message.slice(0, 300) : String(error);
  console.error("[api/chat/stream] failed", { code, status, name, message });
}
