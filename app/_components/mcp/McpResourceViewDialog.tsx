"use client";

import { useEffect, useState } from "react";
import { LoaderCircle } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import type { McpResourceContent, McpResourceInfo } from "@/app/_lib/types";

interface McpResourceViewDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  serverId: string;
  resource: McpResourceInfo | null;
}

export function McpResourceViewDialog({
  open,
  onOpenChange,
  serverId,
  resource,
}: McpResourceViewDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>리소스 미리보기</DialogTitle>
          <DialogDescription className="truncate font-mono text-xs">
            {resource?.uri ?? "리소스를 선택해 주세요."}
          </DialogDescription>
        </DialogHeader>

        {resource ? (
          <ResourceBody
            key={`${serverId}:${resource.uri}`}
            serverId={serverId}
            resource={resource}
          />
        ) : null}

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            닫기
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

interface ResourceBodyProps {
  serverId: string;
  resource: McpResourceInfo;
}

function ResourceBody({ serverId, resource }: ResourceBodyProps) {
  const [isLoading, setIsLoading] = useState(true);
  const [content, setContent] = useState<McpResourceContent | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    fetch("/api/mcp/resource", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ serverId, uri: resource.uri }),
    })
      .then(async (response) => {
        if (!response.ok) {
          throw new Error(await readErrorMessage(response));
        }
        const body: unknown = await response.json();
        const parsed = extractContent(body);
        if (!parsed) throw new Error("내용을 해석하지 못했어요.");
        if (!cancelled) setContent(parsed);
      })
      .catch((caught: unknown) => {
        if (!cancelled) {
          setError(
            caught instanceof Error
              ? caught.message
              : "연결에 문제가 있어요. 잠시 후 다시 시도해 주세요."
          );
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [resource, serverId]);

  if (isLoading) {
    return (
      <div
        className="flex items-center gap-2 rounded-xl border border-dashed px-3 py-6 text-xs text-muted-foreground"
        role="status"
      >
        <LoaderCircle className="size-3.5 animate-spin" />
        내용을 불러오는 중이에요.
      </div>
    );
  }

  if (error) {
    return (
      <p className="rounded-lg bg-destructive/10 px-3 py-2 text-xs text-destructive">
        {error}
      </p>
    );
  }

  if (!content) return null;

  if (content.image) {
    return (
      <div className="flex flex-col gap-1.5">
        <Label>이미지 ({content.image.mimeType})</Label>
        {/* eslint-disable-next-line @next/next/no-img-element -- MCP 리소스가 반환한 base64 이미지를 그대로 표시한다. */}
        <img
          src={`data:${content.image.mimeType};base64,${content.image.data}`}
          alt={content.uri}
          className="max-h-80 w-full rounded-lg border border-border object-contain"
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-1.5">
      <Label>내용{content.mimeType ? ` (${content.mimeType})` : ""}</Label>
      <pre className="max-h-72 overflow-auto rounded-lg border border-border bg-muted/40 px-3 py-2 font-mono text-xs whitespace-pre-wrap text-foreground">
        {content.text}
      </pre>
    </div>
  );
}

function extractContent(body: unknown): McpResourceContent | null {
  if (typeof body !== "object" || body === null) return null;
  const content = (body as { content?: unknown }).content;
  if (typeof content !== "object" || content === null) return null;

  const { uri, mimeType, text, isBinary, image } = content as Record<
    string,
    unknown
  >;
  if (typeof uri !== "string" || typeof text !== "string") return null;

  return {
    uri,
    mimeType: typeof mimeType === "string" ? mimeType : "",
    text,
    isBinary: isBinary === true,
    image: toImage(image),
  };
}

function toImage(value: unknown): McpResourceContent["image"] {
  if (typeof value !== "object" || value === null) return null;
  const { mimeType, data } = value as Record<string, unknown>;
  if (typeof mimeType !== "string" || typeof data !== "string") return null;
  return { mimeType, data };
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
    // 아래 기본 문구로 대체
  }
  return "리소스를 불러오지 못했어요. 다시 시도해 주세요.";
}
