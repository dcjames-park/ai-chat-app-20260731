"use client";

import { useState } from "react";
import { LoaderCircle, Play } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { McpPromptInfo } from "@/app/_lib/types";

interface McpPromptTestDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  serverId: string;
  prompt: McpPromptInfo | null;
}

export function McpPromptTestDialog({
  open,
  onOpenChange,
  serverId,
  prompt,
}: McpPromptTestDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>프롬프트 테스트</DialogTitle>
          <DialogDescription>
            {prompt
              ? `${prompt.name} 인자를 넣고 생성된 메시지를 확인합니다.`
              : "프롬프트를 선택해 주세요."}
          </DialogDescription>
        </DialogHeader>

        {prompt ? (
          <PromptTestForm
            key={`${serverId}:${prompt.name}`}
            serverId={serverId}
            prompt={prompt}
            onClose={() => onOpenChange(false)}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

interface PromptTestFormProps {
  serverId: string;
  prompt: McpPromptInfo;
  onClose: () => void;
}

function PromptTestForm({ serverId, prompt, onClose }: PromptTestFormProps) {
  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(prompt.arguments.map((argument) => [argument.name, ""]))
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isRunning, setIsRunning] = useState(false);
  const [resultText, setResultText] = useState<string | null>(null);
  const [runError, setRunError] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const nextErrors: Record<string, string> = {};
    for (const argument of prompt.arguments) {
      if (argument.required && values[argument.name]?.trim().length === 0) {
        nextErrors[argument.name] = "필수 값입니다.";
      }
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setIsRunning(true);
    setRunError(null);
    setResultText(null);

    try {
      const response = await fetch("/api/mcp/prompt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          serverId,
          promptName: prompt.name,
          arguments: values,
        }),
      });

      if (!response.ok) {
        setRunError(await readErrorMessage(response));
        return;
      }

      const body: unknown = await response.json();
      const text = extractPromptText(body);
      if (text === null) {
        setRunError("결과를 해석하지 못했어요.");
        return;
      }
      setResultText(text);
    } catch {
      setRunError("연결에 문제가 있어요. 잠시 후 다시 시도해 주세요.");
    } finally {
      setIsRunning(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      {prompt.description ? (
        <p className="rounded-lg bg-muted/60 px-3 py-2 text-xs leading-relaxed text-muted-foreground">
          {prompt.description}
        </p>
      ) : null}

      {prompt.arguments.length === 0 ? (
        <p className="text-xs text-muted-foreground">
          이 프롬프트는 입력 인자가 없습니다. 바로 실행할 수 있어요.
        </p>
      ) : (
        <div className="flex flex-col gap-3">
          {prompt.arguments.map((argument) => (
            <div key={argument.name} className="flex flex-col gap-1.5">
              <Label htmlFor={`prompt-arg-${argument.name}`}>
                <span className="font-mono">{argument.name}</span>
                {argument.required ? (
                  <span className="ml-1 text-destructive">*</span>
                ) : null}
              </Label>
              <Input
                id={`prompt-arg-${argument.name}`}
                value={values[argument.name] ?? ""}
                onChange={(event) =>
                  setValues((prev) => ({
                    ...prev,
                    [argument.name]: event.target.value,
                  }))
                }
                placeholder={argument.description || argument.name}
                aria-invalid={Boolean(errors[argument.name])}
              />
              {argument.description ? (
                <p className="text-xs text-muted-foreground">
                  {argument.description}
                </p>
              ) : null}
              {errors[argument.name] ? (
                <p className="text-xs text-destructive">
                  {errors[argument.name]}
                </p>
              ) : null}
            </div>
          ))}
        </div>
      )}

      {runError ? (
        <p className="rounded-lg bg-destructive/10 px-3 py-2 text-xs text-destructive">
          {runError}
        </p>
      ) : null}

      {resultText !== null ? (
        <div className="flex flex-col gap-1.5">
          <Label>생성된 메시지</Label>
          <pre className="max-h-56 overflow-auto rounded-lg border border-border bg-muted/40 px-3 py-2 font-mono text-xs whitespace-pre-wrap text-foreground">
            {resultText}
          </pre>
        </div>
      ) : null}

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          닫기
        </Button>
        <Button type="submit" disabled={isRunning}>
          {isRunning ? <LoaderCircle className="animate-spin" /> : <Play />}
          실행
        </Button>
      </DialogFooter>
    </form>
  );
}

function extractPromptText(body: unknown): string | null {
  if (typeof body !== "object" || body === null) return null;
  const result = (body as { result?: unknown }).result;
  if (typeof result !== "object" || result === null) return null;

  const { text } = result as Record<string, unknown>;
  return typeof text === "string" ? text : null;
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
  return "프롬프트 실행에 실패했어요. 다시 시도해 주세요.";
}
