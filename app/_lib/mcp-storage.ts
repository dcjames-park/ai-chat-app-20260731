import type {
  McpHttpConfig,
  McpKeyValue,
  McpServer,
  McpStdioConfig,
  McpTransport,
} from "@/app/_lib/types";

const STORAGE_KEY = "ai-memo:mcp-servers:v1";

export function loadMcpServers(): McpServer[] {
  if (typeof window === "undefined") return [];

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];

    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    return parsed
      .map(toServer)
      .filter((server): server is McpServer => server !== null);
  } catch {
    return [];
  }
}

export function saveMcpServers(servers: McpServer[]): void {
  if (typeof window === "undefined") return;

  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(servers));
  } catch {
    // 용량 초과나 프라이빗 모드에서는 저장을 포기하고 메모리 상태만 유지한다.
  }
}

function toServer(value: unknown): McpServer | null {
  if (typeof value !== "object" || value === null) return null;

  const { id, name, transport, enabled, http, stdio, createdAt, updatedAt } =
    value as Record<string, unknown>;
  if (typeof id !== "string" || id.length === 0) return null;

  const resolvedTransport = toTransport(transport);
  const now = new Date().toISOString();

  return {
    id,
    name: typeof name === "string" && name.length > 0 ? name : "이름 없는 서버",
    transport: resolvedTransport,
    enabled: enabled !== false,
    http: resolvedTransport === "streamable-http" ? toHttpConfig(http) : null,
    stdio: resolvedTransport === "stdio" ? toStdioConfig(stdio) : null,
    createdAt: typeof createdAt === "string" ? createdAt : now,
    updatedAt: typeof updatedAt === "string" ? updatedAt : now,
  };
}

function toTransport(value: unknown): McpTransport {
  return value === "stdio" ? "stdio" : "streamable-http";
}

function toHttpConfig(value: unknown): McpHttpConfig {
  if (typeof value !== "object" || value === null) {
    return { url: "", headers: [] };
  }

  const { url, headers } = value as Record<string, unknown>;
  return {
    url: typeof url === "string" ? url : "",
    headers: toKeyValues(headers),
  };
}

function toStdioConfig(value: unknown): McpStdioConfig {
  if (typeof value !== "object" || value === null) {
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

  return value
    .map(toKeyValue)
    .filter((entry): entry is McpKeyValue => entry !== null);
}

function toKeyValue(value: unknown): McpKeyValue | null {
  if (typeof value !== "object" || value === null) return null;

  const { key, value: entryValue } = value as Record<string, unknown>;
  if (typeof key !== "string" || key.length === 0) return null;

  return { key, value: typeof entryValue === "string" ? entryValue : "" };
}
