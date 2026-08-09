"use client";

import Link from "next/link";
import {
  FileText,
  MessageSquareText,
  Plug,
  Settings,
  Wrench,
} from "lucide-react";
import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import type { McpListedConnection } from "@/app/_hooks/useMcpConnections";
import { cn } from "@/lib/utils";

interface McpStatusPanelProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  connections: McpListedConnection[];
  registeredCount: number;
}

export function McpStatusPanel({
  open,
  onOpenChange,
  connections,
  registeredCount,
}: McpStatusPanelProps) {
  const connected = connections.filter((item) => item.status === "connected");
  const toolTotal = connected.reduce((sum, item) => sum + item.tools.length, 0);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="flex w-full flex-col gap-0 p-0 sm:max-w-md"
      >
        <SheetHeader className="border-b border-black/5 px-4 py-4 text-left">
          <SheetTitle>MCP 연결 상태</SheetTitle>
          <SheetDescription>
            {connected.length > 0
              ? `연결 ${connected.length}개 · 도구 ${toolTotal}개`
              : registeredCount > 0
                ? "연결된 서버가 없어요. /mcp에서 연결해 주세요."
                : "등록된 MCP 서버가 없어요."}
          </SheetDescription>
        </SheetHeader>

        <ScrollArea className="min-h-0 flex-1">
          <div className="flex flex-col gap-3 px-4 py-4">
            {connections.length === 0 ? (
              <div className="rounded-xl border border-dashed border-black/10 bg-muted/40 px-4 py-8 text-center text-sm text-muted-foreground">
                연결된 서버가 없습니다.
              </div>
            ) : (
              connections.map((connection) => (
                <ConnectionCard key={connection.id} connection={connection} />
              ))
            )}
          </div>
        </ScrollArea>

        <div className="border-t border-black/5 px-4 py-3">
          <Link
            href="/mcp"
            onClick={() => onOpenChange(false)}
            className={cn(
              buttonVariants({ variant: "outline" }),
              "w-full justify-center gap-2"
            )}
          >
            <Settings className="size-4" />
            MCP 서버 관리
          </Link>
        </div>
      </SheetContent>
    </Sheet>
  );
}

function ConnectionCard({ connection }: { connection: McpListedConnection }) {
  const isConnected = connection.status === "connected";

  return (
    <section className="rounded-xl border border-black/10 bg-white px-3 py-3 shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="truncate text-sm font-semibold text-[#191919]">
            {connection.name}
          </h3>
          <StatusLabel
            status={connection.status}
            errorMessage={connection.errorMessage}
          />
        </div>
        {isConnected ? (
          <span className="shrink-0 rounded-full bg-[#e8f5e9] px-2 py-0.5 text-[11px] font-medium text-[#2e7d32]">
            도구 {connection.tools.length}
          </span>
        ) : null}
      </div>

      {connection.errorMessage ? (
        <p
          className={
            connection.status === "error"
              ? "mt-2 rounded-lg bg-destructive/10 px-2.5 py-1.5 text-xs text-destructive"
              : connection.status === "connected"
                ? "mt-2 rounded-lg bg-[#e8f5e9] px-2.5 py-1.5 text-xs text-[#2e7d32]"
                : "mt-2 rounded-lg bg-[#e3f2fd] px-2.5 py-1.5 text-xs text-[#1565c0]"
          }
        >
          {connection.errorMessage}
        </p>
      ) : null}

      {isConnected ? (
        <div className="mt-3 flex flex-col gap-2">
          <CapabilityRow
            icon={<Wrench className="size-3.5" />}
            label="도구"
            count={connection.tools.length}
            names={connection.tools.map((tool) => tool.name)}
          />
          <CapabilityRow
            icon={<MessageSquareText className="size-3.5" />}
            label="프롬프트"
            count={connection.prompts.length}
            names={connection.prompts.map((prompt) => prompt.name)}
          />
          <CapabilityRow
            icon={<FileText className="size-3.5" />}
            label="리소스"
            count={connection.resources.length}
            names={connection.resources.map((resource) => resource.name)}
          />
        </div>
      ) : null}
    </section>
  );
}

function CapabilityRow({
  icon,
  label,
  count,
  names,
}: {
  icon: ReactNode;
  label: string;
  count: number;
  names: string[];
}) {
  return (
    <div className="rounded-lg bg-[#f7f7f7] px-2.5 py-2">
      <div className="flex items-center gap-1.5 text-xs font-medium text-[#555]">
        <span className="text-[#888]">{icon}</span>
        {label}
        <Badge
          variant="secondary"
          className="ml-auto h-5 rounded-full px-1.5 text-[10px]"
        >
          {count}
        </Badge>
      </div>
      {count > 0 ? (
        <ul className="mt-1.5 flex flex-col gap-0.5">
          {names.slice(0, 8).map((name) => (
            <li
              key={name}
              className="truncate font-mono text-[11px] text-[#333]"
            >
              {name}
            </li>
          ))}
          {names.length > 8 ? (
            <li className="text-[11px] text-muted-foreground">
              외 {names.length - 8}개
            </li>
          ) : null}
        </ul>
      ) : (
        <p className="mt-1 text-[11px] text-muted-foreground">없음</p>
      )}
    </div>
  );
}

function StatusLabel({
  status,
  errorMessage,
}: {
  status: McpListedConnection["status"];
  errorMessage?: string;
}) {
  if (status === "connected") {
    return (
      <p className="mt-0.5 flex items-center gap-1 text-[11px] text-[#2e7d32]">
        <span className="size-1.5 rounded-full bg-[#2e7d32]" aria-hidden />
        연결됨
      </p>
    );
  }
  if (status === "connecting") {
    return (
      <p className="mt-0.5 flex items-center gap-1 text-[11px] text-[#1565c0]">
        <Plug className="size-3" />
        {errorMessage?.includes("재연결") ? "재연결 중" : "처리 중"}
      </p>
    );
  }
  if (status === "error") {
    return <p className="mt-0.5 text-[11px] text-destructive">연결 안 됨</p>;
  }
  return (
    <p className="mt-0.5 text-[11px] text-[var(--kakao-meta)]">미연결</p>
  );
}
