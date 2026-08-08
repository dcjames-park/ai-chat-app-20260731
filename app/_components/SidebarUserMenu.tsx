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
    <div className="shrink-0 border-t border-sky-200/80 p-2">
      <div className="flex items-center gap-2 rounded-xl px-2 py-2 hover:bg-sky-100/60">
        <Avatar size="sm">
          {user.avatarUrl ? (
            <AvatarImage src={user.avatarUrl} alt="" />
          ) : null}
          <AvatarFallback className="bg-sky-100 text-sky-800">
            {initials}
          </AvatarFallback>
        </Avatar>
        <div className="flex min-w-0 flex-1 flex-col leading-tight">
          <span className="truncate text-sm font-medium text-sky-950">
            {user.name || user.email}
          </span>
          {user.name ? (
            <span className="truncate text-xs text-sky-800/65">
              {user.email}
            </span>
          ) : null}
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-8 shrink-0 text-sky-700/70 hover:bg-sky-100 hover:text-sky-950"
          aria-label="로그아웃"
          onClick={() => void handleSignOut()}
        >
          <LogOut className="h-4 w-4" />
        </Button>
      </div>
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
