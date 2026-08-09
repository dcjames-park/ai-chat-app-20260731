import {
  requireAuthUser,
  unauthorizedResponse,
} from "@/app/_lib/auth/session";
import { MCP_ERROR_MESSAGES, logMcpFailure, toMcpErrorCode } from "@/app/_lib/mcp/errors";
import { getMcpPrompt } from "@/app/_lib/mcp/session-manager";

export const runtime = "nodejs";

export async function POST(request: Request): Promise<Response> {
  const user = await requireAuthUser();
  if (!user) {
    return unauthorizedResponse();
  }

  let serverId: string;
  let promptName: string;
  let args: Record<string, string>;

  try {
    const body: unknown = await request.json();
    if (typeof body !== "object" || body === null) {
      throw new Error("invalid");
    }

    const {
      serverId: rawServerId,
      promptName: rawPromptName,
      arguments: rawArguments,
    } = body as Record<string, unknown>;

    if (typeof rawServerId !== "string" || rawServerId.trim().length === 0) {
      throw new Error("invalid");
    }
    if (typeof rawPromptName !== "string" || rawPromptName.trim().length === 0) {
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
    promptName = rawPromptName.trim();
    args = toStringRecord(rawArguments);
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
    const result = await getMcpPrompt({ serverId, promptName, arguments: args });
    return Response.json({ result });
  } catch (error) {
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

function toStringRecord(value: unknown): Record<string, string> {
  if (typeof value !== "object" || value === null) return {};

  const result: Record<string, string> = {};
  for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
    if (typeof entry === "string") result[key] = entry;
  }
  return result;
}
