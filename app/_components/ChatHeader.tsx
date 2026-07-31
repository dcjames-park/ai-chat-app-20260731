"use client";

import { useState } from "react";
import Link from "next/link";
import { Menu, Plug, Search, Settings, SquarePen } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { McpStatusPanel } from "@/app/_components/McpStatusPanel";
import type { McpListedConnection } from "@/app/_hooks/useMcpConnections";
import { cn } from "@/lib/utils";

interface ChatHeaderProps {
  title: string;
  onOpenSidebar: () => void;
  onNewChat: () => void;
  mcpConnections: McpListedConnection[];
  mcpRegisteredCount: number;
}

export function ChatHeader({
  title,
  onOpenSidebar,
  onNewChat,
  mcpConnections,
  mcpRegisteredCount,
}: ChatHeaderProps) {
  const [isMcpOpen, setIsMcpOpen] = useState(false);
  const connectedCount = mcpConnections.filter(
    (item) => item.status === "connected"
  ).length;
  const hasError = mcpConnections.some((item) => item.status === "error");

  return (
    <>
      <header className="flex h-14 shrink-0 items-center gap-1 border-b border-black/5 bg-[var(--kakao-header)] px-2 sm:px-3">
        <Button
          variant="ghost"
          size="icon"
          className="md:hidden"
          onClick={onOpenSidebar}
          aria-label="채팅 목록 열기"
        >
          <Menu className="h-5 w-5" />
        </Button>
        <div className="min-w-0 flex-1 px-1">
          <h1 className="truncate text-[15px] font-semibold text-[#191919]">
            {title}
          </h1>
          <p className="truncate text-[11px] text-[var(--kakao-meta)]">돼지 AI</p>
        </div>
        <Button
          variant="ghost"
          size="icon"
          className="text-[#555]"
          aria-label="검색"
          disabled
        >
          <Search className="h-5 w-5" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="relative text-[#555]"
          aria-label={
            connectedCount > 0
              ? `MCP 연결 ${connectedCount}개`
              : "MCP 연결 상태"
          }
          onClick={() => setIsMcpOpen(true)}
        >
          <Plug className="h-5 w-5" />
          {connectedCount > 0 ? (
            <span className="absolute top-1.5 right-1.5 flex size-4 items-center justify-center rounded-full bg-[#2e7d32] text-[9px] font-semibold text-white">
              {connectedCount > 9 ? "9+" : connectedCount}
            </span>
          ) : hasError ? (
            <span className="absolute top-1.5 right-1.5 size-2 rounded-full bg-destructive" />
          ) : null}
        </Button>
        <Link
          href="/mcp"
          aria-label="MCP 서버 설정"
          className={cn(
            buttonVariants({ variant: "ghost", size: "icon" }),
            "text-[#555]"
          )}
        >
          <Settings className="h-5 w-5" />
        </Link>
        <Button
          variant="ghost"
          size="icon"
          className="text-[#555] md:hidden"
          onClick={onNewChat}
          aria-label="새 채팅"
        >
          <SquarePen className="h-5 w-5" />
        </Button>
      </header>

      <McpStatusPanel
        open={isMcpOpen}
        onOpenChange={setIsMcpOpen}
        connections={mcpConnections}
        registeredCount={mcpRegisteredCount}
      />
    </>
  );
}
