import {
  forbiddenResponse,
  requireAdminUser,
} from "@/app/_lib/auth/session";
import { MCP_ERROR_MESSAGES, logMcpFailure, toMcpErrorCode } from "@/app/_lib/mcp/errors";
import { readMcpResource } from "@/app/_lib/mcp/session-manager";

export const runtime = "nodejs";

export async function POST(request: Request): Promise<Response> {
  const admin = await requireAdminUser();
  if (!admin) {
    return forbiddenResponse();
  }

  let serverId: string;
  let uri: string;

  try {
    const body: unknown = await request.json();
    if (typeof body !== "object" || body === null) {
      throw new Error("invalid");
    }

    const { serverId: rawServerId, uri: rawUri } = body as Record<
      string,
      unknown
    >;

    if (typeof rawServerId !== "string" || rawServerId.trim().length === 0) {
      throw new Error("invalid");
    }
    if (typeof rawUri !== "string" || rawUri.trim().length === 0) {
      throw new Error("invalid");
    }

    serverId = rawServerId.trim();
    uri = rawUri.trim();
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
    const content = await readMcpResource({ serverId, uri });
    return Response.json({ content });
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
