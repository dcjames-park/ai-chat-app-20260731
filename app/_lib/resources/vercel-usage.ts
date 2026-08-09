import "server-only";

import type { ResourceMeter } from "@/app/_lib/resources/types";

const USAGE_URL = "https://api.vercel.com/v2/usage";
const CACHE_TTL_MS = 60_000;
const DEFAULT_INVOCATIONS_LIMIT = 1_000_000;
const DEFAULT_TRANSFER_GB_LIMIT = 100;
const BYTES_PER_GB = 1024 ** 3;

type GlobalWithVercel = typeof globalThis & {
  __aiMemoVercelMetersCache?: {
    at: number;
    meters: ResourceMeter[];
  };
};

interface UsageDay {
  function_invocation_successful_count?: unknown;
  function_invocation_error_count?: unknown;
  function_invocation_timeout_count?: unknown;
  function_invocation_throttle_count?: unknown;
  bandwidth_outgoing_bytes?: unknown;
  bandwidth_incoming_bytes?: unknown;
  breakdown?: unknown;
}

interface UsageResponse {
  data?: unknown;
}

/** Hobby 포함: /v2/usage 로 Invocations·대역폭을 집계한다. */
export async function buildVercelMeters(): Promise<ResourceMeter[]> {
  const token = readEnv("VERCEL_TOKEN") ?? readEnv("VERCEL_ACCESS_TOKEN");
  const teamId = readEnv("VERCEL_TEAM_ID");
  const teamSlug = readEnv("VERCEL_TEAM_SLUG");
  if (!token || (!teamId && !teamSlug)) return [];

  const cached = getCache();
  const now = Date.now();
  if (cached && now - cached.at < CACHE_TTL_MS) {
    return cached.meters;
  }

  try {
    const { from, to } = currentUtcMonthRange();
    const days = await fetchUsageDays({
      token,
      teamId,
      teamSlug,
      from,
      to,
    });
    if (days == null) return [];

    const projectFilter = readEnv("VERCEL_PROJECT_NAME");
    const scoped = projectFilter
      ? days.filter((day) => dayMatchesProject(day, projectFilter))
      : days;

    // 프로젝트 필터가 맞아떨어지는 날이 없으면 팀 전체로 폴백하지 않고 0으로 둔다.
    const source =
      projectFilter && scoped.length === 0 && days.length > 0 ? [] : scoped;

    const invocations = sumInvocations(source);
    const transferGb = sumOutgoingBandwidthGb(source);

    const meters: ResourceMeter[] = [
      {
        id: "vercel-invocations",
        label: "Invocations",
        used: Math.round(invocations),
        limit: readLimit("VERCEL_INVOCATIONS_LIMIT", DEFAULT_INVOCATIONS_LIMIT),
        unit: "회",
      },
      {
        id: "vercel-bandwidth",
        label: "Bandwidth",
        used: roundTo(transferGb, 2),
        limit: readLimit(
          "VERCEL_FAST_DATA_TRANSFER_GB_LIMIT",
          DEFAULT_TRANSFER_GB_LIMIT
        ),
        unit: "GB",
      },
    ];

    setCache(meters);
    return meters;
  } catch (error) {
    const message =
      error instanceof Error ? error.message.slice(0, 200) : "unknown";
    console.error("[resources/vercel] fetch failed", message);
    return [];
  }
}

async function fetchUsageDays(params: {
  token: string;
  teamId: string | null;
  teamSlug: string | null;
  from: string;
  to: string;
}): Promise<UsageDay[] | null> {
  const url = new URL(USAGE_URL);
  url.searchParams.set("type", "requests");
  url.searchParams.set("from", params.from);
  url.searchParams.set("to", params.to);
  if (params.teamId) url.searchParams.set("teamId", params.teamId);
  if (params.teamSlug) url.searchParams.set("slug", params.teamSlug);

  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${params.token}`,
      Accept: "application/json",
    },
    cache: "no-store",
    signal: AbortSignal.timeout(12_000),
  });

  if (!response.ok) {
    console.error(
      "[resources/vercel] usage status",
      response.status,
      response.status === 401 || response.status === 403
        ? "(VERCEL_TOKEN / TEAM_ID 권한을 확인하세요)"
        : ""
    );
    return null;
  }

  const body: unknown = await response.json();
  if (typeof body !== "object" || body === null) return [];
  const data = (body as UsageResponse).data;
  if (!Array.isArray(data)) return [];

  return data.flatMap((item) => {
    if (typeof item !== "object" || item === null) return [];
    return [item as UsageDay];
  });
}

function sumInvocations(days: UsageDay[]): number {
  let total = 0;
  for (const day of days) {
    total += numberOrZero(day.function_invocation_successful_count);
    total += numberOrZero(day.function_invocation_error_count);
    total += numberOrZero(day.function_invocation_timeout_count);
    total += numberOrZero(day.function_invocation_throttle_count);
  }
  return Math.max(0, total);
}

function sumOutgoingBandwidthGb(days: UsageDay[]): number {
  let bytes = 0;
  for (const day of days) {
    bytes += numberOrZero(day.bandwidth_outgoing_bytes);
  }
  return Math.max(0, bytes / BYTES_PER_GB);
}

function dayMatchesProject(day: UsageDay, projectName: string): boolean {
  const breakdown = day.breakdown;
  if (typeof breakdown !== "object" || breakdown === null) return false;
  const needle = projectName.toLowerCase();

  for (const value of Object.values(breakdown as Record<string, unknown>)) {
    if (!Array.isArray(value)) continue;
    for (const entry of value) {
      if (typeof entry !== "object" || entry === null) continue;
      const record = entry as Record<string, unknown>;
      const candidates = [record.name, record.title, record.projectName];
      if (
        candidates.some(
          (candidate) =>
            typeof candidate === "string" &&
            candidate.toLowerCase() === needle
        )
      ) {
        return true;
      }
    }
  }
  return false;
}

function currentUtcMonthRange(): { from: string; to: string } {
  const now = new Date();
  const from = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1, 0, 0, 0, 0)
  );
  return { from: from.toISOString(), to: now.toISOString() };
}

function readEnv(name: string): string | null {
  const value = process.env[name]?.trim();
  return value && value.length > 0 ? value : null;
}

function readLimit(name: string, fallback: number): number {
  const raw = process.env[name]?.trim();
  if (!raw) return fallback;
  const value = Number(raw);
  return Number.isFinite(value) && value > 0 ? value : fallback;
}

function numberOrZero(value: unknown): number {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim().length > 0) {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return 0;
}

function roundTo(value: number, digits: number): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function getCache(): GlobalWithVercel["__aiMemoVercelMetersCache"] {
  return (globalThis as GlobalWithVercel).__aiMemoVercelMetersCache;
}

function setCache(meters: ResourceMeter[]): void {
  (globalThis as GlobalWithVercel).__aiMemoVercelMetersCache = {
    at: Date.now(),
    meters,
  };
}
