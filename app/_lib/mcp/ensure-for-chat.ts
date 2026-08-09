import "server-only";

import { mapMcpServerRow } from "@/app/_lib/mcp/map-server-row";
import {
  connectMcpServer,
  getMcpConnection,
} from "@/app/_lib/mcp/session-manager";
import { createSupabaseServerClient } from "@/app/_lib/supabase/server";
import type { McpServer } from "@/app/_lib/types";

const MAX_CHAT_CONNECT_ATTEMPTS = 3;
const RETRY_DELAY_MS = 800;

export type McpChatEnsureNotice = {
  level: "success" | "error";
  message: string;
};

/**
 * 채팅 요청 직전에 enabled MCP 서버 연결을 확인하고,
 * 끊긴 서버는 최대 3회 자동 연결을 시도한다.
 */
export async function ensureMcpServersForChat(
  signal: AbortSignal
): Promise<McpChatEnsureNotice[]> {
  const servers = await loadEnabledMcpServers();
  if (servers.length === 0 || signal.aborted) return [];

  const targets = servers.filter(
    (server) => getMcpConnection(server.id)?.status !== "connected"
  );
  if (targets.length === 0) return [];

  const results = await Promise.all(
    targets.map(async (server) => {
      const ok = await connectWithRetries(server, signal);
      return { name: server.name, ok };
    })
  );

  if (signal.aborted) return [];

  const connected = results.filter((item) => item.ok).map((item) => item.name);
  const failed = results.filter((item) => !item.ok).map((item) => item.name);
  const notices: McpChatEnsureNotice[] = [];

  if (connected.length > 0) {
    notices.push({
      level: "success",
      message: formatNames(connected, "서버에 자동 연결됐습니다."),
    });
  }
  if (failed.length > 0) {
    notices.push({
      level: "error",
      message: formatNames(
        failed,
        "서버 자동 연결에 실패했습니다. 답변을 계속합니다."
      ),
    });
  }

  return notices;
}

async function connectWithRetries(
  server: McpServer,
  signal: AbortSignal
): Promise<boolean> {
  for (let attempt = 1; attempt <= MAX_CHAT_CONNECT_ATTEMPTS; attempt += 1) {
    if (signal.aborted) return false;

    try {
      await connectMcpServer(server);
      return getMcpConnection(server.id)?.status === "connected";
    } catch {
      if (attempt >= MAX_CHAT_CONNECT_ATTEMPTS || signal.aborted) {
        return false;
      }
      await delay(RETRY_DELAY_MS, signal);
    }
  }
  return false;
}

async function loadEnabledMcpServers(): Promise<McpServer[]> {
  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("mcp_servers")
      .select("id, name, transport, enabled, http, stdio, created_at, updated_at")
      .eq("enabled", true)
      .order("created_at", { ascending: true });

    if (error) {
      console.error("[mcp/ensure-for-chat] load failed", error.message);
      return [];
    }

    return (data ?? []).map(mapMcpServerRow);
  } catch (error) {
    const message =
      error instanceof Error ? error.message.slice(0, 200) : "unknown";
    console.error("[mcp/ensure-for-chat] load failed", message);
    return [];
  }
}

function formatNames(names: string[], suffix: string): string {
  if (names.length === 1) {
    return `${names[0]} ${suffix}`;
  }
  return `${names.join(", ")} ${suffix}`;
}

function delay(ms: number, signal: AbortSignal): Promise<void> {
  if (signal.aborted) return Promise.resolve();
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      resolve();
    };
    signal.addEventListener("abort", onAbort, { once: true });
  });
}
