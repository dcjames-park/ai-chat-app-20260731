import "server-only";

import { listMcpConnections } from "@/app/_lib/mcp/session-manager";
import { getGeminiUsageMeters } from "@/app/_lib/resources/gemini-usage";
import { buildHuggingFaceMeters } from "@/app/_lib/resources/huggingface";
import type {
  ResourceGroup,
  ResourceMeter,
  ResourcesSummary,
} from "@/app/_lib/resources/types";
import { createSupabaseServerClient } from "@/app/_lib/supabase/server";

export async function buildResourcesSummary(): Promise<ResourcesSummary> {
  const [huggingface, mcp] = await Promise.all([
    buildHuggingFaceMeters(),
    buildMcpMeters(),
  ]);

  const groups: ResourceGroup[] = [];

  const geminiMeters = getGeminiUsageMeters();
  if (geminiMeters.length > 0) {
    groups.push({ id: "gemini", title: "Gemini", meters: geminiMeters });
  }
  if (huggingface.length > 0) {
    groups.push({
      id: "huggingface",
      title: "Hugging Face",
      meters: huggingface,
    });
  }
  if (mcp.length > 0) {
    groups.push({ id: "mcp", title: "MCP", meters: mcp });
  }

  return {
    fetchedAt: new Date().toISOString(),
    groups,
  };
}

async function buildMcpMeters(): Promise<ResourceMeter[]> {
  try {
    const supabase = await createSupabaseServerClient();
    const { count } = await supabase
      .from("mcp_servers")
      .select("id", { count: "exact", head: true })
      .eq("enabled", true);

    const registered = count ?? 0;
    const connected = listMcpConnections().filter(
      (item) => item.status === "connected"
    ).length;

    if (registered <= 0 && connected <= 0) return [];

    return [
      {
        id: "mcp-servers",
        label: "서버 연결",
        used: connected,
        limit: Math.max(registered, connected),
        unit: "대",
        polarity: "availability",
      },
    ];
  } catch {
    const connections = listMcpConnections();
    if (connections.length === 0) return [];
    const connected = connections.filter(
      (item) => item.status === "connected"
    ).length;
    return [
      {
        id: "mcp-servers",
        label: "서버 연결",
        used: connected,
        limit: connections.length,
        unit: "대",
        polarity: "availability",
      },
    ];
  }
}
