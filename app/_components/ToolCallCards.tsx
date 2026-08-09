"use client";

import { useState } from "react";
import {
  CheckCircle2,
  ChevronDown,
  LoaderCircle,
  TriangleAlert,
  Wrench,
} from "lucide-react";
import type { ParsedToolCall } from "@/app/_lib/chat-message-parts";
import { cn } from "@/lib/utils";

interface ToolCallCardsProps {
  tools: ParsedToolCall[];
}

export function ToolCallCards({ tools }: ToolCallCardsProps) {
  const [expanded, setExpanded] = useState(false);
  if (tools.length === 0) return null;

  const running = tools.some((tool) => tool.status === "running");
  const failed = tools.some((tool) => tool.status === "error");
  const open = running || expanded;

  return (
    <div className="rounded-xl border border-border/80 bg-muted/40">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setExpanded((value) => !value)}
        className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-medium text-foreground/90"
      >
        <Wrench className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
        <span className="min-w-0 flex-1 truncate">
          {running
            ? `도구 실행 중 · ${tools.length}개`
            : failed
              ? `도구 ${tools.length}개 · 일부 실패`
              : `사용한 도구 ${tools.length}개`}
        </span>
        <ChevronDown
          className={cn(
            "h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform",
            open && "rotate-180"
          )}
        />
      </button>

      {open ? (
        <ul className="space-y-1.5 border-t border-border/70 px-3 py-2">
          {tools.map((tool) => (
            <li
              key={tool.id}
              className="flex items-start gap-2 rounded-lg bg-background/80 px-2.5 py-2 text-xs"
            >
              <StatusIcon status={tool.status} />
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium text-foreground">
                  {tool.label}
                </p>
                <p className="text-muted-foreground">{statusLabel(tool.status)}</p>
              </div>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

function StatusIcon({ status }: { status: ParsedToolCall["status"] }) {
  if (status === "running") {
    return (
      <LoaderCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 animate-spin text-sky-600" />
    );
  }
  if (status === "error") {
    return (
      <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-destructive" />
    );
  }
  return (
    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
  );
}

function statusLabel(status: ParsedToolCall["status"]): string {
  if (status === "running") return "실행 중";
  if (status === "error") return "실패";
  return "완료";
}
