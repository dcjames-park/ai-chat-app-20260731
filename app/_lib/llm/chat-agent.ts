import "server-only";

import {
  FunctionCallingConfigMode,
  type Content,
  type FunctionCall,
  type Part,
} from "@google/genai";
import { getGeminiClient, type LlmMessage } from "@/app/_lib/llm/gemini";
import {
  extractGeminiUsageMetadata,
  recordGeminiUsage,
} from "@/app/_lib/resources/gemini-usage";
import {
  buildMcpChatToolRegistry,
  executeMcpChatTool,
} from "@/app/_lib/mcp/chat-tools";
import { extractImageUrlsFromText } from "@/app/_lib/mcp/tool-images";

const BASE_SYSTEM_INSTRUCTION = `당신은 사용자의 메모와 생각 정리를 돕는 AI 어시스턴트입니다.
- 사용자가 쓴 언어로 답하고, 기본은 한국어입니다.
- 핵심을 먼저 말하고 필요할 때만 목록으로 정리합니다.
- 확실하지 않은 내용은 추측임을 밝히고, 모르면 모른다고 답합니다.
- 인사말이나 사족 없이 간결하게 답합니다.`;

const TOOL_SYSTEM_ADDENDUM = `
- 필요할 때만 제공된 MCP 도구를 사용합니다. 도구 없이 답할 수 있으면 도구를 호출하지 마세요.
- 사용자가 도구 사용을 명시적으로 요청하면 관련 도구를 사용합니다.
- 도구 결과를 바탕으로 사용자에게 친절히 설명합니다. 원시 JSON을 그대로 붙여넣지 마세요.
- 이미지 생성 도구를 쓸 때는 프롬프트를 영어로 넣어도 됩니다.
- 이미지 생성 도구 결과에 displayedInChat=true 이고 imageCount>0 일 때만 "이미지가 표시된다"고 짧게 설명하세요. displayedInChat=false 이면 이미지가 없다고 보고, 미드저니/DALL-E/외부 프롬프트 안내를 하지 마세요.
- 계산·조회처럼 간단한 요청에는 이미지 생성 등 무관한 도구를 호출하지 마세요.
- 위치→날씨처럼 앞 도구 결과가 필요한 경우, geocode/위치 조회를 먼저 호출하고 그 결과(좌표 등)로 get-weather를 다음 턴에 호출하세요. 한 번에 두 도구를 동시에 호출하지 마세요.`;

export type ChatAgentEvent =
  | { type: "delta"; text: string }
  | {
      type: "tool";
      phase: "start" | "end";
      name: string;
      serverName: string;
      isError?: boolean;
    }
  | { type: "image"; mimeType: string; data: string }
  | { type: "image_start"; id: string; mimeType: string }
  | { type: "image_chunk"; id: string; data: string }
  | { type: "image_end"; id: string };

const IMAGE_SSE_CHUNK_CHARS = 12_000;

const MAX_TOOL_ROUNDS = 5;
const LLM_TIMEOUT_MS = 45_000;
const TOOL_TIMEOUT_MS = 60_000;

function toContents(messages: LlmMessage[]): Content[] {
  return messages.map((message) => {
    const parts: Part[] = [];
    const text = message.content.trim();
    if (text.length > 0) {
      parts.push({ text: message.content });
    }

    if (message.role === "user" && message.images) {
      for (const image of message.images) {
        parts.push({
          inlineData: {
            mimeType: image.mimeType,
            data: image.data,
          },
        });
      }
    }

    if (parts.length === 0) {
      parts.push({ text: "" });
    }

    return {
      role: message.role === "assistant" ? "model" : "user",
      parts,
    };
  });
}

function extractText(parts: Part[] | undefined): string {
  if (!parts) return "";
  return parts
    .map((part) => (typeof part.text === "string" ? part.text : ""))
    .filter((text) => text.length > 0)
    .join("");
}

function mergeAbortSignals(
  ...signals: Array<AbortSignal | undefined>
): AbortSignal {
  const active = signals.filter((signal): signal is AbortSignal =>
    Boolean(signal)
  );
  if (active.length === 0) return new AbortController().signal;
  if (active.length === 1) return active[0];
  return AbortSignal.any(active);
}

async function withTimeout<T>(
  promise: Promise<T>,
  ms: number,
  label: string,
  signal?: AbortSignal
): Promise<T> {
  const timeout = AbortSignal.timeout(ms);
  const combined = mergeAbortSignals(signal, timeout);

  if (combined.aborted) {
    throw combined.reason instanceof Error
      ? combined.reason
      : new Error(`${label} aborted`);
  }

  let onAbort: (() => void) | undefined;
  try {
    return await new Promise<T>((resolve, reject) => {
      onAbort = () => {
        reject(
          combined.reason instanceof Error
            ? combined.reason
            : new Error(
                timeout.aborted
                  ? `${label} timed out after ${ms}ms`
                  : `${label} aborted`
              )
        );
      };
      if (combined.aborted) {
        onAbort();
        return;
      }
      combined.addEventListener("abort", onAbort, { once: true });
      promise.then(resolve, reject);
    });
  } finally {
    if (onAbort) combined.removeEventListener("abort", onAbort);
  }
}

/**
 * 연결된 MCP 도구가 있으면 Gemini function calling으로 자동 선택·실행한다.
 * 도구 루프는 non-stream으로 안정적으로 돌리고, 최종 텍스트는 청크로 흘린다.
 */
export async function* streamChat(params: {
  messages: LlmMessage[];
  signal: AbortSignal;
}): AsyncGenerator<ChatAgentEvent> {
  const { ai, model } = getGeminiClient();
  const registry = buildMcpChatToolRegistry();
  const hasTools = registry.declarations.length > 0;
  const contents = toContents(params.messages);

  const systemInstruction = hasTools
    ? `${BASE_SYSTEM_INSTRUCTION}${TOOL_SYSTEM_ADDENDUM}`
    : BASE_SYSTEM_INSTRUCTION;

  // 첫 LLM 응답 전에도 스트림이 살아 있음을 알린다 (버퍼링/무한 타이핑 방지).
  yield { type: "delta", text: "" };

  if (!hasTools) {
    yield* streamTextOnly({
      ai,
      model,
      contents,
      systemInstruction,
      signal: params.signal,
    });
    return;
  }

  const toolConfig = {
    tools: [{ functionDeclarations: registry.declarations }],
    toolConfig: {
      functionCallingConfig: {
        mode: FunctionCallingConfigMode.AUTO,
      },
    },
    automaticFunctionCalling: { disable: true as const },
  };

  const collectedToolOutputs: string[] = [];

  for (let round = 0; round <= MAX_TOOL_ROUNDS; round += 1) {
    const allowTools = round < MAX_TOOL_ROUNDS;
    const response = await withTimeout(
      ai.models.generateContent({
        model,
        contents,
        config: {
          systemInstruction,
          abortSignal: params.signal,
          ...(allowTools
            ? toolConfig
            : {
                toolConfig: {
                  functionCallingConfig: {
                    mode: FunctionCallingConfigMode.NONE,
                  },
                },
              }),
        },
      }),
      LLM_TIMEOUT_MS,
      "generateContent",
      params.signal
    );

    recordGeminiUsage(extractGeminiUsageMetadata(response) ?? undefined);

    const modelContent = response.candidates?.[0]?.content;
    const functionCalls = allowTools
      ? collectFunctionCalls(response.functionCalls, modelContent?.parts)
      : [];

    if (functionCalls.length === 0) {
      const text =
        extractText(modelContent?.parts) ||
        safeResponseText(response) ||
        summarizeToolOutputs(collectedToolOutputs);
      if (text) {
        yield* yieldInChunks(text);
      } else {
        yield {
          type: "delta",
          text: "응답을 만들지 못했어요. 잠시 후 다시 시도해 주세요.",
        };
      }
      return;
    }

    // thought signature 등이 포함된 원본 model content를 그대로 이어 붙여야 한다.
    if (modelContent?.parts?.length) {
      contents.push({
        role: "model",
        parts: modelContent.parts,
      });
    } else {
      contents.push({
        role: "model",
        parts: functionCalls.map((call) => ({ functionCall: call })),
      });
    }

    const responseParts: Part[] = [];
    const { run, defer } = partitionDependentToolCalls(functionCalls);

    for (const call of defer) {
      const name = call.name ?? "unknown";
      responseParts.push({
        functionResponse: {
          ...(call.id ? { id: call.id } : {}),
          name,
          response: {
            deferred: true,
            message:
              "이 도구는 앞선 도구 결과가 필요합니다. 이전 도구 출력(좌표 등)을 확인한 뒤 다음 턴에서 올바른 인자로 다시 호출하세요.",
          },
        },
      });
    }

    for (const call of run) {
      const name = call.name ?? "unknown";
      const args =
        call.args && typeof call.args === "object"
          ? (call.args as Record<string, unknown>)
          : {};
      const provisional = registry.refs.get(name);

      yield {
        type: "tool",
        phase: "start",
        name: provisional?.toolName ?? name,
        serverName: provisional?.serverName ?? "",
      };

      try {
        const executed = await withTimeout(
          executeMcpChatTool(registry, name, args),
          TOOL_TIMEOUT_MS,
          `tool:${name}`,
          params.signal
        );
        yield {
          type: "tool",
          phase: "end",
          name: executed.ref.toolName,
          serverName: executed.ref.serverName,
          isError: executed.result.isError,
        };

        if (executed.result.text.trim()) {
          collectedToolOutputs.push(
            `${executed.ref.serverName}.${executed.ref.toolName}: ${executed.result.text.trim()}`
          );
        }

        for (const image of executed.result.images) {
          if (!image.data || !image.mimeType) continue;
          yield* yieldImageEvents(image.mimeType, image.data);
        }

        if (executed.result.images.length === 0) {
          const imageUrls = extractImageUrlsFromText(executed.result.text);
          for (const url of imageUrls) {
            yield {
              type: "delta",
              text: `\n\n![generated image](${url})\n\n`,
            };
          }
        }

        responseParts.push({
          functionResponse: {
            ...(call.id ? { id: call.id } : {}),
            name,
            response: executed.response,
          },
        });
      } catch (error) {
        const message =
          error instanceof Error && error.name === "TimeoutError"
            ? "Tool execution timed out"
            : error instanceof Error
              ? error.message.slice(0, 200)
              : "Tool execution failed";
        yield {
          type: "tool",
          phase: "end",
          name: provisional?.toolName ?? name,
          serverName: provisional?.serverName ?? "",
          isError: true,
        };
        collectedToolOutputs.push(
          `${provisional?.serverName ?? "unknown"}.${provisional?.toolName ?? name}: (실패) ${message}`
        );
        responseParts.push({
          functionResponse: {
            ...(call.id ? { id: call.id } : {}),
            name,
            response: { error: message },
          },
        });
      }
    }

    contents.push({ role: "user", parts: responseParts });
  }

  const fallback = summarizeToolOutputs(collectedToolOutputs);
  yield {
    type: "delta",
    text:
      fallback ||
      "도구 호출이 너무 많아 여기서 멈췄어요. 질문을 조금 나눠 다시 시도해 주세요.",
  };
}

async function* streamTextOnly(params: {
  ai: ReturnType<typeof getGeminiClient>["ai"];
  model: string;
  contents: Content[];
  systemInstruction: string;
  signal: AbortSignal;
}): AsyncGenerator<ChatAgentEvent> {
  const response = await withTimeout(
    params.ai.models.generateContentStream({
      model: params.model,
      contents: params.contents,
      config: {
        systemInstruction: params.systemInstruction,
        abortSignal: params.signal,
      },
    }),
    LLM_TIMEOUT_MS,
    "generateContentStream",
    params.signal
  );

  let lastUsage: ReturnType<typeof extractGeminiUsageMetadata> = null;
  for await (const chunk of response) {
    if (params.signal.aborted) break;
    const usage = extractGeminiUsageMetadata(chunk);
    if (usage) lastUsage = usage;
    const text = safeResponseText(chunk);
    if (text) yield { type: "delta", text };
  }
  recordGeminiUsage(lastUsage ?? undefined);
}

function summarizeToolOutputs(outputs: string[]): string {
  if (outputs.length === 0) return "";
  if (outputs.length === 1) {
    const only = outputs[0];
    const sep = only.indexOf(": ");
    return sep >= 0 ? only.slice(sep + 2) : only;
  }
  return outputs.map((line) => `- ${line}`).join("\n");
}

function collectFunctionCalls(
  topLevel: FunctionCall[] | undefined,
  parts: Part[] | undefined
): FunctionCall[] {
  const bucket: FunctionCall[] = [];
  if (topLevel) {
    for (const call of topLevel) {
      if (call.name) mergeFunctionCall(bucket, call);
    }
  }
  if (parts) {
    for (const part of parts) {
      if (part.functionCall?.name) {
        mergeFunctionCall(bucket, part.functionCall);
      }
    }
  }
  return bucket;
}

function mergeFunctionCall(
  bucket: FunctionCall[],
  incoming: FunctionCall
): void {
  const key = `${incoming.id ?? ""}:${incoming.name ?? ""}:${JSON.stringify(
    incoming.args ?? {}
  )}`;
  const exists = bucket.some(
    (item) =>
      `${item.id ?? ""}:${item.name ?? ""}:${JSON.stringify(item.args ?? {})}` ===
      key
  );
  if (!exists) bucket.push(incoming);
}

function safeResponseText(response: {
  text?: string;
  candidates?: Array<{ content?: Content }>;
}): string {
  try {
    const direct = response.text;
    if (typeof direct === "string" && direct.length > 0) return direct;
  } catch {
    // functionCall 등 non-text part가 있으면 getter가 경고/예외를 낼 수 있다.
  }
  return extractText(response.candidates?.[0]?.content?.parts);
}

/**
 * Gemini가 geocode+get-weather를 한 턴에 동시에 내면, weather는 좌표 없이 실패한다.
 * 위치 조회를 먼저 실행하고 의존 도구는 다음 턴으로 미룬다.
 */
function partitionDependentToolCalls(calls: FunctionCall[]): {
  run: FunctionCall[];
  defer: FunctionCall[];
} {
  if (calls.length <= 1) return { run: calls, defer: [] };

  const isGeo = (name: string) =>
    /geocode|geocod|geo_?code|location|place|좌표/.test(name.toLowerCase());
  const isWeather = (name: string) =>
    /weather|forecast|날씨/.test(name.toLowerCase());

  const resolvedNames = calls.map((call) => {
    const functionName = call.name ?? "";
    // registry function name 또는 원본 도구명이 섞일 수 있어 둘 다 검사
    return functionName;
  });

  const hasGeo = resolvedNames.some(isGeo);
  const hasWeather = resolvedNames.some(isWeather);
  if (!hasGeo || !hasWeather) {
    return { run: calls, defer: [] };
  }

  const run = calls.filter((call) => isGeo(call.name ?? ""));
  const defer = calls.filter((call) => !isGeo(call.name ?? ""));
  if (run.length === 0) {
    return { run: [calls[0]], defer: calls.slice(1) };
  }
  return { run, defer };
}

function* yieldImageEvents(
  mimeType: string,
  data: string
): Generator<ChatAgentEvent> {
  if (data.length <= IMAGE_SSE_CHUNK_CHARS) {
    yield { type: "image", mimeType, data };
    return;
  }

  const id = `img-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 8)}`;
  yield { type: "image_start", id, mimeType };
  for (let offset = 0; offset < data.length; offset += IMAGE_SSE_CHUNK_CHARS) {
    yield {
      type: "image_chunk",
      id,
      data: data.slice(offset, offset + IMAGE_SSE_CHUNK_CHARS),
    };
  }
  yield { type: "image_end", id };
}

async function* yieldInChunks(text: string): AsyncGenerator<ChatAgentEvent> {
  // 한 틱에 전부를 밀어내면 React/SSE가 묶여 한 번에 그려진다. 짧게 나눠 흘린다.
  const size = 16;
  for (let index = 0; index < text.length; index += size) {
    yield { type: "delta", text: text.slice(index, index + size) };
    if (index + size < text.length) {
      await new Promise((resolve) => setTimeout(resolve, 18));
    }
  }
}
