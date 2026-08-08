"use client";

import { useState } from "react";
import { MessageSquareText, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { McpPromptTestDialog } from "@/app/_components/mcp/McpPromptTestDialog";
import type { McpPromptInfo } from "@/app/_lib/types";

interface McpPromptListProps {
  serverId: string;
  prompts: McpPromptInfo[];
}

export function McpPromptList({ serverId, prompts }: McpPromptListProps) {
  const [selectedPrompt, setSelectedPrompt] = useState<McpPromptInfo | null>(
    null
  );

  if (prompts.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-[var(--mcp-line)] bg-white/60 px-3 py-5 text-center text-xs text-[var(--mcp-muted)]">
        이 서버에서 가져온 프롬프트가 없습니다.
      </div>
    );
  }

  return (
    <>
      <ul className="flex flex-col gap-2" aria-label="프롬프트 목록">
        {prompts.map((prompt) => (
          <li
            key={prompt.name}
            className="mcp-tool-item rounded-xl border px-3 py-2.5"
          >
            <div className="flex items-start gap-2.5">
              <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-md bg-[var(--mcp-accent-soft)] text-[var(--mcp-accent)]">
                <MessageSquareText className="size-3.5" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <p className="mcp-tool-name truncate font-mono text-xs font-semibold">
                    {prompt.name}
                  </p>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="mcp-btn-secondary h-7 shrink-0 px-2 text-xs"
                    onClick={() => setSelectedPrompt(prompt)}
                  >
                    <Play className="size-3.5" />
                    테스트
                  </Button>
                </div>
                {prompt.description ? (
                  <p className="mcp-tool-desc mt-1 text-xs leading-relaxed">
                    {prompt.description}
                  </p>
                ) : (
                  <p className="mcp-tool-desc mt-1 text-xs">설명 없음</p>
                )}
                {prompt.arguments.length > 0 ? (
                  <p className="mcp-tool-desc mt-1.5 text-[11px]">
                    인자 {prompt.arguments.length}개
                    {prompt.arguments.some((argument) => argument.required)
                      ? ` · 필수 ${
                          prompt.arguments.filter(
                            (argument) => argument.required
                          ).length
                        }개`
                      : ""}
                  </p>
                ) : (
                  <p className="mcp-tool-desc mt-1.5 text-[11px]">인자 없음</p>
                )}
              </div>
            </div>
          </li>
        ))}
      </ul>

      <McpPromptTestDialog
        open={selectedPrompt !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedPrompt(null);
        }}
        serverId={serverId}
        prompt={selectedPrompt}
      />
    </>
  );
}
