import "server-only";

import { Type, type FunctionDeclaration, type Schema } from "@google/genai";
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
  /** Gemini에 보낸 인자명 → MCP 원본 인자명 */
  argNameMap: Record<string, string>;
}

export interface McpChatToolRegistry {
  declarations: FunctionDeclaration[];
  refs: Map<string, McpChatToolRef>;
}

const MAX_RESULT_CHARS = 6000;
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

      const { declaration, argNameMap } = toFunctionDeclaration(
        functionName,
        tool,
        connection.name
      );

      refs.set(functionName, {
        functionName,
        serverId: connection.id,
        serverName: connection.name,
        toolName: tool.name,
        description: tool.description,
        argNameMap,
      });
      declarations.push(declaration);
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
        argNameMap: {},
      },
      result: {
        isError: true,
        text: "알 수 없는 도구입니다.",
        images: [],
      },
      response: { error: "Unknown tool" },
    };
  }

  const mappedArgs = mapArgNames(args, ref.argNameMap);
  const localized = await localizeImageGenerationArgs(ref.toolName, mappedArgs);
  const result = await callMcpTool({
    serverId: ref.serverId,
    toolName: ref.toolName,
    arguments: localized.arguments,
  });

  const text = truncate(result.text, MAX_RESULT_CHARS);
  const imageCount = result.images.length;
  const response: Record<string, unknown> = result.isError
    ? { error: text || "Tool failed" }
    : {
        output:
          text ||
          (imageCount > 0
            ? "이미지가 생성되어 채팅 화면에 표시되었습니다."
            : "(empty)"),
      };

  if (imageCount > 0) {
    response.imageCount = imageCount;
    response.displayedInChat = true;
    response.uiNote =
      "이미지는 채팅 UI에 이미 표시됩니다. 외부 AI에 프롬프트를 넣으라고 안내하지 말고, 생성된 이미지를 짧게 설명하세요.";
  } else if (!result.isError) {
    response.imageCount = 0;
    response.displayedInChat = false;
    response.uiNote =
      "표시 가능한 이미지가 도구 결과에 없습니다. 이미지가 보인다고 말하지 말고, 외부 이미지 AI에 프롬프트를 넣으라고 안내하지 마세요. 도구 출력만 짧게 요약하세요.";
  }

  if (localized.translatedKeys.length > 0) {
    response.translatedKeys = localized.translatedKeys;
  }

  return { ref, result, response };
}

function toFunctionDeclaration(
  functionName: string,
  tool: McpToolInfo,
  serverName: string
): { declaration: FunctionDeclaration; argNameMap: Record<string, string> } {
  const properties: Record<string, Schema> = {};
  const required: string[] = [];
  const argNameMap: Record<string, string> = {};
  const usedParamNames = new Set<string>();

  for (const property of tool.properties) {
    const paramName = uniqueParamName(property.name, usedParamNames);
    usedParamNames.add(paramName);
    argNameMap[paramName] = property.name;

    properties[paramName] = {
      type: mapSchemaType(property.type),
      description: property.description || property.name,
    };
    if (property.required) required.push(paramName);
  }

  const description = tool.description
    ? `[MCP:${serverName}] ${tool.description}`
    : `[MCP:${serverName}] ${tool.name}`;

  return {
    argNameMap,
    declaration: {
      name: functionName,
      description,
      parameters: {
        type: Type.OBJECT,
        properties,
        ...(required.length > 0 ? { required } : {}),
      },
    },
  };
}

function mapArgNames(
  args: Record<string, unknown>,
  argNameMap: Record<string, string>
): Record<string, unknown> {
  const mapped: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(args)) {
    mapped[argNameMap[key] ?? key] = value;
  }
  return mapped;
}

function mapSchemaType(type: string): Type {
  switch (type) {
    case "number":
      return Type.NUMBER;
    case "integer":
      return Type.INTEGER;
    case "boolean":
      return Type.BOOLEAN;
    case "array":
      return Type.ARRAY;
    case "object":
      return Type.OBJECT;
    default:
      return Type.STRING;
  }
}

function uniqueFunctionName(
  serverId: string,
  toolName: string,
  used: Set<string>
): string {
  const base = sanitizeIdentifier(`mcp_${shortId(serverId)}_${toolName}`);
  if (!used.has(base) && base.length <= 64) return base;

  let index = 2;
  while (index < 1000) {
    const suffix = `_${index}`;
    const clipped = `${base.slice(0, Math.max(1, 64 - suffix.length))}${suffix}`;
    if (!used.has(clipped)) return clipped;
    index += 1;
  }
  return `mcp_tool_${Date.now()}`;
}

function uniqueParamName(name: string, used: Set<string>): string {
  const base = sanitizeIdentifier(name) || "arg";
  if (!used.has(base)) return base.slice(0, 64);

  let index = 2;
  while (index < 1000) {
    const suffix = `_${index}`;
    const clipped = `${base.slice(0, Math.max(1, 64 - suffix.length))}${suffix}`;
    if (!used.has(clipped)) return clipped;
    index += 1;
  }
  return `arg_${Date.now()}`;
}

function shortId(serverId: string): string {
  const parts = serverId.split("-");
  return parts[parts.length - 1] || serverId.slice(-8);
}

/** Gemini function/parameter 이름은 영숫자와 underscore만 허용하는 편이 안전하다. */
function sanitizeIdentifier(value: string): string {
  const cleaned = value.replace(/[^a-zA-Z0-9_]/g, "_").replace(/_+/g, "_");
  const trimmed = cleaned.replace(/^_+|_+$/g, "");
  if (!trimmed) return "x";
  if (/^[a-zA-Z_]/.test(trimmed)) return trimmed.slice(0, 64);
  return `x_${trimmed}`.slice(0, 64);
}

function truncate(text: string, max: number): string {
  if (text.length <= max) return text;
  return `${text.slice(0, max)}\n…(생략)`;
}
