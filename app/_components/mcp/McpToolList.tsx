"use client";

import { useState } from "react";
import { Wrench } from "lucide-react";
import { McpToolTestPanel } from "@/app/_components/mcp/McpToolTestPanel";
import type { McpToolInfo } from "@/app/_lib/types";
import { cn } from "@/lib/utils";

interface McpToolListProps {
  serverId: string;
  tools: McpToolInfo[];
}

export function McpToolList({ serverId, tools }: McpToolListProps) {
  const [selectedName, setSelectedName] = useState<string | null>(null);

  if (tools.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-[var(--mcp-line)] bg-white/60 px-3 py-5 text-center text-xs text-[var(--mcp-muted)]">
        이 서버에서 가져온 도구가 없습니다.
      </div>
    );
  }

  const selectedTool =
    tools.find((tool) => tool.name === selectedName) ?? tools[0] ?? null;

  return (
    <div className="mcp-tool-workspace flex min-h-[32rem] overflow-hidden rounded-xl border border-[var(--mcp-line)]">
      <aside className="mcp-tool-workspace-list flex w-full shrink-0 flex-col sm:w-[15.5rem] md:w-[17rem]">
        <div className="flex items-center justify-between border-b border-[var(--mcp-line)] px-3 py-2.5">
          <h3 className="text-xs font-semibold tracking-wide text-[var(--mcp-ink)]">
            도구 목록
          </h3>
          <span className="rounded-full bg-[var(--mcp-accent-soft)] px-2 py-0.5 text-[11px] font-medium text-[var(--mcp-accent)]">
            {tools.length}개
          </span>
        </div>
        <ul
          className="min-h-0 flex-1 overflow-y-auto p-2"
          aria-label="도구 목록"
          role="listbox"
        >
          {tools.map((tool) => {
            const selected = selectedTool?.name === tool.name;
            return (
              <li key={tool.name}>
                <button
                  type="button"
                  role="option"
                  aria-selected={selected}
                  onClick={() => setSelectedName(tool.name)}
                  className={cn(
                    "flex w-full items-start gap-2 rounded-lg px-2.5 py-2 text-left transition-colors",
                    selected
                      ? "bg-white text-[var(--mcp-accent)] shadow-sm ring-1 ring-[var(--mcp-line)]"
                      : "text-[var(--mcp-ink)] hover:bg-white/70"
                  )}
                >
                  <span
                    className={cn(
                      "mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-md",
                      selected
                        ? "bg-[var(--mcp-accent-soft)] text-[var(--mcp-accent)]"
                        : "bg-[var(--mcp-soft)] text-[var(--mcp-muted)]"
                    )}
                  >
                    <Wrench className="size-3.5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-mono text-xs font-semibold">
                      {tool.name}
                    </span>
                    <span
                      className={cn(
                        "mt-0.5 line-clamp-2 block text-[11px] leading-relaxed",
                        selected
                          ? "text-[var(--mcp-accent)]/80"
                          : "text-[var(--mcp-muted)]"
                      )}
                    >
                      {tool.description || "설명 없음"}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </aside>

      <section
        className="mcp-tool-workspace-panel flex min-h-0 min-w-0 flex-1 flex-col"
        aria-label="도구 테스트"
      >
        <div className="border-b border-[var(--mcp-line)] px-4 py-2.5">
          <h3 className="text-xs font-semibold tracking-wide text-[var(--mcp-ink)]">
            도구 테스트
          </h3>
          <p className="mt-0.5 truncate font-mono text-[11px] text-[var(--mcp-muted)]">
            {selectedTool?.name ?? "도구를 선택해 주세요"}
          </p>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          {selectedTool ? (
            <McpToolTestPanel serverId={serverId} tool={selectedTool} />
          ) : (
            <div className="flex h-full items-center justify-center text-sm text-[var(--mcp-muted)]">
              왼쪽에서 도구를 선택해 주세요.
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
