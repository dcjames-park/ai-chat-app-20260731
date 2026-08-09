import "server-only";

import type { ResourceMeter } from "@/app/_lib/resources/types";

const HF_WHOAMI_URL = "https://huggingface.co/api/whoami-v2";
const HF_MODELS_URL = "https://huggingface.co/api/models?limit=1";

export function getHuggingFaceToken(): string | null {
  const token =
    process.env.HF_TOKEN?.trim() ||
    process.env.HUGGING_FACE_HUB_TOKEN?.trim() ||
    null;
  return token && token.length > 0 ? token : null;
}

/** HF Hub used/limit 미터. 토큰·헤더가 있을 때만 반환한다. */
export async function buildHuggingFaceMeters(): Promise<ResourceMeter[]> {
  const token = getHuggingFaceToken();
  if (!token) return [];

  const headers = {
    Authorization: `Bearer ${token}`,
  };

  try {
    const whoami = await fetch(HF_WHOAMI_URL, {
      headers,
      cache: "no-store",
      signal: AbortSignal.timeout(8_000),
    });

    if (!whoami.ok) return [];

    let rate = parseHfRateLimit(whoami.headers);
    if (!rate) {
      const probe = await fetch(HF_MODELS_URL, {
        headers,
        cache: "no-store",
        signal: AbortSignal.timeout(8_000),
      });
      rate = parseHfRateLimit(probe.headers);
    }

    if (!rate) return [];

    const windowLabel =
      rate.windowSeconds != null && rate.windowSeconds > 0
        ? `${Math.round(rate.windowSeconds / 60)}분`
        : "5분";

    return [
      {
        id: "hf-hub-api",
        label: `Hub API · ${windowLabel}`,
        used: rate.used,
        limit: rate.limit,
        unit: "req",
      },
    ];
  } catch {
    return [];
  }
}

/**
 * HF IETF RateLimit 헤더.
 * RateLimit: `"api";r=489;t=189`
 * RateLimit-Policy: `"fixed window";"api";q=500;w=300`
 */
export function parseHfRateLimit(headers: Headers): {
  used: number;
  limit: number;
  windowSeconds: number | null;
} | null {
  const rateLimit = headers.get("ratelimit");
  const policy = headers.get("ratelimit-policy");
  if (!rateLimit) return null;

  const remainingMatch = /;\s*r\s*=\s*(\d+)/i.exec(rateLimit);
  if (!remainingMatch) return null;
  const remaining = Number(remainingMatch[1]);
  if (!Number.isFinite(remaining) || remaining < 0) return null;

  let limit: number | null = null;
  let windowSeconds: number | null = null;

  if (policy) {
    const quotaMatch = /;\s*q\s*=\s*(\d+)/i.exec(policy);
    const windowMatch = /;\s*w\s*=\s*(\d+)/i.exec(policy);
    if (quotaMatch) {
      const quota = Number(quotaMatch[1]);
      if (Number.isFinite(quota) && quota > 0) limit = quota;
    }
    if (windowMatch) {
      const window = Number(windowMatch[1]);
      if (Number.isFinite(window) && window > 0) windowSeconds = window;
    }
  }

  if (limit == null) {
    const xLimit = Number(headers.get("x-ratelimit-limit"));
    if (Number.isFinite(xLimit) && xLimit > 0) limit = xLimit;
  }

  if (limit == null || limit <= 0) return null;

  return {
    used: Math.max(0, limit - remaining),
    limit,
    windowSeconds,
  };
}
