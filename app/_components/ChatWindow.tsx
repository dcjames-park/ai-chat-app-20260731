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

interface ChatWindowProps {
  session: ChatSession | null;
  isLoading: boolean;
  isStreaming: boolean;
  onSend: (content: string) => void;
  onStop: () => void;
  onRetry: (messageId: string) => void;
  onOpenSidebar: () => void;
  onNewChat: () => void;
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
      <div className="chat-shell flex h-full flex-col">
        <ChatHeader
          title="MCP 를 통한 대화하기"
          onOpenSidebar={onOpenSidebar}
          onNewChat={onNewChat}
        />
        <div
          className="min-h-0 flex-1 px-4 py-8"
          role="status"
          aria-label="대화를 불러오는 중"
        >
          <div
            className="mx-auto flex w-full flex-col gap-6"
            style={{ maxWidth: "var(--chat-max)" }}
          >
            <Skeleton className="ml-auto h-10 w-2/5 rounded-3xl" />
            <div className="flex gap-3">
              <Skeleton className="size-8 shrink-0 rounded-full" />
              <Skeleton className="h-20 w-3/5 rounded-2xl" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="chat-shell flex h-full flex-col">
        <ChatHeader
          title="MCP 를 통한 대화하기"
          onOpenSidebar={onOpenSidebar}
          onNewChat={onNewChat}
        />
        <div className="flex flex-1 flex-col items-center justify-center gap-5 px-4 text-center">
          <div className="space-y-2">
            <h2 className="text-xl font-semibold tracking-tight">
              대화를 시작해보세요
            </h2>
            <p className="text-sm text-muted-foreground">
              아직 채팅이 없어요. 새 채팅을 만들면 바로 시작할 수 있습니다.
            </p>
          </div>
          <Button onClick={onNewChat} className="gap-2 rounded-full px-5">
            <MessageSquarePlus className="h-4 w-4" />
            새 채팅 시작하기
          </Button>
        </div>
      </div>
    );
  }

  const isEmpty = session.messages.length === 0;

  return (
    <div className="chat-shell flex h-full flex-col">
      <ChatHeader
        title={session.title}
        onOpenSidebar={onOpenSidebar}
        onNewChat={onNewChat}
      />
      <div key={session.id} className="chat-pane-enter min-h-0 flex-1">
        {isEmpty ? (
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
