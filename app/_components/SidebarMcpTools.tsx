"use client";

import Link from "next/link";
import { Plug, Settings } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { McpConnectionCard } from "@/app/_components/McpConnectionSummary";
import type { McpListedConnection } from "@/app/_hooks/useMcpConnections";
import { cn } from "@/lib/utils";

interface SidebarMcpToolsProps {
  connections: McpListedConnection[];
  isAdmin?: boolean;
  onConnect?: (id: string) => void;
}

export function SidebarMcpTools({
  connections,
  isAdmin = false,
  onConnect,
}: SidebarMcpToolsProps) {
  const connected = connections.filter((item) => item.status === "connected");
  const toolTotal = connected.reduce((sum, item) => sum + item.tools.length, 0);
  const promptTotal = connected.reduce(
    (sum, item) => sum + item.prompts.length,
    0
  );
  const resourceTotal = connected.reduce(
    (sum, item) => sum + item.resources.length,
    0
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col border-t border-sky-200/80 bg-gradient-to-b from-white/40 to-sky-100/50">
      <div className="shrink-0 space-y-1 px-3 pb-1.5 pt-3">
        <div className="flex items-center gap-1.5">
          <Plug className="h-3.5 w-3.5 shrink-0 text-sky-700" />
          <p className="min-w-0 flex-1 text-xs font-semibold tracking-wide text-sky-800 uppercase">
            MCP 연결 상태
          </p>
          {isAdmin ? (
            <Link
              href="/mcp"
              aria-label="MCP 서버 설정"
              className={cn(
                buttonVariants({ variant: "ghost", size: "icon" }),
                "size-7 shrink-0 text-sky-700 hover:bg-sky-100 hover:text-sky-950"
              )}
            >
              <Settings className="h-3.5 w-3.5" />
            </Link>
          ) : null}
        </div>
        <p className="text-xs text-sky-800/70">
          {connected.length > 0
            ? `연결 ${connected.length}개 · 도구 ${toolTotal} · 프롬프트 ${promptTotal} · 리소스 ${resourceTotal}`
            : "연결된 서버가 없어요."}
        </p>
      </div>

      <ScrollArea className="min-h-0 flex-1 px-2">
        <div className="flex flex-col gap-2 px-1 pb-3 pr-2">
          {connections.length === 0 ? (
            <div className="rounded-xl border border-dashed border-sky-300/80 bg-white/60 px-3 py-4 text-center text-xs text-sky-800/70">
              연결된 서버가 없습니다.
            </div>
          ) : (
            connections.map((connection) => (
              <McpConnectionCard
                key={connection.id}
                connection={connection}
                compact
                onConnect={
                  canShowConnect(connection) && onConnect
                    ? () => onConnect(connection.id)
                    : undefined
                }
              />
            ))
          )}
        </div>
      </ScrollArea>
    </div>
  );
}

function canShowConnect(connection: McpListedConnection): boolean {
  if (connection.enabled === false) return false;
  return (
    connection.status === "disconnected" ||
    connection.status === "error" ||
    connection.status === "connecting"
  );
}
