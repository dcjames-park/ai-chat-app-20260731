"use client";

import { useState } from "react";
import { Plus, Search, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { SidebarChatItem } from "@/app/_components/SidebarChatItem";
import type { ChatSession } from "@/app/_lib/types";

interface SidebarProps {
  sessions: ChatSession[];
  activeId: string | null;
  isLoading: boolean;
  onSelect: (id: string) => void;
  onCreate: () => void;
  onRename: (id: string, title: string) => void;
  onDelete: (id: string) => void;
}

export function Sidebar({
  sessions,
  activeId,
  isLoading,
  onSelect,
  onCreate,
  onRename,
  onDelete,
}: SidebarProps) {
  const [query, setQuery] = useState("");
  const filtered = sessions.filter((session) =>
    session.title.toLowerCase().includes(query.trim().toLowerCase())
  );

  return (
    <div className="flex h-full flex-col bg-sidebar text-sidebar-foreground">
      <div className="flex items-center gap-2 px-3 pt-3 pb-1">
        <Sparkles className="h-4 w-4 text-sidebar-foreground" />
        <span className="text-sm font-semibold">AI 메모</span>
      </div>

      <div className="px-3 py-2">
        <Button
          onClick={onCreate}
          variant="outline"
          className="w-full justify-start gap-2 border-sidebar-border bg-sidebar hover:bg-sidebar-accent"
        >
          <Plus className="h-4 w-4" />
          새 채팅
        </Button>
      </div>

      <div className="px-3 pb-2">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="채팅 검색"
            className="border-none bg-sidebar-accent/50 pl-8"
          />
        </div>
      </div>

      <ScrollArea className="min-h-0 flex-1 px-2">
        <div className="flex flex-col gap-0.5 py-1 pb-4">
          {isLoading ? (
            <div
              className="flex flex-col gap-1.5 px-2 py-1"
              role="status"
              aria-label="채팅 목록을 불러오는 중"
            >
              <Skeleton className="h-6 w-full" />
              <Skeleton className="h-6 w-4/5" />
              <Skeleton className="h-6 w-3/5" />
            </div>
          ) : filtered.length === 0 ? (
            <p className="px-2 py-6 text-center text-xs text-muted-foreground">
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

      <div className="border-t border-sidebar-border p-2">
        <div className="flex items-center gap-2 rounded-lg px-2 py-2 text-sm hover:bg-sidebar-accent">
          <Avatar size="sm">
            <AvatarFallback>대</AvatarFallback>
          </Avatar>
          <div className="flex min-w-0 flex-col leading-tight">
            <span className="truncate font-medium">대철</span>
            <span className="truncate text-xs text-muted-foreground">
              무료 플랜
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
