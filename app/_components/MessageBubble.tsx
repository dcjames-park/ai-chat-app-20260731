"use client";

import { useState } from "react";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  MessageSquarePlus,
  RotateCcw,
  Sparkles,
  TriangleAlert,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { MarkdownContent } from "@/app/_components/MarkdownContent";
import { ToolCallCards } from "@/app/_components/ToolCallCards";
import { useRevealedText } from "@/app/_hooks/useRevealedText";
import {
  plainAssistantText,
  splitAssistantContent,
} from "@/app/_lib/chat-message-parts";
import { copyText } from "@/app/_lib/clipboard";
import { cn } from "@/lib/utils";
import type { ChatMessage, ChatNotice } from "@/app/_lib/types";

interface MessageBubbleProps {
  message: ChatMessage;
  onRetry?: () => void;
  onContinue?: () => void;
}

export function MessageBubble({
  message,
  onRetry,
  onContinue,
}: MessageBubbleProps) {
  if (message.role === "user") {
    return <UserBubble message={message} />;
  }

  if (message.status === "error") {
    return (
      <div className="flex w-full gap-3">
        <AssistantMark />
        <div className="flex min-w-0 flex-1 flex-col gap-2 pt-0.5">
          <div className="flex items-start gap-2 chat-text text-destructive">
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

  const copyTextValue = plainAssistantText(message.content);

  return (
    <div className="group/message flex w-full gap-3">
      <AssistantMark />
      <div className="relative min-w-0 flex-1 pt-0.5">
        <AssistantMessageBody message={message} />
        {message.status === "complete" && copyTextValue ? (
          <CopyButton
            text={copyTextValue}
            className="absolute -top-0.5 right-0 opacity-100 sm:opacity-0 sm:group-hover/message:opacity-100"
          />
        ) : null}
        {message.status === "complete" && (onRetry || onContinue) ? (
          <div className="mt-2 flex flex-wrap gap-2">
            {onContinue ? (
              <Button
                variant="outline"
                size="sm"
                onClick={onContinue}
                className="w-fit gap-1.5 rounded-full"
              >
                <MessageSquarePlus className="h-3.5 w-3.5" />
                이어서
              </Button>
            ) : null}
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
        ) : null}
      </div>
    </div>
  );
}

function UserBubble({ message }: { message: ChatMessage }) {
  const images = message.images ?? [];

  return (
    <div className="group/message flex w-full justify-end">
      <div className="relative max-w-[85%] sm:max-w-[75%]">
        <div className="chat-user-bubble chat-text rounded-[1.5rem] px-4 py-2.5 leading-relaxed whitespace-pre-wrap">
          {images.length > 0 ? (
            <div className="mb-2 flex flex-col gap-2">
              {images.map((image, index) => (
                // eslint-disable-next-line @next/next/no-img-element -- 사용자 첨부 base64 이미지를 표시한다.
                <img
                  key={`${image.mimeType}-${index}`}
                  src={toImageSrc(image.mimeType, image.data)}
                  alt={`첨부 이미지 ${index + 1}`}
                  className="max-h-64 max-w-full rounded-xl object-contain"
                />
              ))}
            </div>
          ) : null}
          {message.content}
        </div>
        {message.content.trim() ? (
          <CopyButton
            text={message.content}
            className="absolute -left-9 top-1 opacity-100 sm:opacity-0 sm:group-hover/message:opacity-100"
          />
        ) : null}
      </div>
    </div>
  );
}

function CopyButton({
  text,
  className,
}: {
  text: string;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    const ok = await copyText(text);
    if (!ok) return;
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  }

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      className={cn(
        "size-7 rounded-full text-muted-foreground hover:text-foreground",
        className
      )}
      aria-label={copied ? "복사됨" : "메시지 복사"}
      onClick={() => void handleCopy()}
    >
      {copied ? (
        <Check className="h-3.5 w-3.5" />
      ) : (
        <Copy className="h-3.5 w-3.5" />
      )}
    </Button>
  );
}

function AssistantMessageBody({ message }: { message: ChatMessage }) {
  const isStreaming = message.status === "streaming";
  const revealed = useRevealedText(message.content, isStreaming);
  const legacy = splitAssistantContent(message.content);
  const tools = message.toolCalls?.length
    ? message.toolCalls
    : legacy.tools;
  const notices = message.notices ?? [];
  // 타자기 효과 중 옛 "실행 중…" 마커 조각이 본문에 잠깐 보이지 않게 제거
  const displayBody = splitAssistantContent(revealed).body;
  const isCatchingUp = revealed.length < message.content.length;
  const showCursor = isStreaming || isCatchingUp;
  const images = message.images ?? [];
  if (
    isStreaming &&
    displayBody.length === 0 &&
    images.length === 0 &&
    tools.length === 0 &&
    notices.length === 0
  ) {
    return <TypingIndicator />;
  }

  return (
    <div className="relative space-y-3 pr-8">
      {notices.length > 0 ? <StreamNotices notices={notices} /> : null}
      {tools.length > 0 ? <ToolCallCards tools={tools} /> : null}
      {displayBody.length > 0 ? (
        <MarkdownContent
          content={displayBody}
          className="chat-text leading-relaxed"
        />
      ) : null}
      {images.length > 0 ? (
        <div className="flex flex-col gap-2">
          {images.map((image, index) => (
            // eslint-disable-next-line @next/next/no-img-element -- MCP 도구가 반환한 base64 이미지를 그대로 표시한다.
            <img
              key={`${image.mimeType}-${index}`}
              src={toImageSrc(image.mimeType, image.data)}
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

function toImageSrc(mimeType: string, data: string): string {
  const trimmed = data.trim();
  if (trimmed.startsWith("data:")) return trimmed;
  return `data:${mimeType};base64,${trimmed}`;
}

function StreamNotices({ notices }: { notices: ChatNotice[] }) {
  return (
    <ul className="space-y-1.5" aria-live="polite">
      {notices.map((notice) => {
        const isSuccess = notice.level === "success";
        return (
          <li
            key={notice.id}
            className={cn(
              "flex items-start gap-2 rounded-lg border px-2.5 py-2 text-xs",
              isSuccess
                ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-900 dark:text-emerald-100"
                : "border-destructive/30 bg-destructive/10 text-destructive"
            )}
          >
            {isSuccess ? (
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            ) : (
              <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            )}
            <p className="min-w-0 flex-1 leading-snug">{notice.message}</p>
          </li>
        );
      })}
    </ul>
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
