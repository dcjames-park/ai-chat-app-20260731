"use client";

import type { ReactNode } from "react";
import {
  FileText,
  LoaderCircle,
  MessageSquareText,
  Plug,
  Wrench,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { McpListedConnection } from "@/app/_hooks/useMcpConnections";
import { cn } from "@/lib/utils";

interface CapabilityItem {
  name: string;
  description?: string;
}

interface McpConnectionCardProps {
  connection: McpListedConnection;
  compact?: boolean;
  onConnect?: () => void;
}

const TOOL_NAME_TONES = [
  "border-sky-300 bg-sky-100 text-sky-950",
  "border-blue-300 bg-blue-100 text-blue-950",
  "border-cyan-300 bg-cyan-100 text-cyan-950",
  "border-indigo-300 bg-indigo-100 text-indigo-950",
] as const;

export function McpConnectionCard({
  connection,
  compact = false,
  onConnect,
}: McpConnectionCardProps) {
  const isConnected = connection.status === "connected";
  const isConnecting = connection.status === "connecting";
  const isBroken =
    connection.status === "disconnected" || connection.status === "error";
  const showConnect = Boolean(onConnect);
  const reason = oneLineReason(connection);

  return (
    <section
      className={cn(
        "rounded-xl border bg-white/95 shadow-sm dark:bg-card",
        isBroken
          ? "border-amber-300 ring-1 ring-amber-200/80 dark:border-amber-500/50 dark:ring-amber-500/20"
          : "border-sky-200/80 dark:border-border",
        compact ? "px-2.5 py-2.5" : "px-3 py-3"
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="truncate text-sm font-semibold text-sky-950 dark:text-foreground">
            {connection.name}
          </h3>
          <StatusLabel
            status={connection.status}
            errorMessage={connection.errorMessage}
          />
        </div>
        {showConnect ? (
          <Button
            type="button"
            size="sm"
            disabled={isConnecting}
            onClick={onConnect}
            className={cn(
              "h-8 shrink-0 rounded-lg px-3 text-xs font-semibold text-white",
              isBroken
                ? "bg-amber-600 hover:bg-amber-700"
                : "bg-sky-700 hover:bg-sky-800"
            )}
          >
            {isConnecting ? (
              <LoaderCircle className="size-3.5 animate-spin" />
            ) : (
              <Plug className="size-3.5" />
            )}
            {isConnecting ? "연결 중" : "다시 연결"}
          </Button>
        ) : null}
      </div>

      {reason ? (
        <p
          className={cn(
            "mt-2 line-clamp-1 rounded-lg px-2.5 py-1.5 text-xs",
            connection.status === "error" || connection.status === "disconnected"
              ? "bg-amber-50 text-amber-900 dark:bg-amber-500/10 dark:text-amber-200"
              : connection.status === "connected"
                ? "bg-emerald-50 text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-200"
                : "bg-sky-50 text-sky-800 dark:bg-sky-500/10 dark:text-sky-200"
          )}
          title={reason}
        >
          {reason}
        </p>
      ) : null}

      {isConnected ? (
        <div className={cn("flex flex-col gap-2", compact ? "mt-2" : "mt-3")}>
          <CapabilityRow
            icon={<Wrench className="size-3.5" />}
            label="도구"
            count={connection.tools.length}
            items={connection.tools.map((tool) => ({
              name: tool.name,
              description: tool.description,
            }))}
            compact={compact}
            showDescriptions
            coloredNames
          />
          <CapabilityRow
            icon={<MessageSquareText className="size-3.5" />}
            label="프롬프트"
            count={connection.prompts.length}
            items={connection.prompts.map((prompt) => ({
              name: prompt.name,
              description: prompt.description,
            }))}
            compact={compact}
            showDescriptions
          />
          <CapabilityRow
            icon={<FileText className="size-3.5" />}
            label="리소스"
            count={connection.resources.length}
            items={connection.resources.map((resource) => ({
              name: resource.name,
              description: resource.uri
                ? [resource.description, resource.uri].filter(Boolean).join(" · ")
                : resource.description,
            }))}
            compact={compact}
            showDescriptions
          />
        </div>
      ) : null}
    </section>
  );
}

function CapabilityRow({
  icon,
  label,
  count,
  items,
  compact = false,
  showDescriptions = false,
  coloredNames = false,
}: {
  icon: ReactNode;
  label: string;
  count: number;
  items: CapabilityItem[];
  compact?: boolean;
  showDescriptions?: boolean;
  coloredNames?: boolean;
}) {
  return (
    <div
      className={cn(
        "rounded-lg bg-sky-50/80",
        compact ? "px-2 py-2" : "px-2.5 py-2"
      )}
    >
      <div className="flex items-center gap-1.5 text-xs font-semibold text-sky-800">
        <span className="text-sky-600">{icon}</span>
        {label}
        <Badge
          variant="secondary"
          className="ml-auto h-5 rounded-full bg-white px-1.5 text-[10px] text-sky-800"
        >
          {count}
        </Badge>
      </div>
      {count > 0 ? (
        <ul className="mt-2 flex flex-col gap-2">
          {items.map((item, index) => (
            <li key={item.name} className="min-w-0">
              {coloredNames ? (
                <span
                  className={cn(
                    "inline-flex max-w-full truncate rounded-md border px-2 py-1 text-[13px] font-semibold tracking-tight",
                    TOOL_NAME_TONES[index % TOOL_NAME_TONES.length]
                  )}
                >
                  {item.name}
                </span>
              ) : (
                <p className="truncate text-[13px] font-medium text-sky-950">
                  {item.name}
                </p>
              )}
              {showDescriptions ? (
                <p
                  className={cn(
                    "mt-1 text-xs leading-snug text-sky-800/70",
                    compact ? "line-clamp-2" : "line-clamp-3"
                  )}
                >
                  {item.description?.trim() || "설명 없음"}
                </p>
              ) : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-1 text-xs text-sky-700/70">없음</p>
      )}
    </div>
  );
}

function StatusLabel({
  status,
  errorMessage,
}: {
  status: McpListedConnection["status"];
  errorMessage?: string | null;
}) {
  if (status === "connected") {
    return (
      <p className="mt-0.5 flex items-center gap-1 text-xs text-emerald-700 dark:text-emerald-400">
        <span className="size-1.5 rounded-full bg-emerald-600" aria-hidden />
        연결됨
      </p>
    );
  }
  if (status === "connecting") {
    return (
      <p className="mt-0.5 flex items-center gap-1 text-xs text-sky-700 dark:text-sky-300">
        <Plug className="size-3" />
        {errorMessage?.includes("재연결") ? "재연결 중" : "처리 중"}
      </p>
    );
  }
  if (status === "error") {
    return (
      <p className="mt-0.5 text-xs font-medium text-amber-700 dark:text-amber-400">
        연결 끊김
      </p>
    );
  }
  return (
    <p className="mt-0.5 text-xs font-medium text-amber-700 dark:text-amber-400">
      미연결
    </p>
  );
}

function oneLineReason(connection: McpListedConnection): string | null {
  const message = connection.errorMessage?.trim();
  if (message) return message;
  if (connection.status === "disconnected") {
    return "연결이 끊어졌어요. 다시 연결해 주세요.";
  }
  if (connection.status === "error") {
    return "연결에 실패했어요. 다시 연결해 주세요.";
  }
  return null;
}
