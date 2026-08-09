import "server-only";

import type { ResourceMeter } from "@/app/_lib/resources/types";

interface GeminiCall {
  at: number;
  tokens: number;
}

type GlobalWithUsage = typeof globalThis & {
  __aiMemoGeminiCalls?: GeminiCall[];
};

const DAY_MS = 24 * 60 * 60 * 1000;
const MINUTE_MS = 60_000;

function getCalls(): GeminiCall[] {
  const globalStore = globalThis as GlobalWithUsage;
  globalStore.__aiMemoGeminiCalls ??= [];
  return globalStore.__aiMemoGeminiCalls;
}

function readLimit(name: string, fallback: number): number {
  const raw = process.env[name]?.trim();
  if (!raw) return fallback;
  const value = Number(raw);
  return Number.isFinite(value) && value > 0 ? value : fallback;
}

/** Gemini 호출마다 기록. 프로세스 메모리 기준(재시작 시 초기화). */
export function recordGeminiUsage(usage?: {
  promptTokens?: number;
  candidatesTokens?: number;
  totalTokens?: number;
}): void {
  const tokens =
    usage?.totalTokens ??
    (usage?.promptTokens ?? 0) + (usage?.candidatesTokens ?? 0);

  const calls = getCalls();
  const now = Date.now();
  calls.push({ at: now, tokens: Math.max(0, tokens) });

  const cutoff = now - DAY_MS;
  while (calls.length > 0 && calls[0].at < cutoff) {
    calls.shift();
  }
}

export function extractGeminiUsageMetadata(value: unknown): {
  promptTokens?: number;
  candidatesTokens?: number;
  totalTokens?: number;
} | null {
  if (typeof value !== "object" || value === null) return null;
  const meta = (value as { usageMetadata?: unknown }).usageMetadata;
  if (typeof meta !== "object" || meta === null) return null;

  const record = meta as Record<string, unknown>;
  const promptTokens = toNonNegInt(record.promptTokenCount);
  const candidatesTokens = toNonNegInt(record.candidatesTokenCount);
  const totalTokens = toNonNegInt(record.totalTokenCount);

  if (
    promptTokens === undefined &&
    candidatesTokens === undefined &&
    totalTokens === undefined
  ) {
    return null;
  }

  return { promptTokens, candidatesTokens, totalTokens };
}

export function getGeminiUsageMeters(): ResourceMeter[] {
  if (!process.env.GEMINI_API_KEY?.trim()) return [];

  const now = Date.now();
  const calls = getCalls().filter((call) => call.at >= now - DAY_MS);
  const minuteCalls = calls.filter((call) => call.at >= now - MINUTE_MS);

  const rpmLimit = readLimit("GEMINI_RPM_LIMIT", 15);
  const tpmLimit = readLimit("GEMINI_TPM_LIMIT", 1_000_000);
  const rpdLimit = readLimit("GEMINI_RPD_LIMIT", 1_500);

  const minuteTokens = minuteCalls.reduce((sum, call) => sum + call.tokens, 0);

  return [
    {
      id: "gemini-rpm",
      label: "RPM",
      used: minuteCalls.length,
      limit: rpmLimit,
      unit: "req",
    },
    {
      id: "gemini-tpm",
      label: "TPM",
      used: minuteTokens,
      limit: tpmLimit,
      unit: "tok",
    },
    {
      id: "gemini-rpd",
      label: "RPD",
      used: calls.length,
      limit: rpdLimit,
      unit: "req",
    },
  ];
}

function toNonNegInt(value: unknown): number | undefined {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
    return undefined;
  }
  return Math.floor(value);
}
