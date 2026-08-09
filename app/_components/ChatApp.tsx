"use client";

import { useEffect, useMemo, useState } from "react";
import { Sidebar } from "@/app/_components/Sidebar";
import type { SidebarPanelId } from "@/app/_components/SidebarBottomPanel";
import { ChatWindow } from "@/app/_components/ChatWindow";
import { McpConnectionNotices } from "@/app/_components/McpConnectionNotices";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { useChat } from "@/app/_hooks/useChat";
import {
  useMcpConnections,
  type McpListedConnection,
} from "@/app/_hooks/useMcpConnections";
import { useMcpServers } from "@/app/_hooks/useMcpServers";
import type { AuthUserSummary } from "@/app/_lib/auth/types";

interface ChatAppProps {
  user: AuthUserSummary;
  isAdmin: boolean;
}

export function ChatApp({ user, isAdmin }: ChatAppProps) {
  const chat = useChat();
  const { servers } = useMcpServers();
  const { connections, connect, notices, dismissNotice } = useMcpConnections();
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [shouldFocusMcp, setShouldFocusMcp] = useState(false);
  const [mobileBottomPanel, setMobileBottomPanel] = useState<{
    key: number;
    panel: SidebarPanelId | null;
  }>({ key: 0, panel: null });

  const mcpConnections = useMemo(
    () => mergeMcpConnections(servers, connections),
    [servers, connections]
  );

  const serversById = useMemo(
    () => new Map(servers.map((server) => [server.id, server])),
    [servers]
  );

  function handleConnectMcp(id: string) {
    const server = serversById.get(id);
    if (!server?.enabled) return;
    void connect(server);
  }

  function selectAndClose(id: string) {
    chat.selectChat(id);
    setIsMobileSidebarOpen(false);
  }

  function createAndClose() {
    chat.createChat();
    setIsMobileSidebarOpen(false);
  }

  function openMcpStatus() {
    setMobileBottomPanel((prev) => ({
      key: prev.key + 1,
      panel: "mcp",
    }));
    setShouldFocusMcp(true);
    setIsMobileSidebarOpen(true);
  }

  useEffect(() => {
    if (!isMobileSidebarOpen || !shouldFocusMcp) return;
    const timer = window.setTimeout(() => {
      document
        .getElementById("sidebar-mcp-status")
        ?.scrollIntoView({ behavior: "smooth", block: "nearest" });
      setShouldFocusMcp(false);
    }, 220);
    return () => window.clearTimeout(timer);
  }, [isMobileSidebarOpen, shouldFocusMcp]);

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-background text-foreground">
      <aside className="hidden w-72 shrink-0 md:flex">
        <Sidebar
          sessions={chat.sessions}
          activeId={chat.activeId}
          isLoading={!chat.isHydrated}
          user={user}
          isAdmin={isAdmin}
          mcpConnections={mcpConnections}
          onConnectMcp={handleConnectMcp}
          onSelect={selectAndClose}
          onCreate={createAndClose}
          onRename={chat.renameChat}
          onDelete={chat.deleteChat}
        />
      </aside>

      <Sheet open={isMobileSidebarOpen} onOpenChange={setIsMobileSidebarOpen}>
        <SheetContent side="left" className="w-72 gap-0 p-0 sm:max-w-72">
          <Sidebar
            sessions={chat.sessions}
            activeId={chat.activeId}
            isLoading={!chat.isHydrated}
            user={user}
            isAdmin={isAdmin}
            mcpConnections={mcpConnections}
            onConnectMcp={handleConnectMcp}
            onSelect={selectAndClose}
            onCreate={createAndClose}
            onRename={chat.renameChat}
            onDelete={chat.deleteChat}
            bottomPanelKey={mobileBottomPanel.key}
            initialOpenPanel={mobileBottomPanel.panel}
          />
        </SheetContent>
      </Sheet>

      <main className="min-w-0 flex-1">
        <ChatWindow
          session={chat.activeSession}
          isLoading={!chat.isHydrated}
          isStreaming={chat.isStreaming}
          mcpConnections={mcpConnections}
          onSend={chat.sendMessage}
          onStop={chat.stopStreaming}
          onRetry={chat.retryMessage}
          onContinue={chat.continueMessage}
          onOpenSidebar={() => setIsMobileSidebarOpen(true)}
          onOpenMcpStatus={openMcpStatus}
          onNewChat={createAndClose}
        />
      </main>

      <McpConnectionNotices notices={notices} onDismiss={dismissNotice} />
    </div>
  );
}

function mergeMcpConnections(
  servers: { id: string; name: string; enabled: boolean }[],
  connections: McpListedConnection[]
): McpListedConnection[] {
  const byId = new Map(connections.map((item) => [item.id, item]));
  const seen = new Set<string>();
  const merged: McpListedConnection[] = [];

  for (const server of servers) {
    seen.add(server.id);
    const live = byId.get(server.id);
    if (live) {
      merged.push({
        ...live,
        name: server.name || live.name,
        enabled: server.enabled,
      });
      continue;
    }
    merged.push({
      id: server.id,
      name: server.name,
      status: "disconnected",
      tools: [],
      prompts: [],
      resources: [],
      enabled: server.enabled,
    });
  }

  for (const live of connections) {
    if (seen.has(live.id)) continue;
    merged.push(live);
  }

  return merged.sort((a, b) => {
    const rank = (status: McpListedConnection["status"]) => {
      if (status === "connected") return 0;
      if (status === "connecting") return 1;
      if (status === "error") return 2;
      return 3;
    };
    const byStatus = rank(a.status) - rank(b.status);
    if (byStatus !== 0) return byStatus;
    return a.name.localeCompare(b.name, "ko");
  });
}
