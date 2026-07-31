import "server-only";

import type { FunctionDeclaration } from "@google/genai";
import { localizeImageGenerationArgs } from "@/app/_lib/mcp/localize-image-args";
import {
  callMcpTool,
  listMcpConnections,
} from "@/app/_lib/mcp/session-manager";
import type { McpToolCallResult, McpToolInfo } from "@/app/_lib/types";

export interface McpChatToolRef {
  functionName: string;
  serverId: string;
  serverName: string;
  toolName: string;
  description: string;
}

export interface McpChatToolRegistry {
  declarations: FunctionDeclaration[];
  refs: Map<string, McpChatToolRef>;
}

const MAX_RESULT_CHARS = 6000;
/** 선언이 너무 많으면 첫 LLM 호출이 수십 분 대기하거나 실패할 수 있다. */
const MAX_CHAT_TOOLS = 40;

export function buildMcpChatToolRegistry(): McpChatToolRegistry {
  const refs = new Map<string, McpChatToolRef>();
  const declarations: FunctionDeclaration[] = [];
  const usedNames = new Set<string>();

  for (const connection of listMcpConnections()) {
    if (connection.status !== "connected") continue;

    for (const tool of connection.tools) {
      if (declarations.length >= MAX_CHAT_TOOLS) break;

      const functionName = uniqueFunctionName(
        connection.id,
        tool.name,
        usedNames
      );
      usedNames.add(functionName);
      refs.set(functionName, {
        functionName,
        serverId: connection.id,
        serverName: connection.name,
        toolName: tool.name,
        description: tool.description,
      });
      declarations.push(
        toFunctionDeclaration(functionName, tool, connection.name)
      );
    }
    if (declarations.length >= MAX_CHAT_TOOLS) break;
  }

  return { declarations, refs };
}

export async function executeMcpChatTool(
  registry: McpChatToolRegistry,
  functionName: string,
  args: Record<string, unknown>
): Promise<{
  ref: McpChatToolRef;
  result: McpToolCallResult;
  response: Record<string, unknown>;
}> {
  const ref = registry.refs.get(functionName);
  if (!ref) {
    return {
      ref: {
        functionName,
        serverId: "",
        serverName: "unknown",
        toolName: functionName,
        description: "",
      },
      result: {
        isError: true,
        text: "알 수 없는 도구입니다.",
        images: [],
      },
      response: { error: "Unknown tool" },
    };
  }

  const localized = await localizeImageGenerationArgs(ref.toolName, args);
  const result = await callMcpTool({
    serverId: ref.serverId,
    toolName: ref.toolName,
    arguments: localized.arguments,
  });

  const text = truncate(result.text, MAX_RESULT_CHARS);
  const response: Record<string, unknown> = result.isError
    ? { error: text || "Tool failed" }
    : { output: text || "(empty)" };

  if (localized.translatedKeys.length > 0) {
    response.translatedKeys = localized.translatedKeys;
  }

  return { ref, result, response };
}

function toFunctionDeclaration(
  functionName: string,
  tool: McpToolInfo,
  serverName: string
): FunctionDeclaration {
  const properties: Record<string, unknown> = {};
  const required: string[] = [];

  for (const property of tool.properties) {
    properties[property.name] = {
      type: mapJsonSchemaType(property.type),
      description: property.description || property.name,
    };
    if (property.required) required.push(property.name);
  }

  const description = tool.description
    ? `[MCP:${serverName}] ${tool.description}`
    : `[MCP:${serverName}] ${tool.name}`;

  return {
    name: functionName,
    description,
    parametersJsonSchema: {
      type: "object",
      properties,
      ...(required.length > 0 ? { required } : {}),
    },
  };
}

function mapJsonSchemaType(type: string): string {
  switch (type) {
    case "number":
    case "integer":
    case "boolean":
    case "array":
    case "object":
      return type;
    default:
      return "string";
  }
}

function uniqueFunctionName(
  serverId: string,
  toolName: string,
  used: Set<string>
): string {
  const base = sanitizeName(`mcp_${shortId(serverId)}_${toolName}`);
  if (!used.has(base) && base.length <= 128) return base;

  let index = 2;
  while (index < 1000) {
    const suffix = `_${index}`;
    const clipped = `${base.slice(0, Math.max(1, 128 - suffix.length))}${suffix}`;
    if (!used.has(clipped)) return clipped;
    index += 1;
  }
  return `mcp_tool_${Date.now()}`;
}

function shortId(serverId: string): string {
  const parts = serverId.split("-");
  return parts[parts.length - 1] || serverId.slice(-8);
}

function sanitizeName(value: string): string {
  const cleaned = value.replace(/[^a-zA-Z0-9_.:-]/g, "_");
  if (/^[a-zA-Z_]/.test(cleaned)) return cleaned.slice(0, 128);
  return `_${cleaned}`.slice(0, 128);
}

function truncate(text: string, max: number): string {
  if (text.length <= max) return text;
  return `${text.slice(0, max)}\n…(생략)`;
}
