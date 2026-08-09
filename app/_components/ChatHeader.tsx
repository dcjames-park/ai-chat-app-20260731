"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut, Menu, Plug, SquarePen, Waypoints } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ArchitectureDialog } from "@/app/_components/ArchitectureDialog";
import { getSupabaseBrowserClient } from "@/app/_lib/supabase/client";

interface ChatHeaderProps {
  title: string;
  onOpenSidebar: () => void;
  onOpenMcpStatus: () => void;
  onNewChat: () => void;
}

export function ChatHeader({
  title,
  onOpenSidebar,
  onOpenMcpStatus,
  onNewChat,
}: ChatHeaderProps) {
  const router = useRouter();
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [architectureOpen, setArchitectureOpen] = useState(false);

  async function handleSignOut() {
    if (isSigningOut) return;
    setIsSigningOut(true);
    try {
      const supabase = getSupabaseBrowserClient();
      await supabase.auth.signOut();
      router.replace("/login");
      router.refresh();
    } catch {
      setIsSigningOut(false);
    }
  }

  return (
    <header className="flex h-12 shrink-0 items-center gap-1 bg-transparent px-2 sm:px-3">
      <Button
        variant="ghost"
        size="icon"
        className="md:hidden"
        onClick={onOpenSidebar}
        aria-label="채팅 목록과 메뉴 열기"
      >
        <Menu className="h-5 w-5" />
      </Button>
      <div className="min-w-0 flex-1 px-1">
        <h1 className="truncate text-sm font-medium text-foreground/90">
          {title}
        </h1>
      </div>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="text-muted-foreground hover:text-foreground md:hidden"
        aria-label="Architecture"
        onClick={() => setArchitectureOpen(true)}
      >
        <Waypoints className="h-4 w-4" />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="text-muted-foreground hover:text-foreground md:hidden"
        aria-label="MCP 연결 상태 보기"
        onClick={onOpenMcpStatus}
      >
        <Plug className="h-4 w-4" />
      </Button>
      <Button
        variant="ghost"
        size="icon"
        className="text-muted-foreground hover:text-foreground md:hidden"
        onClick={onNewChat}
        aria-label="새 채팅"
      >
        <SquarePen className="h-4 w-4" />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="text-muted-foreground hover:text-foreground md:hidden"
        aria-label="로그아웃"
        disabled={isSigningOut}
        onClick={() => void handleSignOut()}
      >
        <LogOut className="h-4 w-4" />
      </Button>
      <ArchitectureDialog
        open={architectureOpen}
        onOpenChange={setArchitectureOpen}
      />
    </header>
  );
}
