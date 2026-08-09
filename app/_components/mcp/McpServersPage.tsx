"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Plus, ShieldAlert, Server } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { McpConnectionNotices } from "@/app/_components/McpConnectionNotices";
import { McpServerFormDialog } from "@/app/_components/mcp/McpServerFormDialog";
import { McpServerList } from "@/app/_components/mcp/McpServerList";
import { useMcpConnections } from "@/app/_hooks/useMcpConnections";
import { useMcpServers } from "@/app/_hooks/useMcpServers";
import type { McpServer, McpServerInput } from "@/app/_lib/types";
import { cn } from "@/lib/utils";

export function McpServersPage() {
  const {
    servers,
    isHydrated,
    createServer,
    updateServer,
    removeServer,
    toggleEnabled,
  } = useMcpServers();
  const {
    getState,
    connect,
    disconnect,
    refreshCapabilities,
    notices,
    dismissNotice,
  } = useMcpConnections();

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingServer, setEditingServer] = useState<McpServer | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<McpServer | null>(null);

  function openCreateForm() {
    setEditingServer(null);
    setIsFormOpen(true);
  }

  function openEditForm(server: McpServer) {
    setEditingServer(server);
    setIsFormOpen(true);
  }

  function handleSubmit(input: McpServerInput) {
    if (editingServer) {
      void disconnect(editingServer.id);
      updateServer(editingServer.id, input);
      return;
    }
    createServer(input);
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    await disconnect(deleteTarget.id);
    removeServer(deleteTarget.id);
    setDeleteTarget(null);
  }

  async function handleToggleEnabled(id: string, enabled: boolean) {
    if (!enabled) {
      await disconnect(id);
    }
    toggleEnabled(id, enabled);
  }

  return (
    <div className="mcp-page h-full overflow-y-auto">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-6 sm:px-6">
        <header className="flex flex-col gap-4">
          <Link
            href="/"
            className={cn(
              buttonVariants({ variant: "secondary", size: "sm" }),
              "mcp-back self-start rounded-full px-3"
            )}
          >
            <ArrowLeft className="size-4" />
            채팅으로 돌아가기
          </Link>

          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="flex flex-col gap-1.5">
              <h1 className="mcp-title text-2xl font-semibold tracking-tight">
                MCP 서버
              </h1>
              <p className="mcp-subtitle text-sm leading-relaxed">
                등록한 서버 설정은 이 브라우저에만 저장됩니다.
              </p>
            </div>
            <Button
              onClick={openCreateForm}
              className="mcp-btn-primary shadow-none"
            >
              <Plus />
              서버 추가
            </Button>
          </div>
        </header>

        <Alert className="mcp-alert border shadow-none">
          <ShieldAlert />
          <AlertTitle>공용 PC에서는 주의하세요</AlertTitle>
          <AlertDescription>
            헤더와 환경 변수에 입력한 값은 브라우저 저장소에 그대로 남습니다.
            공용 PC에서는 토큰 같은 민감한 값을 저장하지 마세요.
          </AlertDescription>
        </Alert>

        <main className="flex-1 pb-8">
          {!isHydrated ? (
            <div
              className="flex flex-col gap-3"
              role="status"
              aria-label="서버 목록을 불러오는 중"
            >
              <Skeleton className="h-24 w-full rounded-xl bg-white/70" />
              <Skeleton className="h-24 w-full rounded-xl bg-white/70" />
            </div>
          ) : servers.length === 0 ? (
            <div className="mcp-empty flex flex-col items-center gap-3 rounded-2xl border border-dashed px-6 py-16 text-center">
              <div className="flex size-12 items-center justify-center rounded-2xl bg-[var(--mcp-accent-soft)] text-[var(--mcp-accent)]">
                <Server className="size-5" />
              </div>
              <div className="flex flex-col gap-1">
                <p className="mcp-title text-sm font-semibold">
                  등록된 MCP 서버가 없습니다
                </p>
                <p className="mcp-subtitle text-sm">
                  서버를 추가해 연결 정보를 미리 정리해 두세요.
                </p>
              </div>
              <Button
                variant="outline"
                onClick={openCreateForm}
                className="mcp-btn-secondary"
              >
                <Plus />
                서버 추가
              </Button>
            </div>
          ) : (
            <McpServerList
              servers={servers}
              getConnectionState={getState}
              onEdit={openEditForm}
              onDelete={setDeleteTarget}
              onToggleEnabled={(id, enabled) => {
                void handleToggleEnabled(id, enabled);
              }}
              onConnect={(server) => {
                void connect(server);
              }}
              onDisconnect={(id) => {
                void disconnect(id);
              }}
              onRefresh={(id) => {
                void refreshCapabilities(id);
              }}
            />
          )}
        </main>

        <McpServerFormDialog
          open={isFormOpen}
          onOpenChange={setIsFormOpen}
          server={editingServer}
          onSubmit={handleSubmit}
        />

        <Dialog
          open={deleteTarget !== null}
          onOpenChange={(open) => {
            if (!open) setDeleteTarget(null);
          }}
        >
          <DialogContent>
            <DialogHeader>
              <DialogTitle>서버를 삭제할까요?</DialogTitle>
              <DialogDescription>
                {deleteTarget?.name} 설정이 이 브라우저에서 완전히 사라집니다.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="outline" onClick={() => setDeleteTarget(null)}>
                취소
              </Button>
              <Button variant="destructive" onClick={confirmDelete}>
                삭제
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <McpConnectionNotices notices={notices} onDismiss={dismissNotice} />
    </div>
  );
}
