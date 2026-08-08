import type {
  McpHttpConfig,
  McpKeyValue,
  McpServer,
  McpStdioConfig,
  McpTransport,
} from "@/app/_lib/types";
import {
  getSupabaseBrowserClient,
  isSupabaseConfigured,
} from "@/app/_lib/supabase/client";
import type { Json } from "@/app/_lib/supabase/database.types";

export async function loadMcpServers(): Promise<McpServer[]> {
  if (!isSupabaseConfigured()) return [];

  const supabase = getSupabaseBrowserClient();
  const { data, error } = await supabase
    .from("mcp_servers")
    .select("id, name, transport, enabled, http, stdio, created_at, updated_at")
    .order("created_at", { ascending: true });

  if (error) {
    console.error("[mcp-storage] load failed", error.message);
    return [];
  }

  return (data ?? []).map(toServer);
}

export async function saveMcpServers(servers: McpServer[]): Promise<void> {
  if (!isSupabaseConfigured()) return;

  const supabase = getSupabaseBrowserClient();
  const { data: existing, error: existingError } = await supabase
    .from("mcp_servers")
    .select("id");

  if (existingError) {
    console.error("[mcp-storage] list failed", existingError.message);
    return;
  }

  const nextIds = new Set(servers.map((server) => server.id));
  const removeIds = (existing ?? [])
    .map((row) => row.id)
    .filter((id) => !nextIds.has(id));

  if (removeIds.length > 0) {
    const { error } = await supabase
      .from("mcp_servers")
      .delete()
      .in("id", removeIds);
    if (error) {
      console.error("[mcp-storage] delete failed", error.message);
      return;
    }
  }

  if (servers.length === 0) return;

  const { error } = await supabase.from("mcp_servers").upsert(
    servers.map((server) => ({
      id: server.id,
      name: server.name,
      transport: server.transport,
      enabled: server.enabled,
      http: (server.http ?? null) as Json | null,
      stdio: (server.stdio ?? null) as Json | null,
      created_at: server.createdAt,
      updated_at: server.updatedAt,
    })),
    { onConflict: "id" }
  );

  if (error) {
    console.error("[mcp-storage] upsert failed", error.message);
  }
}

function toServer(row: {
  id: string;
  name: string;
  transport: McpTransport;
  enabled: boolean;
  http: Json | null;
  stdio: Json | null;
  created_at: string;
  updated_at: string;
}): McpServer {
  return {
    id: row.id,
    name: row.name,
    transport: row.transport,
    enabled: row.enabled,
    http: row.transport === "streamable-http" ? toHttpConfig(row.http) : null,
    stdio: row.transport === "stdio" ? toStdioConfig(row.stdio) : null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toHttpConfig(value: Json | null): McpHttpConfig {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return { url: "", headers: [] };
  }
  const { url, headers } = value as Record<string, unknown>;
  return {
    url: typeof url === "string" ? url : "",
    headers: toKeyValues(headers),
  };
}

function toStdioConfig(value: Json | null): McpStdioConfig {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return { command: "", args: [], env: [], cwd: "" };
  }
  const { command, args, env, cwd } = value as Record<string, unknown>;
  return {
    command: typeof command === "string" ? command : "",
    args: Array.isArray(args)
      ? args.filter((arg): arg is string => typeof arg === "string")
      : [],
    env: toKeyValues(env),
    cwd: typeof cwd === "string" ? cwd : "",
  };
}

function toKeyValues(value: unknown): McpKeyValue[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry) => {
    if (typeof entry !== "object" || entry === null) return [];
    const { key, value: entryValue } = entry as Record<string, unknown>;
    if (typeof key !== "string" || key.length === 0) return [];
    return [
      { key, value: typeof entryValue === "string" ? entryValue : "" },
    ];
  });
}
