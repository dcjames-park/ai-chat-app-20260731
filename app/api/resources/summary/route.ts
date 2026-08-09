import {
  requireAuthUser,
  unauthorizedResponse,
} from "@/app/_lib/auth/session";
import { buildResourcesSummary } from "@/app/_lib/resources/summary";

export const runtime = "nodejs";

export async function GET(): Promise<Response> {
  const user = await requireAuthUser();
  if (!user) {
    return unauthorizedResponse();
  }

  try {
    const summary = await buildResourcesSummary();
    return Response.json(summary, {
      headers: {
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error(
      "[resources] summary failed",
      error instanceof Error ? error.message : "unknown"
    );
    return Response.json(
      {
        code: "RESOURCES_UNAVAILABLE",
        message: "리소스 현황을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.",
      },
      { status: 502 }
    );
  }
}
