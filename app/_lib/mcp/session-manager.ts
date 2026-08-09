import "server-only";

import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import type { Transport } from "@modelcontextprotocol/sdk/shared/transport.js";
import {
  extractAndResolveToolImages,
  summarizeToolContentTypes,
} from "@/app/_lib/mcp/tool-images";
import type {
  McpConnectionSnapshot,
  McpKeyValue,
  McpPromptArgument,
  McpPromptInfo,
  McpPromptResult,
  McpResourceContent,
  McpResourceInfo,
  McpServer,
  McpToolCallResult,
  McpToolInfo,
  McpToolProperty,
} from "@/app/_lib/types";

const IMAGE_MIME_PREFIX = "image/";
const MAX_RECONNECT_ATTEMPTS = 8;
const RECONNECT_DELAY_MS = 1000;
const RECONNECT_DELAY_MAX_MS = 30_000;
const RECONNECT_SUCCESS_MESSAGE = "연결됐습니다.";
const RECONNECT_FAILURE_MESSAGE =
  "최대 재연결 횟수를 초과했습니다. 다시 연결해 주세요.";
const STREAMABLE_HTTP_RECONNECTION = {
  initialReconnectionDelay: 1000,
  maxReconnectionDelay: 30_000,
  reconnectionDelayGrowFactor: 1.5,
  maxRetries: 10,
} as const;

interface McpSession {
  client: Client | null;
  snapshot: McpConnectionSnapshot;
  server: McpServer | null;
}

type Listener = (snapshots: McpConnectionSnapshot[]) => void;

type GlobalWithMcp = typeof globalThis & {
  __aiMemoMcpSessions?: Map<string, McpSession>;
  __aiMemoMcpListeners?: Set<Listener>;
  __aiMemoMcpReconnectGeneration?: Map<string, number>;
  __aiMemoMcpReconnectInFlight?: Set<string>;
};

function getSessions(): Map<string, McpSession> {
  const globalStore = globalThis as GlobalWithMcp;
  globalStore.__aiMemoMcpSessions ??= new Map();
  return globalStore.__aiMemoMcpSessions;
}

function getListeners(): Set<Listener> {
  const globalStore = globalThis as GlobalWithMcp;
  globalStore.__aiMemoMcpListeners ??= new Set();
  return globalStore.__aiMemoMcpListeners;
}

function getReconnectGeneration(): Map<string, number> {
  const globalStore = globalThis as GlobalWithMcp;
  globalStore.__aiMemoMcpReconnectGeneration ??= new Map();
  return globalStore.__aiMemoMcpReconnectGeneration;
}

function getReconnectInFlight(): Set<string> {
  const globalStore = globalThis as GlobalWithMcp;
  globalStore.__aiMemoMcpReconnectInFlight ??= new Set();
  return globalStore.__aiMemoMcpReconnectInFlight;
}

export function subscribeMcpConnections(listener: Listener): () => void {
  const listeners = getListeners();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function emit(): void {
  const snapshots = listMcpConnections();
  for (const listener of getListeners()) {
    listener(snapshots);
  }
}

function setSnapshot(
  id: string,
  patch: Partial<McpConnectionSnapshot> & Pick<McpConnectionSnapshot, "name">,
  server?: McpServer | null
): McpConnectionSnapshot {
  const sessions = getSessions();
  const existing = sessions.get(id);
  const base: McpConnectionSnapshot = existing?.snapshot ?? {
    id,
    name: patch.name,
    status: "disconnected",
    errorMessage: null,
    tools: [],
    prompts: [],
    resources: [],
    connectedAt: null,
    updatedAt: new Date().toISOString(),
  };

  const snapshot: McpConnectionSnapshot = {
    ...base,
    ...patch,
    updatedAt: new Date().toISOString(),
  };

  const nextServer =
    server !== undefined ? server : (existing?.server ?? null);

  sessions.set(id, {
    client: existing?.client ?? null,
    snapshot,
    server: nextServer,
  });
  return snapshot;
}

export function listMcpConnections(): McpConnectionSnapshot[] {
  return Array.from(getSessions().values()).map((session) => session.snapshot);
}

export function getMcpConnection(id: string): McpConnectionSnapshot | null {
  return getSessions().get(id)?.snapshot ?? null;
}

/** 사용자가 명시적으로 끄거나 삭제한 연결은 흔적을 남기지 않는다. */
export function forgetMcpConnection(id: string): void {
  cancelAutoReconnect(id);
  getSessions().delete(id);
  emit();
}

export async function connectMcpServer(
  server: McpServer
): Promise<McpConnectionSnapshot> {
  cancelAutoReconnect(server.id);

  try {
    const { client, capabilities } = await establishConnection(server);
    return finalizeConnectedSession(server, client, capabilities);
  } catch (error) {
    setSnapshot(
      server.id,
      {
        name: server.name,
        status: "error",
        errorMessage: toErrorMessage(error),
        tools: [],
        prompts: [],
        resources: [],
        connectedAt: null,
      },
      cloneServer(server)
    );
    emit();
    throw error;
  }
}

export async function refreshMcpCapabilities(
  id: string
): Promise<McpConnectionSnapshot | null> {
  const session = getSessions().get(id);
  if (!session?.client || session.snapshot.status !== "connected") {
    return session?.snapshot ?? null;
  }

  const capabilities = await fetchCapabilities(session.client);
  const snapshot = setSnapshot(id, {
    name: session.snapshot.name,
    status: "connected",
    ...capabilities,
  });
  session.snapshot = snapshot;
  emit();
  return snapshot;
}

export async function disconnectMcpServer(id: string): Promise<boolean> {
  cancelAutoReconnect(id);

  const sessions = getSessions();
  const session = sessions.get(id);
  if (!session) return false;

  sessions.delete(id);

  if (session.client) {
    detachClientHandlers(session.client);
    try {
      await session.client.close();
    } catch {
      // 이미 끊긴 연결일 수 있다.
    }
  }

  emit();
  return true;
}

async function closeExistingClient(id: string): Promise<void> {
  const sessions = getSessions();
  const session = sessions.get(id);
  if (!session?.client) return;

  const client = session.client;
  detachClientHandlers(client);
  sessions.set(id, {
    client: null,
    snapshot: session.snapshot,
    server: session.server,
  });

  try {
    await client.close();
  } catch {
    // 재연결 전 정리이므로 실패해도 무시한다.
  }
}

function detachClientHandlers(client: Client): void {
  client.onclose = undefined;
  client.onerror = undefined;
}

function cancelAutoReconnect(id: string): void {
  const generations = getReconnectGeneration();
  generations.set(id, (generations.get(id) ?? 0) + 1);
  getReconnectInFlight().delete(id);
}

function markSessionClientNull(
  id: string,
  session: McpSession,
  patch: Partial<McpConnectionSnapshot> & Pick<McpConnectionSnapshot, "name">
): void {
  const snapshot = setSnapshot(id, patch, session.server);
  getSessions().set(id, {
    client: null,
    snapshot,
    server: session.server,
  });
}

function handleUnexpectedClose(id: string): void {
  const session = getSessions().get(id);
  if (!session || session.snapshot.status !== "connected") return;

  if (session.client) {
    detachClientHandlers(session.client);
  }

  markSessionClientNull(id, session, {
    name: session.snapshot.name,
    status: "disconnected",
    errorMessage: null,
  });
  emit();

  if (session.server) {
    void startAutoReconnect(id, session.server, session.snapshot.name);
  }
}

/**
 * SDK onerror는 알림용이다. Streamable HTTP는 SSE 일시 끊김에도 onerror를 쏘며
 * 내부에서 재연결한다. 이를 fatal로 취급하면 세션이 주기적으로 파괴된다.
 * SSE 재시도 소진·인증 실패만 앱 레벨 재연결로 승격한다.
 */
function handleUnexpectedError(id: string, error: Error): void {
  const session = getSessions().get(id);
  if (!session || session.snapshot.status !== "connected") return;

  if (!isFatalTransportError(error)) {
    return;
  }

  markSessionClientNull(id, session, {
    name: session.snapshot.name,
    status: "error",
    errorMessage: toErrorMessage(error),
  });
  emit();

  if (session.client) {
    detachClientHandlers(session.client);
    void session.client.close().catch(() => {
      // 이미 죽은 연결일 수 있다.
    });
  }

  if (session.server) {
    void startAutoReconnect(id, session.server, session.snapshot.name);
  }
}

function isFatalTransportError(error: Error): boolean {
  const message = error.message.toLowerCase();
  return (
    message.includes("maximum reconnection attempts") ||
    message.includes("unauthorized") ||
    message.includes("forbidden") ||
    message.includes("401") ||
    message.includes("403")
  );
}

async function startAutoReconnect(
  id: string,
  server: McpServer,
  name: string
): Promise<void> {
  const inFlight = getReconnectInFlight();
  if (inFlight.has(id)) return;

  const generations = getReconnectGeneration();
  const generation = generations.get(id) ?? 0;
  inFlight.add(id);

  const isCancelled = () => (generations.get(id) ?? 0) !== generation;

  try {
    for (let attempt = 1; attempt <= MAX_RECONNECT_ATTEMPTS; attempt += 1) {
      if (isCancelled()) return;

      setSnapshot(
        id,
        {
          name,
          status: "connecting",
          errorMessage: `연결이 끊어져 재연결을 시도합니다 (${attempt}/${MAX_RECONNECT_ATTEMPTS})`,
          tools: [],
          prompts: [],
          resources: [],
          connectedAt: null,
        },
        cloneServer(server)
      );
      const session = getSessions().get(id);
      if (session) {
        session.client = null;
      }
      emit();

      await delay(reconnectDelayMs(attempt));
      if (isCancelled()) return;

      try {
        const { client, capabilities } = await establishConnection(server);
        if (isCancelled()) {
          detachClientHandlers(client);
          try {
            await client.close();
          } catch {
            // 취소 후 정리 실패는 무시한다.
          }
          return;
        }

        finalizeConnectedSession(server, client, capabilities, {
          successMessage: RECONNECT_SUCCESS_MESSAGE,
        });
        return;
      } catch {
        if (isCancelled()) return;
      }
    }

    if (isCancelled()) return;

    setSnapshot(
      id,
      {
        name,
        status: "error",
        errorMessage: RECONNECT_FAILURE_MESSAGE,
        tools: [],
        prompts: [],
        resources: [],
        connectedAt: null,
      },
      cloneServer(server)
    );
    const failed = getSessions().get(id);
    if (failed) {
      failed.client = null;
    }
    emit();
  } finally {
    if ((generations.get(id) ?? 0) === generation) {
      inFlight.delete(id);
    }
  }
}

async function establishConnection(server: McpServer): Promise<{
  client: Client;
  capabilities: {
    tools: McpToolInfo[];
    prompts: McpPromptInfo[];
    resources: McpResourceInfo[];
  };
}> {
  await closeExistingClient(server.id);

  const client = new Client({ name: "ai-memo-app", version: "0.1.0" });
  const transport = createTransport(server);

  try {
    await client.connect(transport);
  } catch (error) {
    detachClientHandlers(client);
    try {
      await client.close();
    } catch {
      // 연결 실패 후 정리 중 발생한 오류는 무시한다.
    }
    throw error;
  }

  const capabilities = await fetchCapabilities(client);
  return { client, capabilities };
}

function finalizeConnectedSession(
  server: McpServer,
  client: Client,
  capabilities: {
    tools: McpToolInfo[];
    prompts: McpPromptInfo[];
    resources: McpResourceInfo[];
  },
  options?: { successMessage?: string | null }
): McpConnectionSnapshot {
  client.onclose = () => handleUnexpectedClose(server.id);
  client.onerror = (error) => handleUnexpectedError(server.id, error);

  const snapshot = setSnapshot(
    server.id,
    {
      name: server.name,
      status: "connected",
      errorMessage: options?.successMessage ?? null,
      connectedAt: new Date().toISOString(),
      ...capabilities,
    },
    cloneServer(server)
  );
  const sessions = getSessions();
  sessions.set(server.id, {
    client,
    snapshot,
    server: cloneServer(server),
  });
  emit();
  return snapshot;
}

export async function callMcpTool(params: {
  serverId: string;
  toolName: string;
  arguments: Record<string, unknown>;
}): Promise<McpToolCallResult> {
  const result = await callToolWithTransientRetry(
    params.serverId,
    params.toolName,
    params.arguments
  );

  const images = await extractAndResolveToolImages(result, {
    toolName: params.toolName,
  });
  if (images.length === 0) {
    const types = summarizeToolContentTypes(result);
    if (types.includes("image")) {
      console.info("[mcp] tool returned no extractable images", {
        toolName: params.toolName,
        contentTypes: types,
        isError: Boolean(result.isError),
      });
    }
  }

  return {
    isError: Boolean(result.isError),
    text: formatToolResult(result),
    images,
  };
}

async function callToolWithTransientRetry(
  serverId: string,
  toolName: string,
  args: Record<string, unknown>
): Promise<{
  content?: unknown;
  structuredContent?: unknown;
  toolResult?: unknown;
  isError?: boolean;
}> {
  try {
    const client = requireClient(serverId);
    return await client.callTool({
      name: toolName,
      arguments: args,
    });
  } catch (error) {
    if (!isTransientMcpCallError(error)) throw error;

    // Streamable HTTP 일시 끊김 직후 첫 callTool이 실패하는 경우가 있어 한 번 재시도한다.
    await delay(400);
    const client = requireClient(serverId);
    return await client.callTool({
      name: toolName,
      arguments: args,
    });
  }
}

function isTransientMcpCallError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  const message = error.message.toLowerCase();
  return (
    message.includes("mcp connection not found") ||
    message.includes("not connected") ||
    message.includes("connection closed") ||
    message.includes("econnreset") ||
    message.includes("socket") ||
    message.includes("fetch failed") ||
    message.includes("network") ||
    message.includes("timeout") ||
    message.includes("503") ||
    message.includes("502")
  );
}

export async function getMcpPrompt(params: {
  serverId: string;
  promptName: string;
  arguments: Record<string, string>;
}): Promise<McpPromptResult> {
  const client = requireClient(params.serverId);

  const result = await client.getPrompt({
    name: params.promptName,
    arguments: params.arguments,
  });

  const text = result.messages
    .map((message) => {
      if (message.content.type === "text") {
        return `[${message.role}] ${message.content.text}`;
      }
      return `[${message.role}] (${message.content.type})`;
    })
    .join("\n\n");

  return { text };
}

export async function readMcpResource(params: {
  serverId: string;
  uri: string;
}): Promise<McpResourceContent> {
  const client = requireClient(params.serverId);

  const result = await client.readResource({ uri: params.uri });
  const first = result.contents[0];

  if (!first) {
    return {
      uri: params.uri,
      mimeType: "",
      text: "(내용 없음)",
      isBinary: false,
      image: null,
    };
  }

  if ("text" in first) {
    return {
      uri: first.uri,
      mimeType: first.mimeType ?? "",
      text: first.text,
      isBinary: false,
      image: null,
    };
  }

  const mimeType = first.mimeType ?? "";
  const isImage = mimeType.startsWith(IMAGE_MIME_PREFIX);

  return {
    uri: first.uri,
    mimeType,
    text: isImage
      ? ""
      : `(바이너리 데이터, base64 ${first.blob.length}자)`,
    isBinary: true,
    image: isImage ? { mimeType, data: first.blob } : null,
  };
}

function requireClient(id: string): Client {
  const session = getSessions().get(id);
  if (!session?.client || session.snapshot.status !== "connected") {
    throw new Error("MCP connection not found");
  }
  return session.client;
}

async function fetchCapabilities(client: Client): Promise<{
  tools: McpToolInfo[];
  prompts: McpPromptInfo[];
  resources: McpResourceInfo[];
}> {
  const [tools, prompts, resources] = await Promise.all([
    fetchTools(client),
    fetchPrompts(client),
    fetchResources(client),
  ]);
  return { tools, prompts, resources };
}

async function fetchTools(client: Client): Promise<McpToolInfo[]> {
  try {
    const listed = await client.listTools();
    return listed.tools.map((tool) => ({
      name: tool.name,
      description: tool.description?.trim() || tool.title?.trim() || "",
      properties: toToolProperties(tool.inputSchema),
    }));
  } catch {
    return [];
  }
}

async function fetchPrompts(client: Client): Promise<McpPromptInfo[]> {
  try {
    const listed = await client.listPrompts();
    return listed.prompts.map((prompt) => ({
      name: prompt.name,
      description: prompt.description?.trim() ?? "",
      arguments: toPromptArguments(prompt.arguments),
    }));
  } catch {
    return [];
  }
}

async function fetchResources(client: Client): Promise<McpResourceInfo[]> {
  try {
    const listed = await client.listResources();
    return listed.resources.map((resource) => ({
      uri: resource.uri,
      name: resource.name,
      description: resource.description?.trim() ?? "",
      mimeType: resource.mimeType ?? "",
    }));
  } catch {
    return [];
  }
}

function toPromptArguments(
  args:
    | { name: string; description?: string; required?: boolean }[]
    | undefined
): McpPromptArgument[] {
  if (!args) return [];
  return args.map((arg) => ({
    name: arg.name,
    description: arg.description?.trim() ?? "",
    required: arg.required === true,
  }));
}

function toToolProperties(inputSchema: {
  properties?: Record<string, object> | undefined;
  required?: string[] | undefined;
}): McpToolProperty[] {
  const properties = inputSchema.properties ?? {};
  const required = new Set(inputSchema.required ?? []);

  return Object.entries(properties).map(([name, schema]) => {
    const property = schema as Record<string, unknown>;
    const typeValue = property.type;
    return {
      name,
      type: typeof typeValue === "string" ? typeValue : "string",
      description:
        typeof property.description === "string" ? property.description : "",
      required: required.has(name),
    };
  });
}

function formatToolResult(result: {
  content?: unknown;
  structuredContent?: unknown;
  toolResult?: unknown;
  isError?: boolean;
}): string {
  if (Array.isArray(result.content)) {
    const texts = result.content
      .map((part) => {
        if (typeof part !== "object" || part === null) return null;
        const item = part as Record<string, unknown>;
        if (item.type === "text" && typeof item.text === "string") {
          return item.text;
        }
        if (item.type === "image") {
          return null;
        }
        if (
          (item.type === "resource" || item.type === "resource_link") &&
          typeof item.resource === "object" &&
          item.resource !== null
        ) {
          const resource = item.resource as Record<string, unknown>;
          const mimeType =
            typeof resource.mimeType === "string" ? resource.mimeType : "";
          if (
            mimeType.startsWith(IMAGE_MIME_PREFIX) &&
            (typeof resource.blob === "string" || typeof resource.data === "string")
          ) {
            return null;
          }
          return JSON.stringify(item.resource, null, 2);
        }
        return JSON.stringify(item, null, 2);
      })
      .filter((text): text is string => Boolean(text));

    if (texts.length > 0) return texts.join("\n\n");

    const hasOnlyImages = result.content.every((part) => {
      if (typeof part !== "object" || part === null) return false;
      return (part as Record<string, unknown>).type === "image";
    });
    if (hasOnlyImages && result.content.length > 0) return "";
  }

  if (result.structuredContent !== undefined) {
    return JSON.stringify(result.structuredContent, null, 2);
  }

  if ("toolResult" in result) {
    return JSON.stringify(result.toolResult, null, 2);
  }

  return JSON.stringify(result, null, 2);
}

function createTransport(server: McpServer): Transport {
  if (server.transport === "streamable-http") {
    const url = server.http?.url?.trim();
    if (!url) {
      throw new Error("Missing Streamable HTTP URL");
    }

    return new StreamableHTTPClientTransport(new URL(url), {
      requestInit: {
        headers: toHeaderRecord(server.http?.headers ?? []),
      },
      reconnectionOptions: { ...STREAMABLE_HTTP_RECONNECTION },
    });
  }

  const command = server.stdio?.command?.trim();
  if (!command) {
    throw new Error("Missing stdio command");
  }

  return new StdioClientTransport({
    command,
    args: server.stdio?.args ?? [],
    cwd: server.stdio?.cwd?.trim() || undefined,
    env: toEnvRecord(server.stdio?.env ?? []),
    stderr: "pipe",
  });
}

function toHeaderRecord(entries: McpKeyValue[]): Record<string, string> {
  const headers: Record<string, string> = {};
  for (const entry of entries) {
    const key = entry.key.trim();
    if (!key) continue;
    headers[key] = entry.value;
  }
  return headers;
}

function toEnvRecord(entries: McpKeyValue[]): Record<string, string> {
  const env: Record<string, string> = {};
  for (const entry of entries) {
    const key = entry.key.trim();
    if (!key) continue;
    env[key] = entry.value;
  }
  return env;
}

function cloneServer(server: McpServer): McpServer {
  return structuredClone(server);
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function reconnectDelayMs(attempt: number): number {
  const exponential = RECONNECT_DELAY_MS * 2 ** (attempt - 1);
  return Math.min(exponential, RECONNECT_DELAY_MAX_MS);
}

function toErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Unknown MCP error";
}
