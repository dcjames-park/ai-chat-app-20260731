import type { ChatMessage, ChatSession, McpImageContent } from "@/app/_lib/types";
import {
  getSupabaseBrowserClient,
  isSupabaseConfigured,
} from "@/app/_lib/supabase/client";
import type { Json } from "@/app/_lib/supabase/database.types";

export async function loadSessions(): Promise<ChatSession[]> {
  if (!isSupabaseConfigured()) return [];

  const supabase = getSupabaseBrowserClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return [];

  // 관리자 RLS가 허용하는 경우(소유자 없는 기존 세션)만 이관된다.
  const { error: claimError } = await supabase
    .from("chat_sessions")
    .update({ user_id: user.id })
    .is("user_id", null);
  if (claimError) {
    console.error("[chat-storage] claim orphans failed", claimError.message);
  }

  const { data: sessions, error: sessionError } = await supabase
    .from("chat_sessions")
    .select("id, title, updated_at")
    .order("updated_at", { ascending: false });

  if (sessionError) {
    console.error("[chat-storage] load sessions failed", sessionError.message);
    return [];
  }

  if (!sessions || sessions.length === 0) return [];

  const { data: messages, error: messageError } = await supabase
    .from("chat_messages")
    .select("id, session_id, role, content, status, created_at, images")
    .in(
      "session_id",
      sessions.map((session) => session.id)
    )
    .order("created_at", { ascending: true });

  if (messageError) {
    console.error("[chat-storage] load messages failed", messageError.message);
    return sessions.map((session) => ({
      id: session.id,
      title: session.title,
      updatedAt: session.updated_at,
      messages: [],
    }));
  }

  const messagesBySession = new Map<string, ChatMessage[]>();
  for (const row of messages ?? []) {
    const list = messagesBySession.get(row.session_id) ?? [];
    list.push(toChatMessage(row));
    messagesBySession.set(row.session_id, list);
  }

  return sessions.map((session) => ({
    id: session.id,
    title: session.title,
    updatedAt: session.updated_at,
    messages: messagesBySession.get(session.id) ?? [],
  }));
}

/**
 * 전체 세션 스냅샷을 DB에 맞춘다. 스트리밍 중에는 호출하지 않는다.
 */
export async function saveSessions(sessions: ChatSession[]): Promise<void> {
  if (!isSupabaseConfigured()) return;

  const supabase = getSupabaseBrowserClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;

  const { data: existing, error: existingError } = await supabase
    .from("chat_sessions")
    .select("id");

  if (existingError) {
    console.error("[chat-storage] list sessions failed", existingError.message);
    return;
  }

  const nextIds = new Set(sessions.map((session) => session.id));
  const removeIds = (existing ?? [])
    .map((row) => row.id)
    .filter((id) => !nextIds.has(id));

  if (removeIds.length > 0) {
    const { error } = await supabase
      .from("chat_sessions")
      .delete()
      .in("id", removeIds);
    if (error) {
      console.error("[chat-storage] delete sessions failed", error.message);
      return;
    }
  }

  if (sessions.length === 0) return;

  const { error: upsertSessionError } = await supabase
    .from("chat_sessions")
    .upsert(
      sessions.map((session) => ({
        id: session.id,
        title: session.title,
        updated_at: session.updatedAt,
        user_id: user.id,
      })),
      { onConflict: "id" }
    );

  if (upsertSessionError) {
    console.error(
      "[chat-storage] upsert sessions failed",
      upsertSessionError.message
    );
    return;
  }

  for (const session of sessions) {
    await syncSessionMessages(session);
  }
}

async function syncSessionMessages(session: ChatSession): Promise<void> {
  const supabase = getSupabaseBrowserClient();
  const persisted = session.messages.map((message) => ({
    ...message,
    status:
      message.status === "streaming" ? ("complete" as const) : message.status,
  }));

  const { data: existing, error: existingError } = await supabase
    .from("chat_messages")
    .select("id")
    .eq("session_id", session.id);

  if (existingError) {
    console.error("[chat-storage] list messages failed", existingError.message);
    return;
  }

  const nextIds = new Set(persisted.map((message) => message.id));
  const removeIds = (existing ?? [])
    .map((row) => row.id)
    .filter((id) => !nextIds.has(id));

  if (removeIds.length > 0) {
    const { error } = await supabase
      .from("chat_messages")
      .delete()
      .in("id", removeIds);
    if (error) {
      console.error("[chat-storage] delete messages failed", error.message);
      return;
    }
  }

  if (persisted.length === 0) return;

  const { error } = await supabase.from("chat_messages").upsert(
    persisted.map((message) => ({
      id: message.id,
      session_id: session.id,
      role: message.role,
      content: message.content,
      status: message.status,
      created_at: message.createdAt,
      images: toJsonImages(message.images),
    })),
    { onConflict: "id" }
  );

  if (error) {
    console.error("[chat-storage] upsert messages failed", error.message);
  }
}

function toChatMessage(row: {
  id: string;
  role: "user" | "assistant";
  content: string;
  status: "complete" | "streaming" | "error";
  created_at: string;
  images: Json | null;
}): ChatMessage {
  const images = toImages(row.images);
  return {
    id: row.id,
    role: row.role,
    content: row.content,
    status: row.status === "error" ? "error" : "complete",
    createdAt: row.created_at,
    ...(images.length > 0 ? { images } : {}),
  };
}

function toImages(value: Json | null): McpImageContent[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (typeof item !== "object" || item === null || Array.isArray(item)) {
      return [];
    }
    const { mimeType, data } = item as Record<string, unknown>;
    if (
      typeof mimeType !== "string" ||
      mimeType.length === 0 ||
      typeof data !== "string" ||
      data.length === 0
    ) {
      return [];
    }
    return [{ mimeType, data }];
  });
}

function toJsonImages(images: ChatMessage["images"]): Json | null {
  if (!images || images.length === 0) return null;
  return images.map((image) => ({
    mimeType: image.mimeType,
    data: image.data,
  }));
}
