import {
  forbiddenResponse,
  requireAdminUser,
} from "@/app/_lib/auth/session";
import { MCP_ERROR_MESSAGES, logMcpFailure, toMcpErrorCode } from "@/app/_lib/mcp/errors";
import { refreshMcpCapabilities } from "@/app/_lib/mcp/session-manager";

export const runtime = "nodejs";

export async function POST(request: Request): Promise<Response> {
  const admin = await requireAdminUser();
  if (!admin) {
    return forbiddenResponse();
  }

  let id: string;
  try {
    const body: unknown = await request.json();
    if (typeof body !== "object" || body === null) {
      throw new Error("invalid");
    }
    const rawId = (body as { id?: unknown }).id;
    if (typeof rawId !== "string" || rawId.trim().length === 0) {
      throw new Error("invalid");
    }
    id = rawId.trim();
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
    const connection = await refreshMcpCapabilities(id);
    if (!connection) {
      return Response.json(
        {
          code: "NOT_FOUND",
          message: MCP_ERROR_MESSAGES.NOT_FOUND,
        },
        { status: 404 }
      );
    }
    return Response.json({ connection });
  } catch (error) {
    const code = toMcpErrorCode(error);
    logMcpFailure(code, error);
    return Response.json(
      { code, message: MCP_ERROR_MESSAGES[code] },
      { status: 502 }
    );
  }
}
