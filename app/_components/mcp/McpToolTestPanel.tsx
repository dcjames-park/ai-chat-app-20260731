"use client";

import { useState } from "react";
import { LoaderCircle, Play, Wrench } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { McpToolCallResult, McpToolInfo } from "@/app/_lib/types";

interface McpToolTestPanelProps {
  serverId: string;
  tool: McpToolInfo;
}

export function McpToolTestPanel({ serverId, tool }: McpToolTestPanelProps) {
  return (
    <ToolTestForm
      key={`${serverId}:${tool.name}`}
      serverId={serverId}
      tool={tool}
    />
  );
}

interface ToolTestFormProps {
  serverId: string;
  tool: McpToolInfo;
}

function ToolTestForm({ serverId, tool }: ToolTestFormProps) {
  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(tool.properties.map((property) => [property.name, ""]))
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isRunning, setIsRunning] = useState(false);
  const [submittedArgs, setSubmittedArgs] = useState<Record<
    string,
    unknown
  > | null>(null);
  const [translatedKeys, setTranslatedKeys] = useState<string[]>([]);
  const [result, setResult] = useState<McpToolCallResult | null>(null);
  const [runError, setRunError] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const nextErrors: Record<string, string> = {};
    for (const property of tool.properties) {
      if (property.required && values[property.name]?.trim().length === 0) {
        nextErrors[property.name] = "필수 값입니다.";
      }
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    let args: Record<string, unknown>;
    try {
      args = buildArguments(tool, values);
    } catch (error) {
      setRunError(
        error instanceof Error ? error.message : "인자 형식을 확인해 주세요."
      );
      return;
    }

    setIsRunning(true);
    setRunError(null);
    setResult(null);
    setSubmittedArgs(args);
    setTranslatedKeys([]);

    try {
      const response = await fetch("/api/mcp/call", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          serverId,
          toolName: tool.name,
          arguments: args,
        }),
      });

      if (!response.ok) {
        setRunError(await readErrorMessage(response));
        return;
      }

      const body: unknown = await response.json();
      const nextResult = extractResult(body);
      if (!nextResult) {
        setRunError("결과를 해석하지 못했어요.");
        return;
      }

      const sentArgs = extractSentArguments(body);
      if (sentArgs) {
        setSubmittedArgs(sentArgs);
      }
      setTranslatedKeys(extractTranslatedKeys(body));
      setResult(nextResult);
    } catch {
      setRunError("연결에 문제가 있어요. 잠시 후 다시 시도해 주세요.");
    } finally {
      setIsRunning(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="flex h-full min-h-0 flex-col gap-4"
    >
        <div className="flex items-start gap-2.5 border-b border-[var(--mcp-line)] pb-3">
        <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-[var(--mcp-accent-soft)] text-[var(--mcp-accent)]">
          <Wrench className="size-4" />
        </span>
        <div className="min-w-0">
          <h4 className="mcp-tool-name truncate font-mono text-sm font-semibold">
            {tool.name}
          </h4>
          <p className="mcp-tool-desc mt-0.5 text-xs">
            인자를 넣고 실행 결과를 확인합니다.
          </p>
        </div>
      </div>

      {tool.description ? (
        <p className="rounded-lg bg-[var(--mcp-soft)] px-3 py-2 text-xs leading-relaxed text-[var(--mcp-muted)]">
          {tool.description}
        </p>
      ) : null}

      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto pr-1">
        {tool.properties.length === 0 ? (
          <p className="text-xs text-[var(--mcp-muted)]">
            이 도구는 입력 인자가 없습니다. 바로 실행할 수 있어요.
          </p>
        ) : (
          <div className="flex flex-col gap-3">
            {tool.properties.map((property) => (
              <div key={property.name} className="flex flex-col gap-1.5">
                <Label htmlFor={`tool-arg-${property.name}`}>
                  <span className="font-mono">{property.name}</span>
                  {property.required ? (
                    <span className="ml-1 text-[var(--mcp-danger)]">*</span>
                  ) : null}
                  <span className="ml-2 text-xs font-normal text-[var(--mcp-muted)]">
                    {property.type}
                  </span>
                </Label>
                {property.type === "object" || property.type === "array" ? (
                  <Textarea
                    id={`tool-arg-${property.name}`}
                    value={values[property.name] ?? ""}
                    onChange={(event) =>
                      setValues((prev) => ({
                        ...prev,
                        [property.name]: event.target.value,
                      }))
                    }
                    placeholder={
                      property.type === "array"
                        ? '["example"]'
                        : '{"key":"value"}'
                    }
                    rows={3}
                    className="font-mono text-xs"
                    aria-invalid={Boolean(errors[property.name])}
                  />
                ) : (
                  <Input
                    id={`tool-arg-${property.name}`}
                    value={values[property.name] ?? ""}
                    onChange={(event) =>
                      setValues((prev) => ({
                        ...prev,
                        [property.name]: event.target.value,
                      }))
                    }
                    placeholder={property.description || property.type}
                    aria-invalid={Boolean(errors[property.name])}
                  />
                )}
                {property.description ? (
                  <p className="text-xs text-[var(--mcp-muted)]">
                    {property.description}
                  </p>
                ) : null}
                {errors[property.name] ? (
                  <p className="text-xs text-[var(--mcp-danger)]">
                    {errors[property.name]}
                  </p>
                ) : null}
              </div>
            ))}
          </div>
        )}

        {runError ? (
          <p className="rounded-lg bg-[var(--mcp-danger-soft)] px-3 py-2 text-xs text-[var(--mcp-danger)]">
            {runError}
          </p>
        ) : null}

        {submittedArgs !== null || result ? (
          <div className="flex flex-col gap-3">
            {submittedArgs !== null ? (
              <div className="flex flex-col gap-1.5">
                <Label>요청 인자</Label>
                {translatedKeys.length > 0 ? (
                  <p className="text-[11px] text-[var(--mcp-accent)]">
                    한국어 프롬프트를 영어로 변환해 요청했습니다 (
                    {translatedKeys.join(", ")}).
                  </p>
                ) : null}
                <pre className="max-h-40 overflow-auto rounded-lg border border-[var(--mcp-line)] bg-[var(--mcp-tool)] px-3 py-2 font-mono text-xs whitespace-pre-wrap text-[var(--mcp-ink)]">
                  {formatSubmittedArgs(submittedArgs)}
                </pre>
              </div>
            ) : null}

            {result?.text ? (
              <div className="flex flex-col gap-1.5">
                <Label>실행 결과</Label>
                <pre
                  className={`max-h-56 overflow-auto rounded-lg border px-3 py-2 font-mono text-xs whitespace-pre-wrap ${
                    result.isError
                      ? "border-transparent bg-[var(--mcp-danger-soft)] text-[var(--mcp-danger)]"
                      : "border-[var(--mcp-line)] bg-[var(--mcp-tool)] text-[var(--mcp-ink)]"
                  }`}
                >
                  {result.text}
                </pre>
              </div>
            ) : null}

            {result && result.images.length > 0 ? (
              <div className="flex flex-col gap-1.5">
                <Label>이미지 {result.images.length}개</Label>
                <div className="flex flex-col gap-2">
                  {result.images.map((image, index) => (
                    // eslint-disable-next-line @next/next/no-img-element -- MCP 도구가 반환한 base64 이미지를 그대로 표시한다.
                    <img
                      key={`${image.mimeType}-${index}`}
                      src={`data:${image.mimeType};base64,${image.data}`}
                      alt={`실행 결과 이미지 ${index + 1}`}
                      className="max-h-72 w-full rounded-lg border border-[var(--mcp-line)] object-contain"
                    />
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        ) : null}
      </div>

      <div className="flex shrink-0 justify-end border-t border-[var(--mcp-line)] pt-3">
        <Button
          type="submit"
          disabled={isRunning}
          className="mcp-btn-primary shadow-none"
        >
          {isRunning ? <LoaderCircle className="animate-spin" /> : <Play />}
          실행
        </Button>
      </div>
    </form>
  );
}

function formatSubmittedArgs(args: Record<string, unknown>): string {
  if (Object.keys(args).length === 0) {
    return "(인자 없음)";
  }
  return JSON.stringify(args, null, 2);
}

function buildArguments(
  tool: McpToolInfo,
  values: Record<string, string>
): Record<string, unknown> {
  const args: Record<string, unknown> = {};

  for (const property of tool.properties) {
    const raw = values[property.name]?.trim() ?? "";
    if (raw.length === 0) continue;
    args[property.name] = coerceValue(raw, property.type, property.name);
  }

  return args;
}

function coerceValue(raw: string, type: string, name: string): unknown {
  if (type === "number" || type === "integer") {
    const value = Number(raw);
    if (Number.isNaN(value)) {
      throw new Error(`${name}은(는) 숫자여야 합니다.`);
    }
    return type === "integer" ? Math.trunc(value) : value;
  }

  if (type === "boolean") {
    if (raw === "true" || raw === "1") return true;
    if (raw === "false" || raw === "0") return false;
    throw new Error(`${name}은(는) true 또는 false여야 합니다.`);
  }

  if (type === "object" || type === "array") {
    try {
      return JSON.parse(raw) as unknown;
    } catch {
      throw new Error(`${name}은(는) 올바른 JSON이어야 합니다.`);
    }
  }

  return raw;
}

function extractResult(body: unknown): McpToolCallResult | null {
  if (typeof body !== "object" || body === null) return null;
  const result = (body as { result?: unknown }).result;
  if (typeof result !== "object" || result === null) return null;

  const { isError, text, images } = result as Record<string, unknown>;
  if (typeof text !== "string") return null;
  return { isError: isError === true, text, images: toImages(images) };
}

function extractSentArguments(
  body: unknown
): Record<string, unknown> | null {
  if (typeof body !== "object" || body === null) return null;
  const value = (body as { arguments?: unknown }).arguments;
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return null;
  }
  return value as Record<string, unknown>;
}

function extractTranslatedKeys(body: unknown): string[] {
  if (typeof body !== "object" || body === null) return [];
  const value = (body as { translatedKeys?: unknown }).translatedKeys;
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string");
}

function toImages(value: unknown): McpToolCallResult["images"] {
  if (!Array.isArray(value)) return [];

  return value
    .map((item) => {
      if (typeof item !== "object" || item === null) return null;
      const { mimeType, data } = item as Record<string, unknown>;
      if (typeof mimeType !== "string" || typeof data !== "string") {
        return null;
      }
      return { mimeType, data };
    })
    .filter(
      (item): item is McpToolCallResult["images"][number] => item !== null
    );
}

async function readErrorMessage(response: Response): Promise<string> {
  try {
    const body: unknown = await response.json();
    if (
      typeof body === "object" &&
      body !== null &&
      typeof (body as { message?: unknown }).message === "string"
    ) {
      return (body as { message: string }).message;
    }
  } catch {
    // 아래 기본 문구로 대체
  }
  return "도구 실행에 실패했어요. 다시 시도해 주세요.";
}
