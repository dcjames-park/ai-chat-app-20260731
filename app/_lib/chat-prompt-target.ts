import type { McpPromptInfo } from "@/app/_lib/types";

export interface ChatPromptTarget {
  serverId: string;
  serverName: string;
  prompt: McpPromptInfo;
}
