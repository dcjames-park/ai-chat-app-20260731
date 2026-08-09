"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import type {
  ChatMessage,
  ChatNotice,
  ChatSession,
  ChatToolCall,
  McpImageContent,
  MessageRole,
  MessageStatus,
} from "@/app/_lib/types";
import { plainAssistantText } from "@/app/_lib/chat-message-parts";
import { loadSessions, saveSessions } from "@/app/_lib/chat-storage";
import { readSseEvents } from "@/app/_lib/sse";

const NEW_CHAT_TITLE = "새 채팅";
const IMAGE_CHAT_TITLE = "이미지 질문";
const TITLE_MAX_LENGTH = 24;
const EMPTY_SESSIONS: ChatSession[] = [];
const NETWORK_ERROR_MESSAGE =
  "연결에 문제가 있어요. 잠시 후 다시 시도해 주세요.";
const STOPPED_MESSAGE = "응답 생성을 중단했어요.";

function createId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function createSession(): ChatSession {
  return {
    id: createId("session"),
    title: NEW_CHAT_TITLE,
    updatedAt: new Date().toISOString(),
    messages: [],
  };
}

function createMessage(
  role: MessageRole,
  content: string,
  status: MessageStatus,
  images?: McpImageContent[]
): ChatMessage {
  return {
    id: createId("msg"),
    role,
    content,
    status,
    createdAt: new Date().toISOString(),
    ...(images && images.length > 0 ? { images } : {}),
  };
}

/** 빈 응답이나 실패한 응답은 모델 히스토리로 보내지 않는다. */
function isSendable(message: ChatMessage): boolean {
  if (message.status === "error") return false;
  if (message.content.trim().length > 0) return true;
  return (message.images?.length ?? 0) > 0;
}

function subscribeToNothing(): () => void {
  return () => {};
}

async function readErrorMessage(response: Response): Promise<string> {
  try {
    const body: unknown = await response.json();
    if (
      typeof body === "object" &&
      body !== null &&
      typeof (body as { message?: unknown }).message === "string"
    ) {
      return (body as { message: string }).message;
    }
  } catch {
    // 아래 기본 문구로 대체
  }
  return NETWORK_ERROR_MESSAGE;
}

/** data URL 이미지는 히스토리 한도를 쉽게 넘기므로 모델에는 요약만 보낸다. */
function sanitizeHistoryContent(content: string): string {
  return plainAssistantText(content).replace(
    /!\[[^\]]*\]\(data:[^)]+\)/g,
    "![이미지](omitted)"
  );
}

function upsertToolCall(
  calls: ChatToolCall[],
  label: string,
  status: ChatToolCall["status"]
): ChatToolCall[] {
  const index = calls.findIndex((call) => call.label === label);
  if (index < 0) {
    return [...calls, { id: createId("tool"), label, status }];
  }
  return calls.map((call, callIndex) =>
    callIndex === index ? { ...call, status } : call
  );
}

export function useChat() {
  // 서버 HTML에는 저장된 대화가 없으므로, 하이드레이션 이후에만 복원한 값을 노출한다.
  const isHydrated = useSyncExternalStore(
    subscribeToNothing,
    () => true,
    () => false
  );
  const [sessions, setSessions] = useState<ChatSession[]>(EMPTY_SESSIONS);
  const [isLoaded, setIsLoaded] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [streamingMessageId, setStreamingMessageId] = useState<string | null>(
    null
  );
  const abortRef = useRef<AbortController | null>(null);
  const skipNextSaveRef = useRef(true);

  useEffect(() => () => abortRef.current?.abort(), []);

  useEffect(() => {
    if (!isHydrated) return;
    let cancelled = false;

    void (async () => {
      const stored = await loadSessions();
      if (cancelled) return;
      setSessions(stored.length > 0 ? stored : [createSession()]);
      skipNextSaveRef.current = stored.length > 0;
      setIsLoaded(true);
    })();

    return () => {
      cancelled = true;
    };
  }, [isHydrated]);

  useEffect(() => {
    // 스트리밍 중·최초 로드 직후에는 쓰지 않는다.
    if (!isLoaded || streamingMessageId !== null) return;
    if (skipNextSaveRef.current) {
      skipNextSaveRef.current = false;
      return;
    }
    void saveSessions(sessions);
  }, [sessions, streamingMessageId, isLoaded]);

  const ready = isHydrated && isLoaded;
  const activeId = selectedId ?? sessions[0]?.id ?? null;
  const activeSession = useMemo(
    () => sessions.find((session) => session.id === activeId) ?? null,
    [sessions, activeId]
  );

  const updateMessage = useCallback(
    (sessionId: string, messageId: string, patch: Partial<ChatMessage>) => {
      setSessions((prev) =>
        prev.map((session) =>
          session.id === sessionId
            ? {
                ...session,
                messages: session.messages.map((message) =>
                  message.id === messageId ? { ...message, ...patch } : message
                ),
              }
            : session
        )
      );
    },
    []
  );

  const runStream = useCallback(
    async (
      sessionId: string,
      assistantMessageId: string,
      history: ChatMessage[]
    ) => {
      const controller = new AbortController();
      abortRef.current = controller;
      let accumulated = "";
      let toolCalls: ChatToolCall[] = [];
      let notices: ChatNotice[] = [];
      const images: NonNullable<ChatMessage["images"]> = [];
      const imageDrafts = new Map<string, { mimeType: string; data: string }>();

      function patchAssistant(extra?: Partial<ChatMessage>) {
        updateMessage(sessionId, assistantMessageId, {
          content: accumulated,
          ...(toolCalls.length > 0 ? { toolCalls: [...toolCalls] } : {}),
          ...(notices.length > 0 ? { notices: [...notices] } : {}),
          ...(images.length > 0 ? { images: [...images] } : {}),
          ...extra,
        });
      }

      try {
        const response = await fetch("/api/chat/stream", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            messages: history.map(({ role, content, images }) => ({
              role,
              content: sanitizeHistoryContent(content),
              ...(role === "user" && images && images.length > 0
                ? { images }
                : {}),
            })),
          }),
          signal: controller.signal,
        });

        if (!response.ok || !response.body) {
          updateMessage(sessionId, assistantMessageId, {
            status: "error",
            content: await readErrorMessage(response),
          });
          return;
        }

        for await (const event of readSseEvents(response.body)) {
          if (event.type === "delta") {
            accumulated += event.text;
            patchAssistant();
            continue;
          }

          if (event.type === "tool") {
            const label = event.serverName
              ? `${event.serverName}.${event.name}`
              : event.name;
            const status =
              event.phase === "start"
                ? "running"
                : event.isError
                  ? "error"
                  : "done";
            toolCalls = upsertToolCall(toolCalls, label, status);
            patchAssistant();
            continue;
          }

          if (event.type === "notice") {
            notices = [
              ...notices,
              {
                id: createId("notice"),
                level: event.level,
                message: event.message,
              },
            ];
            patchAssistant();
            continue;
          }

          if (event.type === "image") {
            images.push({ mimeType: event.mimeType, data: event.data });
            patchAssistant();
            continue;
          }

          if (event.type === "image_start") {
            imageDrafts.set(event.id, { mimeType: event.mimeType, data: "" });
            continue;
          }

          if (event.type === "image_chunk") {
            const draft = imageDrafts.get(event.id);
            if (draft) {
              draft.data += event.data;
            }
            continue;
          }

          if (event.type === "image_end") {
            const draft = imageDrafts.get(event.id);
            imageDrafts.delete(event.id);
            if (draft?.data && draft.mimeType) {
              images.push({
                mimeType: draft.mimeType,
                data: draft.data,
              });
              patchAssistant();
            }
            continue;
          }

          if (event.type === "error") {
            patchAssistant({
              status: "error",
              content: event.message,
            });
            return;
          }

          patchAssistant({ status: "complete" });
          return;
        }

        if (
          accumulated.length > 0 ||
          images.length > 0 ||
          toolCalls.length > 0 ||
          notices.length > 0
        ) {
          patchAssistant({ status: "complete" });
        } else {
          updateMessage(sessionId, assistantMessageId, {
            status: "error",
            content: NETWORK_ERROR_MESSAGE,
          });
        }
      } catch {
        if (controller.signal.aborted) {
          patchAssistant({
            status: "complete",
            content: accumulated.length > 0 ? accumulated : STOPPED_MESSAGE,
          });
        } else {
          updateMessage(sessionId, assistantMessageId, {
            status: "error",
            content: NETWORK_ERROR_MESSAGE,
          });
        }
      } finally {
        abortRef.current = null;
        setStreamingMessageId(null);
      }
    },
    [updateMessage]
  );

  const stopStreaming = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
  }, []);

  const createChat = useCallback(() => {
    stopStreaming();
    const session = createSession();
    setSessions((prev) => [session, ...prev]);
    setSelectedId(session.id);
  }, [stopStreaming]);

  const selectChat = useCallback(
    (id: string) => {
      stopStreaming();
      setSelectedId(id);
    },
    [stopStreaming]
  );

  const deleteChat = useCallback(
    (id: string) => {
      if (id === activeId) {
        stopStreaming();
        // 선택을 비우면 남은 첫 세션으로 넘어간다.
        setSelectedId(null);
      }
      setSessions((prev) => prev.filter((session) => session.id !== id));
    },
    [activeId, stopStreaming]
  );

  const renameChat = useCallback((id: string, title: string) => {
    setSessions((prev) =>
      prev.map((session) =>
        session.id === id ? { ...session, title } : session
      )
    );
  }, []);

  const sendMessage = useCallback(
    (content: string, images?: McpImageContent[]) => {
      const trimmed = content.trim();
      const attachmentImages = images?.slice(0, 3) ?? [];
      if (
        (!trimmed && attachmentImages.length === 0) ||
        !activeSession ||
        streamingMessageId !== null
      ) {
        return;
      }

      const sessionId = activeSession.id;
      const isFirstMessage = activeSession.messages.length === 0;
      const userMessage = createMessage(
        "user",
        trimmed,
        "complete",
        attachmentImages
      );
      const assistantMessage = createMessage("assistant", "", "streaming");
      const history = [...activeSession.messages.filter(isSendable), userMessage];
      const titleSource =
        trimmed.length > 0
          ? trimmed.slice(0, TITLE_MAX_LENGTH)
          : IMAGE_CHAT_TITLE;

      setSessions((prev) =>
        prev.map((session) =>
          session.id === sessionId
            ? {
                ...session,
                title: isFirstMessage ? titleSource : session.title,
                updatedAt: new Date().toISOString(),
                messages: [...session.messages, userMessage, assistantMessage],
              }
            : session
        )
      );
      setStreamingMessageId(assistantMessage.id);

      void runStream(sessionId, assistantMessage.id, history);
    },
    [activeSession, streamingMessageId, runStream]
  );

  const retryMessage = useCallback(
    (messageId: string) => {
      if (!activeSession || streamingMessageId !== null) return;

      const index = activeSession.messages.findIndex(
        (message) => message.id === messageId
      );
      if (index < 0) return;

      const history = activeSession.messages.slice(0, index).filter(isSendable);
      if (history.length === 0 || history[history.length - 1].role !== "user") {
        return;
      }

      const sessionId = activeSession.id;
      const assistantMessage = createMessage("assistant", "", "streaming");

      setSessions((prev) =>
        prev.map((session) =>
          session.id === sessionId
            ? {
                ...session,
                updatedAt: new Date().toISOString(),
                messages: [
                  ...session.messages.slice(0, index),
                  assistantMessage,
                ],
              }
            : session
        )
      );
      setStreamingMessageId(assistantMessage.id);

      void runStream(sessionId, assistantMessage.id, history);
    },
    [activeSession, streamingMessageId, runStream]
  );

  const continueMessage = useCallback(() => {
    sendMessage("이전 답변에 이어서 계속 작성해 줘.");
  }, [sendMessage]);

  return {
    sessions: ready ? sessions : EMPTY_SESSIONS,
    activeSession: ready ? activeSession : null,
    activeId: ready ? activeId : null,
    isHydrated: ready,
    isStreaming: streamingMessageId !== null,
    createChat,
    selectChat,
    deleteChat,
    renameChat,
    sendMessage,
    stopStreaming,
    retryMessage,
    continueMessage,
  };
}
