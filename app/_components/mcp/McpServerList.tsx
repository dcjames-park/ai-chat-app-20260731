"use client";

import {
  LoaderCircle,
  Pencil,
  Plug,
  RefreshCw,
  Trash2,
  Unplug,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { McpPromptList } from "@/app/_components/mcp/McpPromptList";
import { McpResourceList } from "@/app/_components/mcp/McpResourceList";
import { McpToolList } from "@/app/_components/mcp/McpToolList";
import type { McpConnectionState } from "@/app/_hooks/useMcpConnections";
import type { McpServer, McpTransport } from "@/app/_lib/types";
import { cn } from "@/lib/utils";

const TRANSPORT_LABELS: Record<McpTransport, string> = {
  "streamable-http": "Streamable HTTP",
  stdio: "stdio",
};

interface McpServerListProps {
  servers: McpServer[];
  getConnectionState: (id: string) => McpConnectionState;
  onEdit: (server: McpServer) => void;
  onDelete: (server: McpServer) => void;
  onToggleEnabled: (id: string, enabled: boolean) => void;
  onConnect: (server: McpServer) => void;
  onDisconnect: (id: string) => void;
  onRefresh: (id: string) => void;
}

export function McpServerList({
  servers,
  getConnectionState,
  onEdit,
  onDelete,
  onToggleEnabled,
  onConnect,
  onDisconnect,
  onRefresh,
}: McpServerListProps) {
  return (
    <ul className="flex flex-col gap-3">
      {servers.map((server) => {
        const connection = getConnectionState(server.id);
        const busy = connection.status === "connecting";
        const connected = connection.status === "connected";
        const refreshing = Boolean(connection.refreshing);

        return (
          <li key={server.id}>
            <Card
              size="sm"
              className="mcp-card border-0 ring-1 ring-[var(--mcp-line)]"
            >
              <CardHeader>
                <CardTitle className="flex flex-wrap items-center gap-2 text-[var(--mcp-ink)]">
                  <span className="truncate">{server.name}</span>
                  <Badge className="mcp-badge-transport">
                    {TRANSPORT_LABELS[server.transport]}
                  </Badge>
                  <ConnectionBadge state={connection} />
                  {server.enabled ? null : (
                    <Badge className="mcp-badge-idle">사용 안 함</Badge>
                  )}
                </CardTitle>
                <CardDescription className="mcp-meta truncate font-mono text-xs">
                  {describeTarget(server)}
                </CardDescription>
                <CardAction>
                  <div className="flex items-center gap-1">
                    <Switch
                      checked={server.enabled}
                      onCheckedChange={(checked) =>
                        onToggleEnabled(server.id, checked)
                      }
                      disabled={busy || connected}
                      aria-label={`${server.name} 사용`}
                      className="data-checked:bg-[var(--mcp-accent)]"
                    />
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => onEdit(server)}
                      disabled={busy || connected}
                      aria-label={`${server.name} 수정`}
                      className="text-[var(--mcp-muted)] hover:bg-[var(--mcp-soft)] hover:text-[var(--mcp-ink)]"
                    >
                      <Pencil />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => onDelete(server)}
                      disabled={busy}
                      aria-label={`${server.name} 삭제`}
                      className="text-[var(--mcp-muted)] hover:bg-[var(--mcp-danger-soft)] hover:text-[var(--mcp-danger)]"
                    >
                      <Trash2 />
                    </Button>
                  </div>
                </CardAction>
              </CardHeader>

              <CardContent className="flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="mcp-meta flex flex-wrap gap-x-4 gap-y-1 text-xs">
                    {describeMeta(server).map((option) => (
                      <span key={option}>{option}</span>
                    ))}
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {connected ? (
                      <>
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={busy || refreshing}
                          onClick={() => onRefresh(server.id)}
                          className="mcp-btn-secondary"
                        >
                          <RefreshCw
                            className={cn(
                              refreshing ? "animate-spin" : undefined
                            )}
                          />
                          새로고침
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={busy || refreshing}
                          onClick={() => onDisconnect(server.id)}
                          className="mcp-btn-danger-soft"
                        >
                          {busy ? (
                            <LoaderCircle className="animate-spin" />
                          ) : (
                            <Unplug />
                          )}
                          연결 끊기
                        </Button>
                      </>
                    ) : (
                      <Button
                        size="sm"
                        disabled={busy || !server.enabled}
                        onClick={() => onConnect(server)}
                        className="mcp-btn-primary shadow-none"
                      >
                        {busy ? (
                          <LoaderCircle className="animate-spin" />
                        ) : (
                          <Plug />
                        )}
                        연결
                      </Button>
                    )}
                  </div>
                </div>

                {connection.errorMessage ? (
                  <p
                    className={cn(
                      "rounded-lg px-3 py-2 text-xs",
                      connection.status === "error"
                        ? "bg-[var(--mcp-danger-soft)] text-[var(--mcp-danger)]"
                        : connection.status === "connected"
                          ? "bg-emerald-50 text-emerald-800"
                          : "bg-[var(--mcp-soft)] text-[var(--mcp-ink)]"
                    )}
                  >
                    {connection.errorMessage}
                  </p>
                ) : null}

                {connected ? (
                  <>
                    <Separator className="bg-[var(--mcp-line)]" />
                    {refreshing ? (
                      <div
                        className="flex items-center gap-2 rounded-xl border border-[var(--mcp-line)] bg-[var(--mcp-tool)] px-3 py-4 text-xs text-[var(--mcp-muted)]"
                        role="status"
                      >
                        <LoaderCircle className="size-3.5 animate-spin text-[var(--mcp-accent)]" />
                        서버 정보를 불러오는 중이에요.
                      </div>
                    ) : (
                      <Tabs defaultValue="tools">
                        <TabsList className="mcp-tabs-list">
                          <TabsTrigger value="tools">
                            도구 {connection.tools.length}
                          </TabsTrigger>
                          <TabsTrigger value="prompts">
                            프롬프트 {connection.prompts.length}
                          </TabsTrigger>
                          <TabsTrigger value="resources">
                            리소스 {connection.resources.length}
                          </TabsTrigger>
                        </TabsList>
                        <TabsContent value="tools" className="mt-2.5">
                          <McpToolList
                            serverId={server.id}
                            tools={connection.tools}
                          />
                        </TabsContent>
                        <TabsContent value="prompts" className="mt-2.5">
                          <McpPromptList
                            serverId={server.id}
                            prompts={connection.prompts}
                          />
                        </TabsContent>
                        <TabsContent value="resources" className="mt-2.5">
                          <McpResourceList
                            serverId={server.id}
                            resources={connection.resources}
                          />
                        </TabsContent>
                      </Tabs>
                    )}
                  </>
                ) : null}
              </CardContent>
            </Card>
          </li>
        );
      })}
    </ul>
  );
}

function ConnectionBadge({ state }: { state: McpConnectionState }) {
  if (state.status === "connected") {
    return <Badge className="mcp-badge-connected">연결됨</Badge>;
  }
  if (state.status === "connecting") {
    const reconnecting = state.errorMessage?.includes("재연결") ?? false;
    return (
      <Badge className="mcp-badge-busy">
        {reconnecting ? "재연결 중" : "처리 중"}
      </Badge>
    );
  }
  if (state.status === "error") {
    return <Badge className="mcp-badge-error">연결 안 됨</Badge>;
  }
  return <Badge className="mcp-badge-idle">미연결</Badge>;
}

function describeTarget(server: McpServer): string {
  if (server.transport === "streamable-http") {
    return server.http?.url ?? "";
  }

  const stdio = server.stdio;
  if (!stdio) return "";
  return [stdio.command, ...stdio.args].join(" ");
}

function describeMeta(server: McpServer): string[] {
  const options: string[] = [];

  if (server.transport === "streamable-http") {
    const count = server.http?.headers.length ?? 0;
    if (count > 0) options.push(`헤더 ${count}개`);
    return options;
  }

  const count = server.stdio?.env.length ?? 0;
  if (count > 0) options.push(`환경 변수 ${count}개`);
  if (server.stdio?.cwd) options.push(`cwd ${server.stdio.cwd}`);
  return options;
}
