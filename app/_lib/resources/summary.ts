import "server-only";

import { listMcpConnections } from "@/app/_lib/mcp/session-manager";
import { getGeminiUsageMeters } from "@/app/_lib/resources/gemini-usage";
import { buildHuggingFaceMeters } from "@/app/_lib/resources/huggingface";
import type {
  ResourceGroup,
  ResourceMeter,
  ResourcesSummary,
} from "@/app/_lib/resources/types";
import { buildVercelMeters } from "@/app/_lib/resources/vercel-usage";
import { createSupabaseServerClient } from "@/app/_lib/supabase/server";

export async function buildResourcesSummary(): Promise<ResourcesSummary> {
  const [huggingface, mcp, vercel] = await Promise.all([
    settleMeters(buildHuggingFaceMeters),
    settleMeters(buildMcpMeters),
    settleMeters(buildVercelMeters),
  ]);

  const groups: ResourceGroup[] = [];

  try {
    const geminiMeters = getGeminiUsageMeters();
    if (geminiMeters.length > 0) {
      groups.push({ id: "gemini", title: "Gemini", meters: geminiMeters });
    }
  } catch (error) {
    console.error(
      "[resources] gemini meters failed",
      error instanceof Error ? error.message.slice(0, 200) : "unknown"
    );
  }

  if (huggingface.length > 0) {
    groups.push({
      id: "huggingface",
      title: "Hugging Face",
      meters: huggingface,
    });
  }
  if (vercel.length > 0) {
    groups.push({ id: "vercel", title: "Vercel", meters: vercel });
  }
  if (mcp.length > 0) {
    groups.push({ id: "mcp", title: "MCP", meters: mcp });
  }

  return {
    fetchedAt: new Date().toISOString(),
    groups,
  };
}

async function settleMeters(
  loader: () => Promise<ResourceMeter[]>
): Promise<ResourceMeter[]> {
  try {
    return await loader();
  } catch (error) {
    console.error(
      "[resources] meter loader failed",
      error instanceof Error ? error.message.slice(0, 200) : "unknown"
    );
    return [];
  }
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
