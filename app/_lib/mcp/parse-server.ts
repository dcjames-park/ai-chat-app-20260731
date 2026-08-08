import type {
  McpHttpConfig,
  McpKeyValue,
  McpServer,
  McpStdioConfig,
  McpTransport,
} from "@/app/_lib/types";

export class McpRequestError extends Error {
  constructor(message = "Invalid MCP server payload") {
    super(message);
    this.name = "McpRequestError";
  }
}

export function parseMcpServer(body: unknown): McpServer {
  if (typeof body !== "object" || body === null) {
    throw new McpRequestError();
  }

  const {
    id,
    name,
    transport,
    enabled,
    http,
    stdio,
    createdAt,
    updatedAt,
  } = body as Record<string, unknown>;

  if (typeof id !== "string" || id.trim().length === 0) {
    throw new McpRequestError("Missing server id");
  }
  if (typeof name !== "string" || name.trim().length === 0) {
    throw new McpRequestError("Missing server name");
  }

  const resolvedTransport = toTransport(transport);
  const now = new Date().toISOString();

  if (resolvedTransport === "streamable-http") {
    const httpConfig = toHttpConfig(http);
    if (!httpConfig.url) {
      throw new McpRequestError("Missing Streamable HTTP URL");
    }
    try {
      // URL 형식만 검증한다. 값은 응답/로그에 남기지 않는다.
      new URL(httpConfig.url);
    } catch {
      throw new McpRequestError("Invalid Streamable HTTP URL");
    }

    return {
      id: id.trim(),
      name: name.trim(),
      transport: resolvedTransport,
      enabled: enabled !== false,
      http: httpConfig,
      stdio: null,
      createdAt: typeof createdAt === "string" ? createdAt : now,
      updatedAt: typeof updatedAt === "string" ? updatedAt : now,
    };
  }

  const stdioConfig = toStdioConfig(stdio);
  if (!stdioConfig.command) {
    throw new McpRequestError("Missing stdio command");
  }

  return {
    id: id.trim(),
    name: name.trim(),
    transport: resolvedTransport,
    enabled: enabled !== false,
    http: null,
    stdio: stdioConfig,
    createdAt: typeof createdAt === "string" ? createdAt : now,
    updatedAt: typeof updatedAt === "string" ? updatedAt : now,
  };
}

function toTransport(value: unknown): McpTransport {
  if (value === "stdio" || value === "streamable-http") return value;
  throw new McpRequestError("Invalid transport");
}

function toHttpConfig(value: unknown): McpHttpConfig {
  if (typeof value !== "object" || value === null) {
    throw new McpRequestError("Missing HTTP config");
  }

  const { url, headers } = value as Record<string, unknown>;
  if (typeof url !== "string") {
    throw new McpRequestError("Missing Streamable HTTP URL");
  }

  return {
    url: url.trim(),
    headers: toKeyValues(headers),
  };
}

function toStdioConfig(value: unknown): McpStdioConfig {
  if (typeof value !== "object" || value === null) {
    throw new McpRequestError("Missing stdio config");
  }

  const { command, args, env, cwd } = value as Record<string, unknown>;
  if (typeof command !== "string") {
    throw new McpRequestError("Missing stdio command");
  }

  return {
    command: command.trim(),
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
    .map((entry) => {
      if (typeof entry !== "object" || entry === null) return null;
      const { key, value: entryValue } = entry as Record<string, unknown>;
      if (typeof key !== "string" || key.trim().length === 0) return null;
      return {
        key: key.trim(),
        value: typeof entryValue === "string" ? entryValue : "",
      };
    })
    .filter((entry): entry is McpKeyValue => entry !== null);
}
