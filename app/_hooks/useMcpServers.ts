"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { loadMcpServers, saveMcpServers } from "@/app/_lib/mcp-storage";
import type { McpServer, McpServerInput } from "@/app/_lib/types";

const EMPTY_SERVERS: McpServer[] = [];

function createId(): string {
  return `mcp-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function restoreServers(): McpServer[] {
  if (typeof window === "undefined") return EMPTY_SERVERS;
  return loadMcpServers();
}

function subscribeToNothing(): () => void {
  return () => {};
}

export function useMcpServers() {
  // 서버 HTML에는 저장된 서버 목록이 없으므로, 하이드레이션 이후에만 복원한 값을 노출한다.
  const isHydrated = useSyncExternalStore(
    subscribeToNothing,
    () => true,
    () => false
  );
  const [servers, setServers] = useState<McpServer[]>(restoreServers);

  useEffect(() => {
    if (!isHydrated) return;
    saveMcpServers(servers);
  }, [servers, isHydrated]);

  const createServer = useCallback((input: McpServerInput) => {
    const now = new Date().toISOString();
    setServers((prev) => [
      ...prev,
      { ...input, id: createId(), createdAt: now, updatedAt: now },
    ]);
  }, []);

  const updateServer = useCallback((id: string, input: McpServerInput) => {
    setServers((prev) =>
      prev.map((server) =>
        server.id === id
          ? { ...server, ...input, updatedAt: new Date().toISOString() }
          : server
      )
    );
  }, []);

  const removeServer = useCallback((id: string) => {
    setServers((prev) => prev.filter((server) => server.id !== id));
  }, []);

  const toggleEnabled = useCallback((id: string, enabled: boolean) => {
    setServers((prev) =>
      prev.map((server) =>
        server.id === id
          ? { ...server, enabled, updatedAt: new Date().toISOString() }
          : server
      )
    );
  }, []);

  return {
    servers: isHydrated ? servers : EMPTY_SERVERS,
    isHydrated,
    createServer,
    updateServer,
    removeServer,
    toggleEnabled,
  };
}
