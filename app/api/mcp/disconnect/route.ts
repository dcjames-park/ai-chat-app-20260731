import {
  forbiddenResponse,
  requireAdminUser,
} from "@/app/_lib/auth/session";
import { MCP_ERROR_MESSAGES } from "@/app/_lib/mcp/errors";
import { disconnectMcpServer } from "@/app/_lib/mcp/session-manager";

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

  await disconnectMcpServer(id);
  return Response.json({ ok: true, id });
}
