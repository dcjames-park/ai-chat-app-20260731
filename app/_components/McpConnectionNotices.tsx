"use client";

import { CheckCircle2, X, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { McpConnectionNotice } from "@/app/_hooks/useMcpConnections";
import { cn } from "@/lib/utils";

interface McpConnectionNoticesProps {
  notices: McpConnectionNotice[];
  onDismiss: (id: string) => void;
}

export function McpConnectionNotices({
  notices,
  onDismiss,
}: McpConnectionNoticesProps) {
  if (notices.length === 0) return null;

  return (
    <div
      className="pointer-events-none fixed right-4 bottom-4 z-50 flex w-[min(100%-2rem,22rem)] flex-col gap-2"
      aria-live="polite"
    >
      {notices.map((notice) => {
        const isSuccess = notice.type === "success";
        return (
          <div
            key={notice.id}
            role="status"
            className={cn(
              "pointer-events-auto flex items-start gap-2 rounded-xl border px-3 py-2.5 shadow-lg",
              isSuccess
                ? "border-emerald-200 bg-emerald-50 text-emerald-950"
                : "border-red-200 bg-red-50 text-red-950"
            )}
          >
            {isSuccess ? (
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" />
            ) : (
              <XCircle className="mt-0.5 size-4 shrink-0 text-red-600" />
            )}
            <p className="min-w-0 flex-1 text-sm leading-snug">{notice.message}</p>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label="알림 닫기"
              onClick={() => onDismiss(notice.id)}
              className={cn(
                "size-7 shrink-0",
                isSuccess
                  ? "text-emerald-700 hover:bg-emerald-100 hover:text-emerald-950"
                  : "text-red-700 hover:bg-red-100 hover:text-red-950"
              )}
            >
              <X className="size-3.5" />
            </Button>
          </div>
        );
      })}
    </div>
  );
}
