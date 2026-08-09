"use client";

import { useEffect, useState } from "react";
import { LoaderCircle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import type {
  ResourceGroup,
  ResourceMeter,
  ResourcesSummary,
} from "@/app/_lib/resources/types";
import { cn } from "@/lib/utils";

export function SidebarResourcesPanel() {
  const [summary, setSummary] = useState<ResourcesSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    let cancelled = false;

    void (async () => {
      try {
        const response = await fetch("/api/resources/summary", {
          cache: "no-store",
        });
        if (cancelled) return;

        if (!response.ok) {
          setError(await readErrorMessage(response));
          setSummary(null);
          return;
        }

        const body: unknown = await response.json();
        if (cancelled) return;

        if (!isResourcesSummary(body)) {
          setError("리소스 응답 형식이 올바르지 않아요.");
          setSummary(null);
          return;
        }

        setSummary(body);
        setError(null);
      } catch {
        if (!cancelled) {
          setError("연결에 문제가 있어요. 잠시 후 다시 시도해 주세요.");
          setSummary(null);
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [reloadToken]);

  function handleRefresh() {
    setIsLoading(true);
    setReloadToken((value) => value + 1);
  }

  const groups = summary?.groups ?? [];

  return (
    <div className="flex h-full min-h-0 flex-col gap-2">
      <div className="flex items-center justify-between gap-2 px-0.5">
        <p className="text-[11px] text-sky-800/70 dark:text-muted-foreground">
          사용 / 가용
        </p>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-7 shrink-0 rounded-lg"
          aria-label="리소스 새로고침"
          disabled={isLoading}
          onClick={handleRefresh}
        >
          {isLoading ? (
            <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <RefreshCw className="h-3.5 w-3.5" />
          )}
        </Button>
      </div>

      {error ? (
        <p className="rounded-lg bg-destructive/10 px-2.5 py-2 text-xs text-destructive">
          {error}
        </p>
      ) : null}

      {isLoading && !summary ? (
        <div
          className="flex items-center gap-2 px-1 py-6 text-xs text-muted-foreground"
          role="status"
        >
          <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
          불러오는 중…
        </div>
      ) : null}

      {!isLoading && !error && groups.length === 0 ? (
        <p className="px-1 py-4 text-center text-xs text-muted-foreground">
          표시할 사용량이 없어요.
        </p>
      ) : null}

      {groups.length > 0 ? (
        <div className="space-y-3 pb-1">
          {groups.map((group) => (
            <GroupBlock key={group.id} group={group} />
          ))}
        </div>
      ) : null}
    </div>
  );
}

function GroupBlock({ group }: { group: ResourceGroup }) {
  return (
    <section className="space-y-1.5">
      <h3 className="px-0.5 text-[11px] font-semibold tracking-wide text-sky-900/80 uppercase dark:text-muted-foreground">
        {group.title}
      </h3>
      <ul className="space-y-1.5 rounded-lg border border-sky-200/70 bg-white/80 px-2.5 py-2 dark:border-border dark:bg-background/60">
        {group.meters.map((meter) => (
          <li key={meter.id}>
            <MeterRow meter={meter} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function MeterRow({ meter }: { meter: ResourceMeter }) {
  const ratio =
    meter.limit > 0
      ? Math.min(1, Math.max(0, meter.used / meter.limit))
      : 0;

  return (
    <div className="space-y-1">
      <div className="flex items-baseline justify-between gap-2 text-[11px]">
        <span className="text-muted-foreground">{meter.label}</span>
        <span className="font-medium tabular-nums text-foreground">
          {formatNumber(meter.used)} / {formatNumber(meter.limit)}
          <span className="ml-1 font-normal text-muted-foreground">
            {meter.unit}
          </span>
        </span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-sky-100 dark:bg-muted">
        <div
          className={cn("h-full rounded-full", meterBarClass(meter, ratio))}
          style={{ width: `${ratio * 100}%` }}
        />
      </div>
    </div>
  );
}

function meterBarClass(meter: ResourceMeter, ratio: number): string {
  if (meter.polarity === "availability") {
    if (ratio >= 0.9) return "bg-emerald-600 dark:bg-emerald-400";
    if (ratio >= 0.5) return "bg-amber-500";
    return "bg-destructive";
  }

  if (ratio >= 0.9) return "bg-destructive";
  if (ratio >= 0.7) return "bg-amber-500";
  return "bg-sky-600 dark:bg-sky-400";
}

function formatNumber(value: number): string {
  return new Intl.NumberFormat("ko-KR").format(value);
}

function isResourcesSummary(value: unknown): value is ResourcesSummary {
  if (typeof value !== "object" || value === null) return false;
  const record = value as Record<string, unknown>;
  return typeof record.fetchedAt === "string" && Array.isArray(record.groups);
}

async function readErrorMessage(response: Response): Promise<string> {
  try {
    const body: unknown = await response.json();
    if (
      typeof body === "object" &&
      body !== null &&
      typeof (body as { message?: unknown }).message === "string"
    ) {
      return (body as { message: string }).message;
    }
  } catch {
    // 아래 기본 문구
  }
  return "리소스 현황을 불러오지 못했어요.";
}
