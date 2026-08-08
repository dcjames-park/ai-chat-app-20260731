"use client";

import { useState } from "react";
import { Eye, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { McpResourceViewDialog } from "@/app/_components/mcp/McpResourceViewDialog";
import type { McpResourceInfo } from "@/app/_lib/types";

interface McpResourceListProps {
  serverId: string;
  resources: McpResourceInfo[];
}

export function McpResourceList({ serverId, resources }: McpResourceListProps) {
  const [selectedResource, setSelectedResource] =
    useState<McpResourceInfo | null>(null);

  if (resources.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-[var(--mcp-line)] bg-white/60 px-3 py-5 text-center text-xs text-[var(--mcp-muted)]">
        이 서버에서 가져온 리소스가 없습니다.
      </div>
    );
  }

  return (
    <>
      <ul className="flex flex-col gap-2" aria-label="리소스 목록">
        {resources.map((resource) => (
          <li
            key={resource.uri}
            className="mcp-tool-item rounded-xl border px-3 py-2.5"
          >
            <div className="flex items-start gap-2.5">
              <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-md bg-[var(--mcp-accent-soft)] text-[var(--mcp-accent)]">
                <FileText className="size-3.5" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <p className="mcp-tool-name truncate text-xs font-semibold">
                    {resource.name}
                  </p>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="mcp-btn-secondary h-7 shrink-0 px-2 text-xs"
                    onClick={() => setSelectedResource(resource)}
                  >
                    <Eye className="size-3.5" />
                    보기
                  </Button>
                </div>
                <p className="mcp-tool-desc mt-1 truncate font-mono text-[11px]">
                  {resource.uri}
                </p>
                {resource.description ? (
                  <p className="mcp-tool-desc mt-1 text-xs leading-relaxed">
                    {resource.description}
                  </p>
                ) : null}
              </div>
            </div>
          </li>
        ))}
      </ul>

      <McpResourceViewDialog
        open={selectedResource !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedResource(null);
        }}
        serverId={serverId}
        resource={selectedResource}
      />
    </>
  );
}
