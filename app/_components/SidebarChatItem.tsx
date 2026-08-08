"use client";

import { useState } from "react";
import { MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type { ChatSession } from "@/app/_lib/types";

interface SidebarChatItemProps {
  session: ChatSession;
  active: boolean;
  onSelect: () => void;
  onRename: (title: string) => void;
  onDelete: () => void;
}

export function SidebarChatItem({
  session,
  active,
  onSelect,
  onRename,
  onDelete,
}: SidebarChatItemProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState(session.title);

  function commitRename() {
    const trimmed = draft.trim();
    onRename(trimmed.length > 0 ? trimmed : session.title);
    setIsEditing(false);
  }

  if (isEditing) {
    return (
      <Input
        autoFocus
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={commitRename}
        onKeyDown={(event) => {
          if (event.key === "Enter") commitRename();
          if (event.key === "Escape") {
            setDraft(session.title);
            setIsEditing(false);
          }
        }}
        className="bg-sidebar"
      />
    );
  }

  return (
    <div
      className={cn(
        "group relative flex items-center rounded-xl text-sm text-sky-950/85 transition-colors hover:bg-sky-100/80",
        active && "bg-sky-200/70 font-medium text-sky-950"
      )}
    >
      <button
        type="button"
        onClick={onSelect}
        className="min-w-0 flex-1 truncate px-3 py-2.5 text-left"
      >
        {session.title}
      </button>
      <DropdownMenu>
        <DropdownMenuTrigger
          aria-label="채팅 옵션"
          className={cn(
            "mr-1 flex shrink-0 items-center justify-center rounded-md p-1 opacity-0 hover:bg-sidebar-accent/80 focus-visible:opacity-100 group-hover:opacity-100 data-popup-open:opacity-100",
            active && "opacity-0 group-hover:opacity-100"
          )}
        >
          <MoreHorizontal className="h-4 w-4" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" side="right">
          <DropdownMenuItem onClick={() => setIsEditing(true)}>
            <Pencil className="h-4 w-4" />
            이름 변경
          </DropdownMenuItem>
          <DropdownMenuItem variant="destructive" onClick={onDelete}>
            <Trash2 className="h-4 w-4" />
            삭제
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
