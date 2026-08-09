"use client";

import { useState, type FormEvent } from "react";
import { LoaderCircle, Sparkles } from "lucide-react";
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
import { fetchPromptText } from "@/app/_components/ChatPromptHintMenu";
import type { ChatPromptTarget } from "@/app/_lib/chat-prompt-target";

export type { ChatPromptTarget };

interface ChatPromptInsertDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  target: ChatPromptTarget | null;
  onInsert: (text: string) => void;
}

export function ChatPromptInsertDialog({
  open,
  onOpenChange,
  target,
  onInsert,
}: ChatPromptInsertDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>프롬프트 넣기</DialogTitle>
          <DialogDescription>
            {target
              ? `${target.serverName} · ${target.prompt.name}`
              : "프롬프트를 선택해 주세요."}
          </DialogDescription>
        </DialogHeader>
        {target ? (
          <PromptInsertForm
            key={`${target.serverId}:${target.prompt.name}`}
            target={target}
            onCancel={() => onOpenChange(false)}
            onInsert={(text) => {
              onInsert(text);
              onOpenChange(false);
            }}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function PromptInsertForm({
  target,
  onCancel,
  onInsert,
}: {
  target: ChatPromptTarget;
  onCancel: () => void;
  onInsert: (text: string) => void;
}) {
  const { prompt, serverId } = target;
  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(prompt.arguments.map((argument) => [argument.name, ""]))
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isRunning, setIsRunning] = useState(false);
  const [runError, setRunError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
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

    try {
      const text = await fetchPromptText(
        { serverId, serverName: target.serverName, prompt },
        values
      );
      onInsert(text);
    } catch (error) {
      setRunError(
        error instanceof Error
          ? error.message
          : "연결에 문제가 있어요. 잠시 후 다시 시도해 주세요."
      );
    } finally {
      setIsRunning(false);
    }
  }

  return (
    <form onSubmit={(event) => void handleSubmit(event)} className="flex flex-col gap-4">
      {prompt.description ? (
        <p className="rounded-lg bg-muted/60 px-3 py-2 text-xs leading-relaxed text-muted-foreground">
          {prompt.description}
        </p>
      ) : null}

      {prompt.arguments.length === 0 ? (
        <p className="text-xs text-muted-foreground">
          입력 인자가 없습니다. 바로 채팅 입력창에 넣을 수 있어요.
        </p>
      ) : (
        <div className="flex flex-col gap-3">
          {prompt.arguments.map((argument) => (
            <div key={argument.name} className="flex flex-col gap-1.5">
              <Label htmlFor={`chat-prompt-${argument.name}`}>
                <span className="font-mono">{argument.name}</span>
                {argument.required ? (
                  <span className="ml-1 text-destructive">*</span>
                ) : null}
              </Label>
              <Input
                id={`chat-prompt-${argument.name}`}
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

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel}>
          취소
        </Button>
        <Button type="submit" disabled={isRunning}>
          {isRunning ? (
            <LoaderCircle className="animate-spin" />
          ) : (
            <Sparkles />
          )}
          입력창에 넣기
        </Button>
      </DialogFooter>
    </form>
  );
}

