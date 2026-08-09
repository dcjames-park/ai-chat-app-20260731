"use client";

import {
  isValidElement,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
} from "react";
import { Check, Copy } from "lucide-react";
import { copyText } from "@/app/_lib/clipboard";
import { cn } from "@/lib/utils";

interface CodeBlockProps {
  children: ReactNode;
  className?: string;
}

function extractLanguage(children: ReactNode): string | null {
  const child = Array.isArray(children) ? children[0] : children;
  if (!isValidElement(child)) return null;

  const className = (child as ReactElement<{ className?: string }>).props
    .className;
  const match = /language-(\w+)/.exec(className ?? "");
  return match?.[1] ?? null;
}

export function CodeBlock({ children, className }: CodeBlockProps) {
  const preRef = useRef<HTMLPreElement>(null);
  const [copied, setCopied] = useState(false);
  const language = extractLanguage(children);

  async function handleCopy() {
    const text = preRef.current?.innerText ?? "";
    const ok = await copyText(text);
    if (!ok) return;
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  }

  return (
    <div
      className={cn(
        "group relative mb-3 overflow-hidden rounded-lg bg-muted last:mb-0",
        className
      )}
    >
      <div className="flex items-center justify-between gap-2 border-b border-border/60 px-3 py-1.5">
        <span className="truncate text-[11px] text-muted-foreground">
          {language ?? "code"}
        </span>
        <button
          type="button"
          onClick={() => void handleCopy()}
          aria-label={copied ? "복사됨" : "코드 복사"}
          className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] text-foreground/80 transition-colors hover:bg-background/70 hover:text-foreground"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5" />
              복사됨
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" />
              복사
            </>
          )}
        </button>
      </div>
      <pre
        ref={preRef}
        className="overflow-x-auto px-3 py-2 font-mono text-[0.8rem] leading-relaxed"
      >
        {children}
      </pre>
    </div>
  );
}
