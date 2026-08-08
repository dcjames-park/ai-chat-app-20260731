"use client";

import { useEffect, useRef } from "react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { MessageBubble } from "@/app/_components/MessageBubble";
import type { ChatMessage } from "@/app/_lib/types";

interface MessageListProps {
  messages: ChatMessage[];
  onRetry: (message: ChatMessage) => void;
}

export function MessageList({ messages, onRetry }: MessageListProps) {
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: "end" });
  }, [messages]);

  return (
    <ScrollArea className="h-full">
      <div
        className="mx-auto flex w-full flex-col gap-6 px-3 py-6 sm:px-4"
        style={{ maxWidth: "var(--chat-max)" }}
      >
        {messages.map((message) => (
          <MessageBubble
            key={message.id}
            message={message}
            onRetry={
              message.status === "error" ? () => onRetry(message) : undefined
            }
          />
        ))}
        <div ref={bottomRef} className="h-2" />
      </div>
    </ScrollArea>
  );
}
