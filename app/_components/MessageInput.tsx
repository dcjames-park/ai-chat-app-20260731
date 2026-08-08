"use client";

import { forwardRef, useState, type KeyboardEvent } from "react";
import { ArrowUp, Square } from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

interface MessageInputProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: (value: string) => void;
  isStreaming: boolean;
  onStop: () => void;
}

export const MessageInput = forwardRef<HTMLTextAreaElement, MessageInputProps>(
  function MessageInput(
    { value, onChange, onSubmit, isStreaming, onStop },
    ref
  ) {
    const [isComposing, setIsComposing] = useState(false);
    const canSend = value.trim().length > 0 && !isStreaming;

    function handleSubmit() {
      if (!canSend) return;
      onSubmit(value);
    }

    function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
      if (event.key === "Enter" && !event.shiftKey && !isComposing) {
        event.preventDefault();
        handleSubmit();
      }
    }

    return (
      <div className="shrink-0 bg-gradient-to-t from-[var(--chat-canvas)] via-[var(--chat-canvas)] to-transparent px-3 pb-4 pt-2 sm:px-4">
        <div
          className="chat-composer mx-auto flex w-full items-end gap-2 rounded-[1.75rem] px-3 py-2.5 sm:px-4"
          style={{ maxWidth: "var(--chat-max)" }}
        >
          <Textarea
            ref={ref}
            value={value}
            onChange={(event) => onChange(event.target.value)}
            onKeyDown={handleKeyDown}
            onCompositionStart={() => setIsComposing(true)}
            onCompositionEnd={() => setIsComposing(false)}
            placeholder="메시지를 입력하세요..."
            rows={1}
            className="max-h-48 min-h-11 flex-1 resize-none border-none bg-transparent px-1 py-2.5 text-[15px] leading-relaxed shadow-none focus-visible:ring-0"
          />

          <Tooltip>
            <TooltipTrigger
              render={
                isStreaming ? (
                  <Button
                    type="button"
                    size="icon"
                    onClick={onStop}
                    aria-label="응답 생성 중지"
                    className="mb-0.5 size-9 shrink-0 rounded-full bg-foreground text-background hover:bg-foreground/90"
                  />
                ) : (
                  <Button
                    type="button"
                    size="icon"
                    onClick={handleSubmit}
                    disabled={!canSend}
                    aria-label="메시지 보내기"
                    className={cn(
                      "mb-0.5 size-9 shrink-0 rounded-full",
                      canSend
                        ? "bg-foreground text-background hover:bg-foreground/90"
                        : "bg-muted text-muted-foreground"
                    )}
                  />
                )
              }
            >
              {isStreaming ? (
                <Square className="h-3.5 w-3.5 fill-current" />
              ) : (
                <ArrowUp className="h-4 w-4" strokeWidth={2.5} />
              )}
            </TooltipTrigger>
            <TooltipContent>
              {isStreaming ? "생성 중지" : "보내기"}
            </TooltipContent>
          </Tooltip>
        </div>
        <div
          className="mx-auto mt-2.5 flex flex-col items-center gap-0.5 px-2 text-center text-[11px] leading-relaxed text-muted-foreground/75 sm:flex-row sm:justify-center sm:gap-0"
          style={{ maxWidth: "var(--chat-max)" }}
        >
          <span className="text-muted-foreground/85">
            AI는 실수할 수 있습니다. 중요한 정보는 확인해 주세요.
          </span>
          <span
            aria-hidden
            className="mx-2.5 hidden h-2.5 w-px bg-muted-foreground/25 sm:inline-block"
          />
          <span>
            문의{" "}
            <a
              href="mailto:dcjames.park@gmail.com"
              className="font-medium text-sky-800/80 underline decoration-sky-700/25 underline-offset-2 transition-colors hover:text-sky-950 hover:decoration-sky-700/50"
            >
              dcjames.park@gmail.com
            </a>
          </span>
        </div>
      </div>
    );
  }
);
