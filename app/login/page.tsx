import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginForm } from "@/app/_components/LoginForm";
import { sanitizeNextPath } from "@/app/_lib/auth/oauth-next";

export const metadata: Metadata = {
  title: "로그인 · MCP 를 통한 대화하기",
  description: "Google 계정으로 로그인해 MCP 도구와 대화합니다.",
};

interface LoginPageProps {
  searchParams: Promise<{ next?: string; error?: string }>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const nextPath = sanitizeNextPath(params.next);
  const hasAuthError = params.error === "auth";

  // 기본 경로(/)는 주소창에 next를 남기지 않는다.
  if (params.next !== undefined && nextPath === "/") {
    redirect(hasAuthError ? "/login?error=auth" : "/login");
  }

  const errorMessage = hasAuthError
    ? "로그인에 실패했어요. 다시 시도해 주세요."
    : undefined;

  return <LoginForm nextPath={nextPath} errorMessage={errorMessage} />;
}
