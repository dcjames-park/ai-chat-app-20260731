"use client";

import { forwardRef, useState, type KeyboardEvent } from "react";
import { Plus, Square } from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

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
      <div className="shrink-0 border-t border-black/5 bg-[var(--kakao-input-bar)]">
        <div className="mx-auto flex w-full max-w-2xl items-end gap-2 px-3 py-2.5">
          <button
            type="button"
            aria-label="추가 기능"
            className="mb-1 flex size-9 shrink-0 items-center justify-center rounded-full text-[#666] hover:bg-black/5"
          >
            <Plus className="h-5 w-5" />
          </button>

          <div className="flex min-w-0 flex-1 items-end rounded-2xl bg-white px-3 py-1.5 shadow-sm">
            <Textarea
              ref={ref}
              value={value}
              onChange={(event) => onChange(event.target.value)}
              onKeyDown={handleKeyDown}
              onCompositionStart={() => setIsComposing(true)}
              onCompositionEnd={() => setIsComposing(false)}
              placeholder="메시지를 입력하세요"
              rows={1}
              className="max-h-40 min-h-8 resize-none border-none bg-transparent px-0 py-1.5 text-sm shadow-none focus-visible:ring-0"
            />
          </div>

          <Tooltip>
            <TooltipTrigger
              render={
                isStreaming ? (
                  <Button
                    type="button"
                    size="icon"
                    onClick={onStop}
                    aria-label="응답 생성 중지"
                    className="mb-1 size-9 shrink-0 rounded-full bg-[#191919] text-white hover:bg-[#333]"
                  />
                ) : (
                  <Button
                    type="button"
                    onClick={handleSubmit}
                    disabled={!canSend}
                    aria-label="메시지 보내기"
                    className="mb-1 h-9 shrink-0 rounded-full bg-[var(--kakao-yellow)] px-3.5 text-xs font-bold text-[#191919] hover:bg-[#f5dc00] disabled:bg-[#e5e5e5] disabled:text-[#999]"
                  />
                )
              }
            >
              {isStreaming ? (
                <Square className="h-3.5 w-3.5 fill-current" />
              ) : (
                "전송"
              )}
            </TooltipTrigger>
            <TooltipContent>
              {isStreaming ? "생성 중지" : "보내기"}
            </TooltipContent>
          </Tooltip>
        </div>
      </div>
    );
  }
);
