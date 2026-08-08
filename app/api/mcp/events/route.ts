import {
  requireAuthUser,
  unauthorizedResponse,
} from "@/app/_lib/auth/session";
import {
  listMcpConnections,
  subscribeMcpConnections,
} from "@/app/_lib/mcp/session-manager";
import type { McpConnectionSnapshot } from "@/app/_lib/types";

export const runtime = "nodejs";

function encodeSnapshots(snapshots: McpConnectionSnapshot[]): string {
  return `data: ${JSON.stringify({ connections: snapshots })}\n\n`;
}

export async function GET(request: Request): Promise<Response> {
  const user = await requireAuthUser();
  if (!user) {
    return unauthorizedResponse();
  }

  const encoder = new TextEncoder();
  let unsubscribe: (() => void) | null = null;

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      let isClosed = false;

      const send = (snapshots: McpConnectionSnapshot[]) => {
        if (isClosed) return;
        try {
          controller.enqueue(encoder.encode(encodeSnapshots(snapshots)));
        } catch {
          isClosed = true;
        }
      };

      send(listMcpConnections());
      unsubscribe = subscribeMcpConnections(send);

      const onAbort = () => {
        isClosed = true;
        unsubscribe?.();
        try {
          controller.close();
        } catch {
          // 이미 닫힌 경우 무시한다.
        }
      };
      request.signal.addEventListener("abort", onAbort);
    },
    cancel() {
      unsubscribe?.();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
