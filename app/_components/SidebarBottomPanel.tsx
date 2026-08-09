"use client";

import { useState, type ComponentType } from "react";
import Image from "next/image";
import {
  ChevronDown,
  Gauge,
  Network,
  Palette,
  Server,
  type LucideProps,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ArchitectureDialog } from "@/app/_components/ArchitectureDialog";
import { SidebarMcpTools } from "@/app/_components/SidebarMcpTools";
import { SidebarResourcesPanel } from "@/app/_components/SidebarResourcesPanel";
import { SidebarSettingsPanel } from "@/app/_components/SidebarSettingsPanel";
import { SidebarUserMenu } from "@/app/_components/SidebarUserMenu";
import type { AuthUserSummary } from "@/app/_lib/auth/types";
import type { McpListedConnection } from "@/app/_hooks/useMcpConnections";
import { cn } from "@/lib/utils";

export type SidebarPanelId =
  | "mcp"
  | "architecture"
  | "settings"
  | "resources";

interface SidebarBottomPanelProps {
  user: AuthUserSummary;
  isAdmin: boolean;
  mcpConnections: McpListedConnection[];
  onConnectMcp?: (id: string) => void;
  initialOpenPanel?: SidebarPanelId | null;
  onExpandedChange?: (expanded: boolean) => void;
}

const PANELS: {
  id: SidebarPanelId;
  label: string;
  icon: ComponentType<LucideProps>;
  tone: {
    button: string;
    buttonExpanded: string;
    badge: string;
    chevron: string;
    panel: string;
  };
}[] = [
  {
    id: "mcp",
    label: "MCP Servers",
    icon: Server,
    tone: {
      button:
        "border-teal-200/90 bg-teal-50/90 text-teal-950 hover:bg-teal-100 dark:border-teal-500/30 dark:bg-teal-500/10 dark:text-teal-100 dark:hover:bg-teal-500/15",
      buttonExpanded:
        "border-teal-300 bg-teal-100 text-teal-950 shadow-sm dark:border-teal-400/40 dark:bg-teal-500/20 dark:text-teal-50",
      badge:
        "bg-teal-600 text-white dark:bg-teal-400 dark:text-teal-950",
      chevron: "text-teal-700/80 dark:text-teal-200/80",
      panel:
        "border border-teal-200/80 bg-teal-50/50 dark:border-teal-500/25 dark:bg-teal-500/10",
    },
  },
  {
    id: "architecture",
    label: "Architecture",
    icon: Network,
    tone: {
      button:
        "border-indigo-200/90 bg-indigo-50/90 text-indigo-950 hover:bg-indigo-100 dark:border-indigo-500/30 dark:bg-indigo-500/10 dark:text-indigo-100 dark:hover:bg-indigo-500/15",
      buttonExpanded:
        "border-indigo-300 bg-indigo-100 text-indigo-950 shadow-sm dark:border-indigo-400/40 dark:bg-indigo-500/20 dark:text-indigo-50",
      badge:
        "bg-indigo-600 text-white dark:bg-indigo-400 dark:text-indigo-950",
      chevron: "text-indigo-700/80 dark:text-indigo-200/80",
      panel:
        "border border-indigo-200/80 bg-indigo-50/50 dark:border-indigo-500/25 dark:bg-indigo-500/10",
    },
  },
  {
    id: "settings",
    label: "Settings",
    icon: Palette,
    tone: {
      button:
        "border-amber-200/90 bg-amber-50/90 text-amber-950 hover:bg-amber-100 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-100 dark:hover:bg-amber-500/15",
      buttonExpanded:
        "border-amber-300 bg-amber-100 text-amber-950 shadow-sm dark:border-amber-400/40 dark:bg-amber-500/20 dark:text-amber-50",
      badge:
        "bg-amber-600 text-white dark:bg-amber-400 dark:text-amber-950",
      chevron: "text-amber-700/80 dark:text-amber-200/80",
      panel:
        "border border-amber-200/80 bg-amber-50/50 dark:border-amber-500/25 dark:bg-amber-500/10",
    },
  },
  {
    id: "resources",
    label: "Resources",
    icon: Gauge,
    tone: {
      button:
        "border-rose-200/90 bg-rose-50/90 text-rose-950 hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-100 dark:hover:bg-rose-500/15",
      buttonExpanded:
        "border-rose-300 bg-rose-100 text-rose-950 shadow-sm dark:border-rose-400/40 dark:bg-rose-500/20 dark:text-rose-50",
      badge:
        "bg-rose-600 text-white dark:bg-rose-400 dark:text-rose-950",
      chevron: "text-rose-700/80 dark:text-rose-200/80",
      panel:
        "border border-rose-200/80 bg-rose-50/50 dark:border-rose-500/25 dark:bg-rose-500/10",
    },
  },
];

export function SidebarBottomPanel({
  user,
  isAdmin,
  mcpConnections,
  onConnectMcp,
  initialOpenPanel = null,
  onExpandedChange,
}: SidebarBottomPanelProps) {
  const [openPanel, setOpenPanel] = useState<SidebarPanelId | null>(
    initialOpenPanel
  );
  const [architectureOpen, setArchitectureOpen] = useState(false);

  function togglePanel(id: SidebarPanelId) {
    const next = openPanel === id ? null : id;
    setOpenPanel(next);
    onExpandedChange?.(next !== null);
  }

  const hasExpandedPanel = openPanel !== null;

  return (
    <div
      className={cn(
        "flex min-h-0 flex-col border-t border-sky-200/80 bg-gradient-to-b from-white/40 to-sky-100/50 dark:border-border dark:from-background/40 dark:to-muted/40",
        hasExpandedPanel ? "flex-1" : "shrink-0"
      )}
    >
      <div
        className={cn(
          "flex min-h-0 flex-col gap-1.5 p-2",
          hasExpandedPanel && "flex-1"
        )}
      >
        {PANELS.map(({ id, label, icon: Icon, tone }) => {
          const expanded = openPanel === id;
          return (
            <div
              key={id}
              className={cn(
                "rounded-xl",
                expanded && "flex min-h-0 flex-1 flex-col"
              )}
            >
              <button
                type="button"
                aria-expanded={expanded}
                aria-controls={`sidebar-panel-${id}`}
                onClick={() => togglePanel(id)}
                className={cn(
                  "flex h-10 w-full shrink-0 items-center gap-2.5 rounded-xl border px-2 text-left text-sm font-semibold transition-colors",
                  expanded ? tone.buttonExpanded : tone.button
                )}
              >
                <span
                  className={cn(
                    "flex size-7 shrink-0 items-center justify-center rounded-lg",
                    tone.badge
                  )}
                >
                  <Icon className="h-3.5 w-3.5" strokeWidth={2.25} />
                </span>
                <span className="min-w-0 flex-1 truncate">{label}</span>
                <ChevronDown
                  className={cn(
                    "h-4 w-4 shrink-0 transition-transform",
                    tone.chevron,
                    expanded && "rotate-180"
                  )}
                />
              </button>

              {expanded ? (
                <div
                  id={`sidebar-panel-${id}`}
                  className={cn(
                    "mt-1.5 min-h-0 flex-1 overflow-y-auto rounded-xl px-2 py-2",
                    tone.panel,
                    id === "mcp" && "flex flex-col"
                  )}
                >
                  {id === "mcp" ? (
                    <SidebarMcpTools
                      connections={mcpConnections}
                      isAdmin={isAdmin}
                      onConnect={onConnectMcp}
                    />
                  ) : null}
                  {id === "architecture" ? (
                    <ArchitecturePanel
                      onOpenFull={() => setArchitectureOpen(true)}
                    />
                  ) : null}
                  {id === "settings" ? <SidebarSettingsPanel /> : null}
                  {id === "resources" ? <SidebarResourcesPanel /> : null}
                </div>
              ) : null}
            </div>
          );
        })}
      </div>

      <div className="shrink-0 border-t border-sky-200/80 p-2 dark:border-border">
        <SidebarUserMenu user={user} />
      </div>

      <ArchitectureDialog
        open={architectureOpen}
        onOpenChange={setArchitectureOpen}
      />
    </div>
  );
}

function ArchitecturePanel({ onOpenFull }: { onOpenFull: () => void }) {
  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={onOpenFull}
        className="block w-full overflow-hidden rounded-lg border border-sky-200/80 bg-white text-left transition-opacity hover:opacity-90 dark:border-border"
        aria-label="Architecture 크게 보기"
      >
        <Image
          src="/docs/system-architecture.jpg"
          alt="AI Chat + MCP Host Architecture"
          width={640}
          height={400}
          className="h-auto w-full"
          sizes="288px"
        />
      </button>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="w-full rounded-lg"
        onClick={onOpenFull}
      >
        크게 보기
      </Button>
    </div>
  );
}
