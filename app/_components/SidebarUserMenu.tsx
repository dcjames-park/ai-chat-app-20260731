"use client";

import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { getSupabaseBrowserClient } from "@/app/_lib/supabase/client";
import type { AuthUserSummary } from "@/app/_lib/auth/types";

interface SidebarUserMenuProps {
  user: AuthUserSummary;
}

export function SidebarUserMenu({ user }: SidebarUserMenuProps) {
  const router = useRouter();
  const initials = getInitials(user.name || user.email);

  async function handleSignOut() {
    const supabase = getSupabaseBrowserClient();
    await supabase.auth.signOut();
    router.replace("/login");
    router.refresh();
  }

  return (
    <div className="flex items-center gap-2 rounded-xl px-2 py-2 hover:bg-sky-100/60 dark:hover:bg-sidebar-accent">
      <Avatar size="sm">
        {user.avatarUrl ? <AvatarImage src={user.avatarUrl} alt="" /> : null}
        <AvatarFallback className="bg-sky-100 text-sky-800 dark:bg-muted dark:text-foreground">
          {initials}
        </AvatarFallback>
      </Avatar>
      <div className="flex min-w-0 flex-1 flex-col leading-tight">
        <span className="truncate text-sm font-medium text-sky-950 dark:text-sidebar-foreground">
          {user.name || user.email}
        </span>
        {user.name ? (
          <span className="truncate text-xs text-sky-800/65 dark:text-muted-foreground">
            {user.email}
          </span>
        ) : null}
      </div>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="size-8 shrink-0 text-sky-700/70 hover:bg-sky-100 hover:text-sky-950 dark:text-muted-foreground dark:hover:bg-sidebar-accent dark:hover:text-foreground"
        aria-label="로그아웃"
        onClick={() => void handleSignOut()}
      >
        <LogOut className="h-4 w-4" />
      </Button>
    </div>
  );
}

function getInitials(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return "?";
  const parts = trimmed.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0]![0]!}${parts[1]![0]!}`.toUpperCase();
  }
  return trimmed.slice(0, 2).toUpperCase();
}
