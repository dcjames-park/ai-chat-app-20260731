import type {
  McpHttpConfig,
  McpKeyValue,
  McpServer,
  McpStdioConfig,
  McpTransport,
} from "@/app/_lib/types";
import type { Json } from "@/app/_lib/supabase/database.types";

export function mapMcpServerRow(row: {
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
