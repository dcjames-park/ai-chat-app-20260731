"use client";

import { AlertCircle, RotateCcw } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { MarkdownContent } from "@/app/_components/MarkdownContent";
import { useRevealedText } from "@/app/_hooks/useRevealedText";
import { formatChatTime } from "@/app/_lib/format-chat-time";
import { cn } from "@/lib/utils";
import type { ChatMessage } from "@/app/_lib/types";

interface MessageBubbleProps {
  message: ChatMessage;
  onRetry?: () => void;
}

export function MessageBubble({ message, onRetry }: MessageBubbleProps) {
  if (message.role === "user") {
    return (
      <div className="flex w-full items-end justify-end gap-1.5">
        <time
          dateTime={message.createdAt}
          className="mb-0.5 shrink-0 text-[10px] leading-none text-[var(--kakao-meta)]"
        >
          {formatChatTime(message.createdAt)}
        </time>
        <div className="kakao-bubble-me max-w-[75%] px-3 py-2 text-sm whitespace-pre-wrap">
          {message.content}
        </div>
      </div>
    );
  }

  if (message.status === "error") {
    return (
      <div className="flex w-full items-start gap-2">
        <AssistantAvatar />
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="pl-0.5 text-xs text-[var(--kakao-meta)]">돼지 AI</span>
          <div className="flex items-end gap-1.5">
            <div className="kakao-bubble-other flex max-w-[85%] items-start gap-2 px-3 py-2 text-sm text-destructive">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{message.content}</span>
            </div>
            <time
              dateTime={message.createdAt}
              className="mb-0.5 shrink-0 text-[10px] leading-none text-[var(--kakao-meta)]"
            >
              {formatChatTime(message.createdAt)}
            </time>
          </div>
          {onRetry ? (
            <Button
              variant="outline"
              size="sm"
              onClick={onRetry}
              className="mt-0.5 w-fit gap-1.5 bg-white"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              다시 시도
            </Button>
          ) : null}
        </div>
      </div>
    );
  }

  return (
    <div className="flex w-full items-start gap-2">
      <AssistantAvatar />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="pl-0.5 text-xs text-[var(--kakao-meta)]">돼지 AI</span>
        <div className="flex items-end gap-1.5">
          <div className="kakao-bubble-other max-w-[85%] px-3 py-2">
            <AssistantMessageBody message={message} />
          </div>
          <time
            dateTime={message.createdAt}
            className="mb-0.5 shrink-0 text-[10px] leading-none text-[var(--kakao-meta)]"
          >
            {formatChatTime(message.createdAt)}
          </time>
        </div>
      </div>
    </div>
  );
}

function AssistantMessageBody({ message }: { message: ChatMessage }) {
  const isStreaming = message.status === "streaming";
  const revealed = useRevealedText(message.content, isStreaming);
  const isCatchingUp = revealed.length < message.content.length;
  const showCursor = isStreaming || isCatchingUp;
  const images = message.images ?? [];

  if (isStreaming && revealed.length === 0 && images.length === 0) {
    return <TypingIndicator />;
  }

  return (
    <div className="relative space-y-2">
      {revealed.length > 0 ? (
        <MarkdownContent
          content={revealed}
          className="text-[var(--kakao-text)]"
        />
      ) : null}
      {images.length > 0 ? (
        <div className="flex flex-col gap-2">
          {images.map((image, index) => (
            // eslint-disable-next-line @next/next/no-img-element -- MCP 도구가 반환한 base64 이미지를 그대로 표시한다.
            <img
              key={`${image.mimeType}-${index}`}
              src={`data:${image.mimeType};base64,${image.data}`}
              alt={`생성된 이미지 ${index + 1}`}
              className="max-h-80 max-w-full rounded-lg object-contain"
            />
          ))}
        </div>
      ) : null}
      {showCursor ? (
        <span
          className="ml-0.5 inline-block h-3.5 w-[2px] translate-y-0.5 animate-pulse bg-[var(--kakao-text)]/70"
          aria-hidden
        />
      ) : null}
    </div>
  );
}

function AssistantAvatar() {
  return (
    <Avatar className="mt-0.5 size-10 shrink-0 rounded-xl bg-[#ffe8b0]">
      <AvatarFallback className="rounded-xl bg-[#ffe8b0] text-lg leading-none">
        <span role="img" aria-label="돼지">
          🐷
        </span>
      </AvatarFallback>
    </Avatar>
  );
}

function TypingIndicator() {
  return (
    <div className="flex h-5 items-center gap-1 px-0.5" role="status" aria-label="응답 생성 중">
      {[0, 1, 2].map((dot) => (
        <span
          key={dot}
          className={cn(
            "h-1.5 w-1.5 animate-bounce rounded-full bg-[var(--kakao-meta)]/70"
          )}
          style={{ animationDelay: `${dot * 120}ms` }}
        />
      ))}
    </div>
  );
}
