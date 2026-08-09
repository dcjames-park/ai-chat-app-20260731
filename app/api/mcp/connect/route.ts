import {
  requireAuthUser,
  unauthorizedResponse,
} from "@/app/_lib/auth/session";
import { MCP_ERROR_MESSAGES, logMcpFailure, toMcpErrorCode } from "@/app/_lib/mcp/errors";
import { parseMcpServer } from "@/app/_lib/mcp/parse-server";
import { connectMcpServer } from "@/app/_lib/mcp/session-manager";

export const runtime = "nodejs";

export async function POST(request: Request): Promise<Response> {
  const user = await requireAuthUser();
  if (!user) {
    return unauthorizedResponse();
  }

  let server;
  try {
    server = parseMcpServer(await request.json());
  } catch {
    return Response.json(
      {
        code: "INVALID_REQUEST",
        message: MCP_ERROR_MESSAGES.INVALID_REQUEST,
      },
      { status: 400 }
    );
  }

  if (!server.enabled) {
    return Response.json(
      {
        code: "INVALID_REQUEST",
        message: "사용이 꺼진 서버는 연결할 수 없어요. 먼저 사용해 주세요.",
      },
      { status: 400 }
    );
  }

  try {
    const connection = await connectMcpServer(server);
    return Response.json({ connection });
  } catch (error) {
    const code = toMcpErrorCode(error);
    logMcpFailure(code, error);
    return Response.json(
      { code, message: MCP_ERROR_MESSAGES[code] },
      { status: code === "AUTH" ? 401 : 502 }
    );
  }
}
