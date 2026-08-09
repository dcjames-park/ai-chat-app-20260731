"use client";

import {
  forwardRef,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type KeyboardEvent,
} from "react";
import { ArrowUp, ImagePlus, Square, X } from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  ChatPromptHintMenu,
  fetchPromptText,
  parseSlashQuery,
} from "@/app/_components/ChatPromptHintMenu";
import {
  ChatPromptInsertDialog,
  type ChatPromptTarget,
} from "@/app/_components/ChatPromptInsertDialog";
import {
  fileToChatAttachment,
  MAX_CHAT_ATTACHMENTS,
  type ChatAttachment,
} from "@/app/_lib/chat-attachments";
import type { McpImageContent } from "@/app/_lib/types";
import { cn } from "@/lib/utils";

interface MessageInputProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: (value: string, images?: McpImageContent[]) => void;
  isStreaming: boolean;
  onStop: () => void;
  promptHints?: ChatPromptTarget[];
}

export const MessageInput = forwardRef<HTMLTextAreaElement, MessageInputProps>(
  function MessageInput(
    { value, onChange, onSubmit, isStreaming, onStop, promptHints = [] },
    ref
  ) {
    const [isComposing, setIsComposing] = useState(false);
    const [attachments, setAttachments] = useState<ChatAttachment[]>([]);
    const [attachError, setAttachError] = useState<string | null>(null);
    const [promptError, setPromptError] = useState<string | null>(null);
    const [isPromptLoading, setIsPromptLoading] = useState(false);
    const [activeHintIndex, setActiveHintIndex] = useState(0);
    const [dialogTarget, setDialogTarget] = useState<ChatPromptTarget | null>(
      null
    );
    const fileInputRef = useRef<HTMLInputElement | null>(null);
    const canSend =
      (value.trim().length > 0 || attachments.length > 0) &&
      !isStreaming &&
      !isPromptLoading;

    const slashQuery = parseSlashQuery(value);
    const filteredHints = useMemo(() => {
      if (slashQuery === null) return [];
      const needle = slashQuery.toLowerCase();
      return promptHints
        .filter((item) => {
          const name = item.prompt.name.toLowerCase();
          const desc = item.prompt.description.toLowerCase();
          const server = item.serverName.toLowerCase();
          return (
            name.includes(needle) ||
            desc.includes(needle) ||
            server.includes(needle)
          );
        })
        .slice(0, 12);
    }, [promptHints, slashQuery]);

    const showHintMenu =
      slashQuery !== null && promptHints.length > 0 && !isStreaming;

    function handleSubmit() {
      if (!canSend) return;
      onSubmit(
        value,
        attachments.map(({ mimeType, data }) => ({ mimeType, data }))
      );
      setAttachments([]);
      setAttachError(null);
      setPromptError(null);
    }

    function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
      if (showHintMenu && filteredHints.length > 0) {
        if (event.key === "ArrowDown") {
          event.preventDefault();
          setActiveHintIndex((index) =>
            index + 1 >= filteredHints.length ? 0 : index + 1
          );
          return;
        }
        if (event.key === "ArrowUp") {
          event.preventDefault();
          setActiveHintIndex((index) =>
            index - 1 < 0 ? filteredHints.length - 1 : index - 1
          );
          return;
        }
        if (event.key === "Escape") {
          event.preventDefault();
          onChange(value.slice(1));
          return;
        }
        if (event.key === "Enter" && !event.shiftKey && !isComposing) {
          event.preventDefault();
          const selected =
            filteredHints[activeHintIndex] ?? filteredHints[0] ?? null;
          if (selected) void applyPromptHint(selected);
          return;
        }
        if (event.key === "Tab" && !event.shiftKey) {
          event.preventDefault();
          const selected =
            filteredHints[activeHintIndex] ?? filteredHints[0] ?? null;
          if (selected) void applyPromptHint(selected);
          return;
        }
      }

      if (event.key === "Enter" && !event.shiftKey && !isComposing) {
        event.preventDefault();
        handleSubmit();
      }
    }

    async function applyPromptHint(target: ChatPromptTarget) {
      setPromptError(null);
      if (target.prompt.arguments.length > 0) {
        setDialogTarget(target);
        return;
      }

      setIsPromptLoading(true);
      try {
        const text = await fetchPromptText(target);
        onChange(text);
      } catch (error) {
        setPromptError(
          error instanceof Error
            ? error.message
            : "프롬프트를 불러오지 못했어요."
        );
      } finally {
        setIsPromptLoading(false);
      }
    }

    async function handleFilesSelected(event: ChangeEvent<HTMLInputElement>) {
      const files = Array.from(event.target.files ?? []);
      event.target.value = "";
      if (files.length === 0) return;

      setAttachError(null);
      const remaining = MAX_CHAT_ATTACHMENTS - attachments.length;
      if (remaining <= 0) {
        setAttachError(
          `이미지는 최대 ${MAX_CHAT_ATTACHMENTS}장까지 첨부할 수 있어요.`
        );
        return;
      }

      const next: ChatAttachment[] = [];
      for (const file of files.slice(0, remaining)) {
        try {
          next.push(await fileToChatAttachment(file));
        } catch (error) {
          setAttachError(
            error instanceof Error
              ? error.message
              : "이미지를 첨부하지 못했어요."
          );
          break;
        }
      }

      if (next.length > 0) {
        setAttachments((prev) =>
          [...prev, ...next].slice(0, MAX_CHAT_ATTACHMENTS)
        );
      }
    }

    return (
      <div className="shrink-0 bg-gradient-to-t from-[var(--chat-canvas)] via-[var(--chat-canvas)] to-transparent px-3 pb-4 pt-2 sm:px-4">
        <div
          className="chat-composer relative mx-auto flex w-full flex-col gap-2 rounded-[1.75rem] px-3 py-2.5 sm:px-4"
          style={{ maxWidth: "var(--chat-max)" }}
        >
          {showHintMenu ? (
            <div className="absolute inset-x-3 bottom-full z-20 mb-2 sm:inset-x-4">
              <ChatPromptHintMenu
                items={filteredHints}
                activeIndex={Math.min(
                  activeHintIndex,
                  Math.max(filteredHints.length - 1, 0)
                )}
                onHover={setActiveHintIndex}
                onSelect={(item) => void applyPromptHint(item)}
              />
            </div>
          ) : null}

          {attachments.length > 0 ? (
            <div className="flex flex-wrap gap-2 px-1 pt-1">
              {attachments.map((attachment) => (
                <div
                  key={attachment.id}
                  className="relative size-16 overflow-hidden rounded-xl border border-border bg-muted"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element -- 첨부 미리보기 */}
                  <img
                    src={attachment.previewUrl}
                    alt={attachment.name}
                    className="size-full object-cover"
                  />
                  <button
                    type="button"
                    aria-label={`${attachment.name} 첨부 제거`}
                    className="absolute top-1 right-1 flex size-5 items-center justify-center rounded-full bg-background/90 text-foreground shadow"
                    onClick={() =>
                      setAttachments((prev) =>
                        prev.filter((item) => item.id !== attachment.id)
                      )
                    }
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          ) : null}

          {attachError ? (
            <p className="px-1 text-xs text-destructive">{attachError}</p>
          ) : null}
          {promptError ? (
            <p className="px-1 text-xs text-destructive">{promptError}</p>
          ) : null}
          {isPromptLoading ? (
            <p className="px-1 text-xs text-muted-foreground">
              프롬프트를 불러오는 중…
            </p>
          ) : null}

          <div className="flex items-end gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              multiple
              className="hidden"
              onChange={(event) => void handleFilesSelected(event)}
            />
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    disabled={isStreaming || isPromptLoading}
                    aria-label="이미지 첨부"
                    className="mb-0.5 size-9 shrink-0 rounded-full text-muted-foreground hover:text-foreground"
                    onClick={() => fileInputRef.current?.click()}
                  />
                }
              >
                <ImagePlus className="h-4 w-4" />
              </TooltipTrigger>
              <TooltipContent>이미지 첨부</TooltipContent>
            </Tooltip>

            <Textarea
              ref={ref}
              value={value}
              onChange={(event) => {
                onChange(event.target.value);
                setActiveHintIndex(0);
                setPromptError(null);
              }}
              onKeyDown={handleKeyDown}
              onCompositionStart={() => setIsComposing(true)}
              onCompositionEnd={() => setIsComposing(false)}
              placeholder="메시지를 입력하세요..."
              rows={1}
              className="chat-text max-h-48 min-h-11 flex-1 resize-none border-none bg-transparent px-1 py-2.5 leading-relaxed shadow-none focus-visible:ring-0"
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
        </div>
        <p className="mx-auto mt-2 text-center text-[11px] text-muted-foreground/80">
          AI는 실수할 수 있습니다. 중요한 정보는 확인해 주세요.
        </p>

        <ChatPromptInsertDialog
          open={dialogTarget !== null}
          onOpenChange={(open) => {
            if (!open) setDialogTarget(null);
          }}
          target={dialogTarget}
          onInsert={(text) => {
            onChange(text);
            setDialogTarget(null);
          }}
        />
      </div>
    );
  }
);
