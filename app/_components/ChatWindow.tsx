"use client";

import { useRef, useState } from "react";
import { MessageSquarePlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ChatHeader } from "@/app/_components/ChatHeader";
import { EmptyState } from "@/app/_components/EmptyState";
import { MessageList } from "@/app/_components/MessageList";
import { MessageInput } from "@/app/_components/MessageInput";
import type { ChatSession } from "@/app/_lib/types";
import type { McpListedConnection } from "@/app/_hooks/useMcpConnections";

interface ChatWindowProps {
  session: ChatSession | null;
  isLoading: boolean;
  isStreaming: boolean;
  onSend: (content: string) => void;
  onStop: () => void;
  onRetry: (messageId: string) => void;
  onOpenSidebar: () => void;
  onNewChat: () => void;
  mcpConnections: McpListedConnection[];
  mcpRegisteredCount: number;
}

export function ChatWindow({
  session,
  isLoading,
  isStreaming,
  onSend,
  onStop,
  onRetry,
  onOpenSidebar,
  onNewChat,
  mcpConnections,
  mcpRegisteredCount,
}: ChatWindowProps) {
  const [draft, setDraft] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  function handleSubmit(content: string) {
    onSend(content);
    setDraft("");
  }

  function handleSuggestionSelect(text: string) {
    setDraft(text);
    textareaRef.current?.focus();
  }

  if (isLoading) {
    return (
      <div className="kakao-chat flex h-full flex-col bg-[var(--kakao-room)]">
        <ChatHeader
          title="AI 메모"
          onOpenSidebar={onOpenSidebar}
          onNewChat={onNewChat}
          mcpConnections={mcpConnections}
          mcpRegisteredCount={mcpRegisteredCount}
        />
        <div
          className="min-h-0 flex-1 px-3 py-4 sm:px-4"
          role="status"
          aria-label="대화를 불러오는 중"
        >
          <div className="mx-auto flex w-full max-w-2xl flex-col gap-3">
            <Skeleton className="h-9 w-2/5 self-end rounded-[16px_2px_16px_16px] bg-white/70" />
            <Skeleton className="h-16 w-3/5 rounded-[2px_16px_16px_16px] bg-white/80" />
          </div>
        </div>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="kakao-chat flex h-full flex-col bg-[var(--kakao-room)]">
        <ChatHeader
          title="AI 메모"
          onOpenSidebar={onOpenSidebar}
          onNewChat={onNewChat}
          mcpConnections={mcpConnections}
          mcpRegisteredCount={mcpRegisteredCount}
        />
        <div className="flex flex-1 flex-col items-center justify-center gap-4 px-4 text-center">
          <p className="text-sm text-[var(--kakao-meta)]">
            아직 채팅이 없어요. 새 채팅을 시작해보세요.
          </p>
          <Button
            onClick={onNewChat}
            className="gap-2 bg-[var(--kakao-yellow)] text-[#191919] hover:bg-[#f5dc00]"
          >
            <MessageSquarePlus className="h-4 w-4" />새 채팅 시작하기
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="kakao-chat flex h-full flex-col bg-[var(--kakao-room)]">
      <ChatHeader
        title={session.title}
        onOpenSidebar={onOpenSidebar}
        onNewChat={onNewChat}
        mcpConnections={mcpConnections}
        mcpRegisteredCount={mcpRegisteredCount}
      />
      <div className="min-h-0 flex-1">
        {session.messages.length === 0 ? (
          <EmptyState onSuggestionSelect={handleSuggestionSelect} />
        ) : (
          <MessageList
            messages={session.messages}
            onRetry={(message) => onRetry(message.id)}
          />
        )}
      </div>
      <MessageInput
        ref={textareaRef}
        value={draft}
        onChange={setDraft}
        onSubmit={handleSubmit}
        isStreaming={isStreaming}
        onStop={onStop}
      />
    </div>
  );
}
