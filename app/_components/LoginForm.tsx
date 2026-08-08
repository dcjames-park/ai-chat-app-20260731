"use client";

import { useState } from "react";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import {
  OAUTH_NEXT_COOKIE,
  sanitizeNextPath,
} from "@/app/_lib/auth/oauth-next";
import { getSupabaseBrowserClient } from "@/app/_lib/supabase/client";

interface LoginFormProps {
  nextPath: string;
  errorMessage?: string;
}

export function LoginForm({ nextPath, errorMessage }: LoginFormProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  async function handleGoogleLogin() {
    setIsLoading(true);
    setLocalError(null);

    try {
      const supabase = getSupabaseBrowserClient();
      // redirectTo에 query를 붙이면 Supabase allow list 매칭이 실패하고
      // Site URL(운영 도메인)로 폴백된다. next 경로는 쿠키로만 전달한다.
      const safeNext = sanitizeNextPath(nextPath);
      document.cookie = `${OAUTH_NEXT_COOKIE}=${encodeURIComponent(safeNext)}; Path=/; Max-Age=600; SameSite=Lax`;

      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/auth/callback`,
        },
      });

      if (error) {
        setLocalError("Google 로그인을 시작하지 못했어요. 다시 시도해 주세요.");
        setIsLoading(false);
      }
    } catch {
      setLocalError("로그인에 문제가 있어요. 잠시 후 다시 시도해 주세요.");
      setIsLoading(false);
    }
  }

  const displayError = localError ?? errorMessage;

  return (
    <div className="relative flex min-h-dvh items-center justify-center overflow-hidden px-4">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(120%_80%_at_50%_-10%,#60a5fa_0%,#1d4ed8_42%,#0b1f3a_78%)]"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -top-24 left-1/2 h-72 w-[36rem] -translate-x-1/2 rounded-full bg-sky-300/25 blur-3xl"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-[0.12] [background-image:linear-gradient(rgba(255,255,255,0.35)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.35)_1px,transparent_1px)] [background-size:48px_48px]"
      />

      <div className="relative w-full max-w-md animate-in fade-in zoom-in-95 duration-500">
        <div className="rounded-[1.75rem] border border-white/20 bg-white/10 p-8 shadow-[0_30px_80px_-40px_rgba(8,47,73,0.9)] backdrop-blur-xl sm:p-10">
          <div className="space-y-7 text-center">
            <div className="mx-auto flex size-28 items-center justify-center rounded-[1.75rem] bg-white/95 p-3 shadow-[0_16px_40px_-20px_rgba(15,23,42,0.55)] ring-1 ring-sky-200/70">
              <Image
                src="/mcp-chat-logo.png"
                alt="MCP 대화 로고"
                width={96}
                height={96}
                className="size-full object-contain"
                priority
              />
            </div>

            <div className="space-y-2">
              <h1 className="text-balance text-[1.65rem] font-semibold tracking-[-0.03em] text-white sm:text-3xl">
                MCP 를 통한 대화하기
              </h1>
              <p className="text-sm leading-relaxed text-sky-100/85">
                Google 계정으로 로그인한 뒤, 연결된 MCP 도구와 함께
                대화를 시작할 수 있어요.
              </p>
            </div>

            {displayError ? (
              <p
                role="alert"
                className="rounded-xl border border-rose-300/40 bg-rose-500/15 px-3 py-2 text-sm text-rose-50"
              >
                {displayError}
              </p>
            ) : null}

            <Button
              type="button"
              size="lg"
              disabled={isLoading}
              onClick={() => void handleGoogleLogin()}
              className="h-12 w-full rounded-2xl bg-white text-base font-semibold text-slate-900 hover:bg-sky-50"
            >
              {isLoading ? "Google로 이동 중…" : "Google로 계속하기"}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
