"use client";

import { Sparkles } from "lucide-react";
import type { ChatPromptTarget } from "@/app/_lib/chat-prompt-target";
import { cn } from "@/lib/utils";

interface ChatPromptHintMenuProps {
  items: ChatPromptTarget[];
  activeIndex: number;
  onSelect: (item: ChatPromptTarget) => void;
  onHover: (index: number) => void;
}

export function ChatPromptHintMenu({
  items,
  activeIndex,
  onSelect,
  onHover,
}: ChatPromptHintMenuProps) {
  if (items.length === 0) {
    return (
      <div className="rounded-2xl border border-border bg-background px-3 py-3 text-xs text-muted-foreground shadow-lg">
        일치하는 MCP 프롬프트가 없어요.
      </div>
    );
  }

  return (
    <ul
      role="listbox"
      aria-label="MCP 프롬프트 힌트"
      className="max-h-56 overflow-y-auto rounded-2xl border border-border bg-background py-1 shadow-lg"
    >
      {items.map((item, index) => (
        <li
          key={`${item.serverId}:${item.prompt.name}`}
          role="option"
          aria-selected={index === activeIndex}
        >
          <button
            type="button"
            className={cn(
              "flex w-full items-start gap-2 px-3 py-2 text-left text-sm transition-colors",
              index === activeIndex
                ? "bg-muted text-foreground"
                : "hover:bg-muted/70"
            )}
            onMouseEnter={() => onHover(index)}
            onClick={() => onSelect(item)}
          >
            <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" />
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium">
                /{item.prompt.name}
              </span>
              <span className="block truncate text-xs text-muted-foreground">
                {item.serverName}
                {item.prompt.description
                  ? ` · ${item.prompt.description}`
                  : ""}
              </span>
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

export function parseSlashQuery(value: string): string | null {
  if (!value.startsWith("/")) return null;
  if (value.includes("\n")) return null;
  return value.slice(1);
}

export async function fetchPromptText(
  target: ChatPromptTarget,
  args: Record<string, string> = {}
): Promise<string> {
  const response = await fetch("/api/mcp/prompt", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      serverId: target.serverId,
      promptName: target.prompt.name,
      arguments: args,
    }),
  });

  if (!response.ok) {
    throw new Error(await readErrorMessage(response));
  }

  const body: unknown = await response.json();
  if (typeof body !== "object" || body === null) {
    throw new Error("프롬프트 결과가 비어 있어요.");
  }
  const result = (body as { result?: unknown }).result;
  if (typeof result !== "object" || result === null) {
    throw new Error("프롬프트 결과가 비어 있어요.");
  }
  const text = (result as { text?: unknown }).text;
  if (typeof text !== "string" || text.trim().length === 0) {
    throw new Error("프롬프트 결과가 비어 있어요.");
  }
  return text;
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
    // 아래 기본 문구
  }
  return "프롬프트를 불러오지 못했어요. 다시 시도해 주세요.";
}
