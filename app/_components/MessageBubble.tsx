"use client";

import { AlertCircle, RotateCcw, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MarkdownContent } from "@/app/_components/MarkdownContent";
import { useRevealedText } from "@/app/_hooks/useRevealedText";
import { cn } from "@/lib/utils";
import type { ChatMessage } from "@/app/_lib/types";

interface MessageBubbleProps {
  message: ChatMessage;
  onRetry?: () => void;
}

export function MessageBubble({ message, onRetry }: MessageBubbleProps) {
  if (message.role === "user") {
    return (
      <div className="flex w-full justify-end">
        <div className="chat-user-bubble max-w-[85%] rounded-[1.5rem] px-4 py-2.5 text-[15px] leading-relaxed whitespace-pre-wrap sm:max-w-[75%]">
          {message.content}
        </div>
      </div>
    );
  }

  if (message.status === "error") {
    return (
      <div className="flex w-full gap-3">
        <AssistantMark />
        <div className="flex min-w-0 flex-1 flex-col gap-2 pt-0.5">
          <div className="flex items-start gap-2 text-[15px] text-destructive">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span className="leading-relaxed">{message.content}</span>
          </div>
          {onRetry ? (
            <Button
              variant="outline"
              size="sm"
              onClick={onRetry}
              className="w-fit gap-1.5 rounded-full"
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
    <div className="flex w-full gap-3">
      <AssistantMark />
      <div className="min-w-0 flex-1 pt-0.5">
        <AssistantMessageBody message={message} />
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
    <div className="relative space-y-3">
      {revealed.length > 0 ? (
        <MarkdownContent
          content={revealed}
          className="text-[15px] leading-relaxed"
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
              className="max-h-80 max-w-full rounded-xl object-contain"
            />
          ))}
        </div>
      ) : null}
      {showCursor ? (
        <span
          className="ml-0.5 inline-block h-4 w-[2px] translate-y-0.5 animate-pulse bg-foreground/60"
          aria-hidden
        />
      ) : null}
    </div>
  );
}

function AssistantMark() {
  return (
    <div
      className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full border border-border bg-background text-foreground"
      aria-hidden
    >
      <Sparkles className="h-3.5 w-3.5" />
    </div>
  );
}

function TypingIndicator() {
  return (
    <div
      className="flex h-6 items-center gap-1.5"
      role="status"
      aria-label="응답 생성 중"
    >
      {[0, 1, 2].map((dot) => (
        <span
          key={dot}
          className={cn(
            "h-1.5 w-1.5 animate-bounce rounded-full bg-muted-foreground/50"
          )}
          style={{ animationDelay: `${dot * 120}ms` }}
        />
      ))}
    </div>
  );
}
