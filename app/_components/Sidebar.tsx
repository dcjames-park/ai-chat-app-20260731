"use client";

import { useState } from "react";
import Image from "next/image";
import { Plus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { SidebarBottomPanel } from "@/app/_components/SidebarBottomPanel";
import type { SidebarPanelId } from "@/app/_components/SidebarBottomPanel";
import { SidebarChatItem } from "@/app/_components/SidebarChatItem";
import { toEmailGreeting } from "@/app/_lib/auth/display-name";
import type { AuthUserSummary } from "@/app/_lib/auth/types";
import type { ChatSession } from "@/app/_lib/types";
import type { McpListedConnection } from "@/app/_hooks/useMcpConnections";

interface SidebarProps {
  sessions: ChatSession[];
  activeId: string | null;
  isLoading: boolean;
  user: AuthUserSummary;
  isAdmin: boolean;
  mcpConnections: McpListedConnection[];
  onConnectMcp?: (id: string) => void;
  onSelect: (id: string) => void;
  onCreate: () => void;
  onRename: (id: string, title: string) => void;
  onDelete: (id: string) => void;
  bottomPanelKey?: number;
  initialOpenPanel?: SidebarPanelId | null;
}

export function Sidebar({
  sessions,
  activeId,
  isLoading,
  user,
  isAdmin,
  mcpConnections,
  onConnectMcp,
  onSelect,
  onCreate,
  onRename,
  onDelete,
  bottomPanelKey = 0,
  initialOpenPanel = null,
}: SidebarProps) {
  const [query, setQuery] = useState("");
  const [panelExpanded, setPanelExpanded] = useState(
    () => initialOpenPanel != null
  );
  const [seenBottomPanelKey, setSeenBottomPanelKey] = useState(bottomPanelKey);
  if (bottomPanelKey !== seenBottomPanelKey) {
    setSeenBottomPanelKey(bottomPanelKey);
    setPanelExpanded(initialOpenPanel != null);
  }
  const filtered = sessions.filter((session) =>
    sessionMatchesQuery(session, query)
  );
  const greeting = toEmailGreeting(user.email);

  return (
    <div className="flex h-full flex-col border-r border-sky-200/70 bg-gradient-to-b from-sky-50 via-blue-50/80 to-sky-50/60 text-sidebar-foreground">
      <div className="flex items-center gap-2.5 px-3 pt-4 pb-2">
        <div className="flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-sky-200/80">
          <Image
            src="/mcp-chat-logo.png"
            alt=""
            width={32}
            height={32}
            className="size-7 object-contain"
            priority
          />
        </div>
        <span className="truncate text-sm font-semibold tracking-tight text-sky-950">
          {greeting}
        </span>
      </div>

      <div className="px-3 py-2">
        <Button
          onClick={onCreate}
          variant="outline"
          className="w-full justify-start gap-2 rounded-xl border-sky-200 bg-white/80 text-sky-950 hover:bg-sky-100/80"
        >
          <Plus className="h-4 w-4" />
          새 채팅
        </Button>
      </div>

      {!panelExpanded ? (
        <>
          <div className="px-3 pb-2">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-sky-700/60" />
              <Input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="제목·메시지 검색"
                className="rounded-xl border-none bg-white/75 pl-8 text-sky-950 placeholder:text-sky-700/50"
              />
            </div>
          </div>

          <section className="flex min-h-0 flex-1 flex-col overflow-hidden">
            <div className="shrink-0 px-4 pb-1 pt-2">
              <p className="text-[11px] font-medium tracking-wide text-sky-800/70 uppercase">
                최근
              </p>
            </div>

            <ScrollArea className="min-h-0 flex-1 px-2">
              <div className="flex flex-col gap-0.5 py-1 pb-4">
                {isLoading ? (
                  <div
                    className="flex flex-col gap-1.5 px-2 py-1"
                    role="status"
                    aria-label="채팅 목록을 불러오는 중"
                  >
                    <Skeleton className="h-8 w-full rounded-lg" />
                    <Skeleton className="h-8 w-4/5 rounded-lg" />
                    <Skeleton className="h-8 w-3/5 rounded-lg" />
                  </div>
                ) : filtered.length === 0 ? (
                  <p className="px-2 py-6 text-center text-xs text-sky-800/60">
                    검색 결과가 없어요
                  </p>
                ) : (
                  filtered.map((session) => (
                    <SidebarChatItem
                      key={session.id}
                      session={session}
                      active={session.id === activeId}
                      onSelect={() => onSelect(session.id)}
                      onRename={(title) => onRename(session.id, title)}
                      onDelete={() => onDelete(session.id)}
                    />
                  ))
                )}
              </div>
            </ScrollArea>
          </section>
        </>
      ) : null}

      <SidebarBottomPanel
        key={bottomPanelKey}
        user={user}
        isAdmin={isAdmin}
        mcpConnections={mcpConnections}
        onConnectMcp={onConnectMcp}
        initialOpenPanel={initialOpenPanel}
        onExpandedChange={setPanelExpanded}
      />
    </div>
  );
}

function sessionMatchesQuery(session: ChatSession, rawQuery: string): boolean {
  const query = rawQuery.trim().toLowerCase();
  if (query.length === 0) return true;
  if (session.title.toLowerCase().includes(query)) return true;
  return session.messages.some((message) =>
    message.content.toLowerCase().includes(query)
  );
}
