import type { McpServer } from "@/app/_lib/types";
import { mapMcpServerRow } from "@/app/_lib/mcp/map-server-row";
import {
  getSupabaseBrowserClient,
  isSupabaseConfigured,
} from "@/app/_lib/supabase/client";
import type { Json } from "@/app/_lib/supabase/database.types";

export async function loadMcpServers(): Promise<McpServer[]> {
  if (!isSupabaseConfigured()) return [];

  const supabase = getSupabaseBrowserClient();
  const { data, error } = await supabase
    .from("mcp_servers")
    .select("id, name, transport, enabled, http, stdio, created_at, updated_at")
    .order("created_at", { ascending: true });

  if (error) {
    console.error("[mcp-storage] load failed", error.message);
    return [];
  }

  return (data ?? []).map(mapMcpServerRow);
}

export async function saveMcpServers(servers: McpServer[]): Promise<void> {
  if (!isSupabaseConfigured()) return;

  const supabase = getSupabaseBrowserClient();
  const { data: existing, error: existingError } = await supabase
    .from("mcp_servers")
    .select("id");

  if (existingError) {
    console.error("[mcp-storage] list failed", existingError.message);
    return;
  }

  const nextIds = new Set(servers.map((server) => server.id));
  const removeIds = (existing ?? [])
    .map((row) => row.id)
    .filter((id) => !nextIds.has(id));

  if (removeIds.length > 0) {
    const { error } = await supabase
      .from("mcp_servers")
      .delete()
      .in("id", removeIds);
    if (error) {
      console.error("[mcp-storage] delete failed", error.message);
      return;
    }
  }

  if (servers.length === 0) return;

  const { error } = await supabase.from("mcp_servers").upsert(
    servers.map((server) => ({
      id: server.id,
      name: server.name,
      transport: server.transport,
      enabled: server.enabled,
      http: (server.http ?? null) as Json | null,
      stdio: (server.stdio ?? null) as Json | null,
      created_at: server.createdAt,
      updated_at: server.updatedAt,
    })),
    { onConflict: "id" }
  );

  if (error) {
    console.error("[mcp-storage] upsert failed", error.message);
  }
}
