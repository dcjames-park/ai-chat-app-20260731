"use client";

import { useCallback, useMemo, useState, useSyncExternalStore } from "react";
import type {
  McpConnectionStatus,
  McpPromptInfo,
  McpResourceInfo,
  McpServer,
  McpToolInfo,
  McpToolProperty,
} from "@/app/_lib/types";

export interface McpConnectionState {
  status: McpConnectionStatus;
  errorMessage?: string;
  tools: McpToolInfo[];
  prompts: McpPromptInfo[];
  resources: McpResourceInfo[];
  refreshing?: boolean;
}

interface RemoteConnection {
  id: string;
  name: string;
  status: McpConnectionStatus;
  errorMessage: string | null;
  tools: McpToolInfo[];
  prompts: McpPromptInfo[];
  resources: McpResourceInfo[];
}

export interface McpListedConnection {
  id: string;
  name: string;
  status: McpConnectionState["status"];
  errorMessage?: string;
  tools: McpToolInfo[];
  prompts: McpPromptInfo[];
  resources: McpResourceInfo[];
  /** 등록된 서버의 사용 여부. 없으면 연결 가능 여부를 알 수 없다. */
  enabled?: boolean;
}

export interface McpConnectionNotice {
  id: string;
  type: "success" | "error";
  message: string;
}

const NETWORK_ERROR_MESSAGE =
  "연결에 문제가 있어요. 잠시 후 다시 시도해 주세요.";
const DISCONNECTED_STATE: McpConnectionState = {
  status: "disconnected",
  tools: [],
  prompts: [],
  resources: [],
};
const NOTICE_TTL_MS = 5000;

type Listener = () => void;

let remoteSnapshot: Record<string, RemoteConnection> = {};
let remoteVersion = 0;
const remoteListeners = new Set<Listener>();
let eventSource: EventSource | null = null;
let subscriberCount = 0;

let connectionNotices: McpConnectionNotice[] = [];
let noticeVersion = 0;
const noticeListeners = new Set<Listener>();
let previousRemoteStatuses: Record<
  string,
  { status: McpConnectionStatus; name: string }
> = {};

function subscribeRemote(listener: Listener): () => void {
  remoteListeners.add(listener);
  subscriberCount += 1;
  ensureEventSource();
  return () => {
    remoteListeners.delete(listener);
    subscriberCount -= 1;
    if (subscriberCount <= 0) {
      eventSource?.close();
      eventSource = null;
    }
  };
}

function ensureEventSource(): void {
  if (eventSource || typeof window === "undefined") return;

  const source = new EventSource("/api/mcp/events");
  source.onmessage = (event) => {
    try {
      const body: unknown = JSON.parse(event.data);
      const next = toRemoteMap(body);
      updateNoticesFromRemote(next);
      remoteSnapshot = next;
      emitRemote();
    } catch {
      // 파싱 실패한 이벤트는 무시한다.
    }
  };
  source.onerror = () => {
    // EventSource가 자동으로 재연결을 시도한다.
  };
  eventSource = source;
}

function subscribeNotices(listener: Listener): () => void {
  noticeListeners.add(listener);
  return () => {
    noticeListeners.delete(listener);
  };
}

function getNoticeSnapshot(): number {
  return noticeVersion;
}

function getNoticeServerSnapshot(): number {
  return 0;
}

function emitNotices(): void {
  noticeVersion += 1;
  for (const listener of noticeListeners) {
    listener();
  }
}

function pushNotice(notice: Omit<McpConnectionNotice, "id">): void {
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  connectionNotices = [...connectionNotices, { ...notice, id }];
  emitNotices();

  window.setTimeout(() => {
    dismissNotice(id);
  }, NOTICE_TTL_MS);
}

function dismissNotice(id: string): void {
  const next = connectionNotices.filter((item) => item.id !== id);
  if (next.length === connectionNotices.length) return;
  connectionNotices = next;
  emitNotices();
}

function updateNoticesFromRemote(
  next: Record<string, RemoteConnection>
): void {
  for (const connection of Object.values(next)) {
    const previous = previousRemoteStatuses[connection.id];
    if (!previous || previous.status !== "connecting") continue;

    if (connection.status === "connected") {
      pushNotice({
        type: "success",
        message:
          connection.errorMessage?.trim() ||
          `${connection.name} 서버에 연결됐습니다.`,
      });
    } else if (connection.status === "error") {
      pushNotice({
        type: "error",
        message:
          connection.errorMessage?.trim() ||
          `${connection.name} 서버에 연결되지 않았습니다.`,
      });
    }
  }

  previousRemoteStatuses = Object.fromEntries(
    Object.values(next).map((connection) => [
      connection.id,
      { status: connection.status, name: connection.name },
    ])
  );
}

function getRemoteSnapshot(): number {
  return remoteVersion;
}

function getRemoteServerSnapshot(): number {
  return 0;
}

function emitRemote(): void {
  remoteVersion += 1;
  for (const listener of remoteListeners) {
    listener();
  }
}

export function useMcpConnections() {
  const remoteTick = useSyncExternalStore(
    subscribeRemote,
    getRemoteSnapshot,
    getRemoteServerSnapshot
  );
  const noticeTick = useSyncExternalStore(
    subscribeNotices,
    getNoticeSnapshot,
    getNoticeServerSnapshot
  );
  const remoteStates = useMemo(
    () => (remoteTick === 0 ? {} : remoteSnapshot),
    [remoteTick]
  );
  const notices = useMemo(
    () => (noticeTick === 0 ? [] : connectionNotices),
    [noticeTick]
  );

  const [localStates, setLocalStates] = useState<
    Record<string, { status: "connecting" | "error"; errorMessage?: string }>
  >({});

  const setLocalState = useCallback(
    (id: string, next: { status: "connecting" | "error"; errorMessage?: string } | null) => {
      setLocalStates((prev) => {
        if (next === null) {
          if (!(id in prev)) return prev;
          const rest = { ...prev };
          delete rest[id];
          return rest;
        }
        return { ...prev, [id]: next };
      });
    },
    []
  );

  const [refreshingIds, setRefreshingIds] = useState<Set<string>>(new Set());

  const setRefreshing = useCallback((id: string, value: boolean) => {
    setRefreshingIds((prev) => {
      const next = new Set(prev);
      if (value) next.add(id);
      else next.delete(id);
      return next;
    });
  }, []);

  const connect = useCallback(
    async (server: McpServer) => {
      setLocalState(server.id, { status: "connecting" });

      try {
        const response = await fetch("/api/mcp/connect", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(server),
        });

        if (!response.ok) {
          setLocalState(server.id, {
            status: "error",
            errorMessage: await readErrorMessage(response),
          });
          return false;
        }

        setLocalState(server.id, null);
        return true;
      } catch {
        setLocalState(server.id, {
          status: "error",
          errorMessage: NETWORK_ERROR_MESSAGE,
        });
        return false;
      }
    },
    [setLocalState]
  );

  const disconnect = useCallback(
    async (id: string) => {
      setLocalState(id, { status: "connecting" });

      try {
        const response = await fetch("/api/mcp/disconnect", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id }),
        });

        if (!response.ok) {
          setLocalState(id, {
            status: "error",
            errorMessage: await readErrorMessage(response),
          });
          return false;
        }

        setLocalState(id, null);
        return true;
      } catch {
        setLocalState(id, {
          status: "error",
          errorMessage: NETWORK_ERROR_MESSAGE,
        });
        return false;
      }
    },
    [setLocalState]
  );

  const refreshCapabilities = useCallback(
    async (id: string) => {
      setRefreshing(id, true);

      try {
        const response = await fetch("/api/mcp/refresh", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id }),
        });

        if (!response.ok) {
          setLocalState(id, {
            status: "error",
            errorMessage: await readErrorMessage(response),
          });
          return false;
        }

        return true;
      } catch {
        setLocalState(id, {
          status: "error",
          errorMessage: NETWORK_ERROR_MESSAGE,
        });
        return false;
      } finally {
        setRefreshing(id, false);
      }
    },
    [setLocalState, setRefreshing]
  );

  const getState = useCallback(
    (id: string): McpConnectionState => {
      const local = localStates[id];
      const remote = remoteStates[id];
      const refreshing = refreshingIds.has(id);

      if (local?.status === "connecting") {
        return { ...DISCONNECTED_STATE, status: "connecting" };
      }

      if (local?.status === "error" && !remote) {
        return {
          ...DISCONNECTED_STATE,
          status: "error",
          errorMessage: local.errorMessage,
        };
      }

      if (!remote) {
        return DISCONNECTED_STATE;
      }

      return {
        status: remote.status,
        errorMessage: remote.errorMessage ?? undefined,
        tools: remote.tools,
        prompts: remote.prompts,
        resources: remote.resources,
        refreshing,
      };
    },
    [localStates, remoteStates, refreshingIds]
  );

  const connections = useMemo((): McpListedConnection[] => {
    const ids = new Set([
      ...Object.keys(remoteStates),
      ...Object.keys(localStates),
    ]);

    return Array.from(ids)
      .map((id) => {
        const remote = remoteStates[id];
        const state = getState(id);
        return {
          id,
          name: remote?.name ?? id,
          status: state.status,
          errorMessage: state.errorMessage,
          tools: state.tools,
          prompts: state.prompts,
          resources: state.resources,
        };
      })
      .sort((a, b) => {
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
  }, [getState, localStates, remoteStates]);

  const dismissConnectionNotice = useCallback((id: string) => {
    dismissNotice(id);
  }, []);

  return {
    connect,
    disconnect,
    refreshCapabilities,
    getState,
    connections,
    notices,
    dismissNotice: dismissConnectionNotice,
  };
}

function toRemoteMap(body: unknown): Record<string, RemoteConnection> {
  if (typeof body !== "object" || body === null) return {};
  const raw = (body as { connections?: unknown }).connections;
  if (!Array.isArray(raw)) return {};

  const map: Record<string, RemoteConnection> = {};
  for (const item of raw) {
    const connection = toRemoteConnection(item);
    if (connection) map[connection.id] = connection;
  }
  return map;
}

function toRemoteConnection(value: unknown): RemoteConnection | null {
  if (typeof value !== "object" || value === null) return null;

  const { id, name, status, errorMessage, tools, prompts, resources } =
    value as Record<string, unknown>;
  if (typeof id !== "string") return null;
  if (
    status !== "connected" &&
    status !== "connecting" &&
    status !== "disconnected" &&
    status !== "error"
  ) {
    return null;
  }

  return {
    id,
    name: typeof name === "string" && name.length > 0 ? name : id,
    status,
    errorMessage: typeof errorMessage === "string" ? errorMessage : null,
    tools: toTools(tools),
    prompts: toPrompts(prompts),
    resources: toResources(resources),
  };
}

function toTools(value: unknown): McpToolInfo[] {
  if (!Array.isArray(value)) return [];

  return value
    .map((item) => {
      if (typeof item !== "object" || item === null) return null;
      const { name, description, properties } = item as Record<string, unknown>;
      if (typeof name !== "string" || name.length === 0) return null;
      return {
        name,
        description: typeof description === "string" ? description : "",
        properties: toProperties(properties),
      };
    })
    .filter((item): item is McpToolInfo => item !== null);
}

function toProperties(value: unknown): McpToolProperty[] {
  if (!Array.isArray(value)) return [];

  return value
    .map((item) => {
      if (typeof item !== "object" || item === null) return null;
      const { name, type, description, required } = item as Record<
        string,
        unknown
      >;
      if (typeof name !== "string" || name.length === 0) return null;
      return {
        name,
        type: typeof type === "string" ? type : "string",
        description: typeof description === "string" ? description : "",
        required: required === true,
      };
    })
    .filter((item): item is McpToolProperty => item !== null);
}

function toPrompts(value: unknown): McpPromptInfo[] {
  if (!Array.isArray(value)) return [];

  return value
    .map((item) => {
      if (typeof item !== "object" || item === null) return null;
      const { name, description, arguments: args } = item as Record<
        string,
        unknown
      >;
      if (typeof name !== "string" || name.length === 0) return null;
      return {
        name,
        description: typeof description === "string" ? description : "",
        arguments: toPromptArguments(args),
      };
    })
    .filter((item): item is McpPromptInfo => item !== null);
}

function toPromptArguments(
  value: unknown
): McpPromptInfo["arguments"] {
  if (!Array.isArray(value)) return [];

  return value
    .map((item) => {
      if (typeof item !== "object" || item === null) return null;
      const { name, description, required } = item as Record<string, unknown>;
      if (typeof name !== "string" || name.length === 0) return null;
      return {
        name,
        description: typeof description === "string" ? description : "",
        required: required === true,
      };
    })
    .filter((item): item is McpPromptInfo["arguments"][number] => item !== null);
}

function toResources(value: unknown): McpResourceInfo[] {
  if (!Array.isArray(value)) return [];

  return value
    .map((item) => {
      if (typeof item !== "object" || item === null) return null;
      const { uri, name, description, mimeType } = item as Record<
        string,
        unknown
      >;
      if (typeof uri !== "string" || uri.length === 0) return null;
      return {
        uri,
        name: typeof name === "string" ? name : uri,
        description: typeof description === "string" ? description : "",
        mimeType: typeof mimeType === "string" ? mimeType : "",
      };
    })
    .filter((item): item is McpResourceInfo => item !== null);
}

async function readErrorMessage(response: Response): Promise<string> {
  try {
    const body: unknown = await response.json();
    if (
      typeof body === "object" &&
      body !== null &&
      typeof (body as { message?: unknown }).message === "string"
    ) {
      return (body as { message: string }).message;
    }
  } catch {
    // 아래 기본 문구로 대체
  }
  return NETWORK_ERROR_MESSAGE;
}
