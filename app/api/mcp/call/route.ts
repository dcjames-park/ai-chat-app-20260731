import {
  forbiddenResponse,
  requireAdminUser,
} from "@/app/_lib/auth/session";
import { LlmConfigError } from "@/app/_lib/llm/gemini";
import { MCP_ERROR_MESSAGES, logMcpFailure, toMcpErrorCode } from "@/app/_lib/mcp/errors";
import { localizeImageGenerationArgs } from "@/app/_lib/mcp/localize-image-args";
import { callMcpTool } from "@/app/_lib/mcp/session-manager";

export const runtime = "nodejs";

export async function POST(request: Request): Promise<Response> {
  const admin = await requireAdminUser();
  if (!admin) {
    return forbiddenResponse();
  }

  let serverId: string;
  let toolName: string;
  let args: Record<string, unknown>;

  try {
    const body: unknown = await request.json();
    if (typeof body !== "object" || body === null) {
      throw new Error("invalid");
    }

    const {
      serverId: rawServerId,
      toolName: rawToolName,
      arguments: rawArguments,
    } = body as Record<string, unknown>;

    if (typeof rawServerId !== "string" || rawServerId.trim().length === 0) {
      throw new Error("invalid");
    }
    if (typeof rawToolName !== "string" || rawToolName.trim().length === 0) {
      throw new Error("invalid");
    }
    if (
      rawArguments !== undefined &&
      (typeof rawArguments !== "object" ||
        rawArguments === null ||
        Array.isArray(rawArguments))
    ) {
      throw new Error("invalid");
    }

    serverId = rawServerId.trim();
    toolName = rawToolName.trim();
    args = (rawArguments as Record<string, unknown> | undefined) ?? {};
  } catch {
    return Response.json(
      {
        code: "INVALID_REQUEST",
        message: MCP_ERROR_MESSAGES.INVALID_REQUEST,
      },
      { status: 400 }
    );
  }

  try {
    const localized = await localizeImageGenerationArgs(toolName, args);
    const result = await callMcpTool({
      serverId,
      toolName,
      arguments: localized.arguments,
    });
    return Response.json({
      result,
      arguments: localized.arguments,
      translatedKeys: localized.translatedKeys,
    });
  } catch (error) {
    if (error instanceof LlmConfigError) {
      return Response.json(
        {
          code: "AUTH",
          message:
            "이미지 프롬프트 번역에 필요한 LLM 설정이 없어요. 환경 변수를 확인해 주세요.",
        },
        { status: 503 }
      );
    }

    const code = toMcpErrorCode(error);
    logMcpFailure(code, error);
    const status =
      code === "NOT_FOUND" ? 404 : code === "INVALID_REQUEST" ? 400 : 502;
    return Response.json(
      { code, message: MCP_ERROR_MESSAGES[code] },
      { status }
    );
  }
}
