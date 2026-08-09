"use client";

import { useEffect, useRef } from "react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { MessageBubble } from "@/app/_components/MessageBubble";
import type { ChatMessage } from "@/app/_lib/types";

interface MessageListProps {
  messages: ChatMessage[];
  isStreaming: boolean;
  onRetry: (message: ChatMessage) => void;
  onContinue: () => void;
}

const STICK_THRESHOLD_PX = 96;

export function MessageList({
  messages,
  isStreaming,
  onRetry,
  onContinue,
}: MessageListProps) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const stickToBottomRef = useRef(true);

  const lastMessage = messages[messages.length - 1];
  const isAssistantStreaming =
    lastMessage?.role === "assistant" && lastMessage.status === "streaming";

  function getViewport(): HTMLElement | null {
    return (
      rootRef.current?.querySelector(
        '[data-slot="scroll-area-viewport"]'
      ) ?? null
    );
  }

  function scrollToBottom() {
    const viewport = getViewport();
    if (!viewport) return;
    viewport.scrollTop = viewport.scrollHeight;
  }

  useEffect(() => {
    const viewport = getViewport();
    if (!viewport) return;

    const onScroll = () => {
      const distance =
        viewport.scrollHeight - viewport.scrollTop - viewport.clientHeight;
      stickToBottomRef.current = distance <= STICK_THRESHOLD_PX;
    };

    viewport.addEventListener("scroll", onScroll, { passive: true });
    return () => viewport.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    // 새 질문·스트리밍 중에는 항상 최신 답변이 보이도록 따라간다.
    if (lastMessage?.role === "user" || isAssistantStreaming) {
      stickToBottomRef.current = true;
    }
    if (isAssistantStreaming || stickToBottomRef.current) {
      scrollToBottom();
    }
  }, [
    messages.length,
    lastMessage?.id,
    lastMessage?.role,
    lastMessage?.content,
    lastMessage?.status,
    isAssistantStreaming,
  ]);

  useEffect(() => {
    const content = contentRef.current;
    if (!content) return;

    const observer = new ResizeObserver(() => {
      // 타자기 효과로 높이가 늘어날 때도 입력창에 가리지 않게 유지
      if (isAssistantStreaming || stickToBottomRef.current) {
        scrollToBottom();
      }
    });

    observer.observe(content);
    return () => observer.disconnect();
  }, [isAssistantStreaming, lastMessage?.id]);

  return (
    <div ref={rootRef} className="h-full min-h-0">
      <ScrollArea className="h-full">
        <div
          ref={contentRef}
          className="mx-auto flex w-full flex-col gap-6 px-3 pt-6 pb-8 sm:px-4"
          style={{ maxWidth: "var(--chat-max)" }}
        >
          {messages.map((message, index) => {
            const isLast = index === messages.length - 1;
            const canAct =
              isLast &&
              !isStreaming &&
              message.role === "assistant" &&
              (message.status === "error" || message.status === "complete");

            return (
              <MessageBubble
                key={message.id}
                message={message}
                onRetry={canAct ? () => onRetry(message) : undefined}
                onContinue={
                  canAct && message.status === "complete"
                    ? onContinue
                    : undefined
                }
              />
            );
          })}
          <div className="h-6 shrink-0" aria-hidden />
        </div>
      </ScrollArea>
    </div>
  );
}
