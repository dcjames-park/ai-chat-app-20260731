import type { Content, FunctionCall, Part } from "@google/genai";
import type { LlmMessage } from "@/app/_lib/llm/gemini";

export function toContents(messages: LlmMessage[]): Content[] {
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

export function extractText(parts: Part[] | undefined): string {
  if (!parts) return "";
  return parts
    .map((part) => (typeof part.text === "string" ? part.text : ""))
    .filter((text) => text.length > 0)
    .join("");
}

export function mergeAbortSignals(
  ...signals: Array<AbortSignal | undefined>
): AbortSignal {
  const active = signals.filter((signal): signal is AbortSignal =>
    Boolean(signal)
  );
  if (active.length === 0) return new AbortController().signal;
  if (active.length === 1) return active[0];
  return AbortSignal.any(active);
}

export async function withTimeout<T>(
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

export function summarizeToolOutputs(outputs: string[]): string {
  if (outputs.length === 0) return "";
  if (outputs.length === 1) {
    const only = outputs[0];
    const sep = only.indexOf(": ");
    return sep >= 0 ? only.slice(sep + 2) : only;
  }
  return outputs.map((line) => `- ${line}`).join("\n");
}

export function collectFunctionCalls(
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

export function safeResponseText(response: {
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
export function partitionDependentToolCalls(calls: FunctionCall[]): {
  run: FunctionCall[];
  defer: FunctionCall[];
} {
  if (calls.length <= 1) return { run: calls, defer: [] };

  const isGeo = (name: string) =>
    /geocode|geocod|geo_?code|location|place|좌표/.test(name.toLowerCase());
  const isWeather = (name: string) =>
    /weather|forecast|날씨/.test(name.toLowerCase());

  const resolvedNames = calls.map((call) => call.name ?? "");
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
