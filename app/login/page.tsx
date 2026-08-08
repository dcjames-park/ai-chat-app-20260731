import type { Metadata } from "next";
import { LoginForm } from "@/app/_components/LoginForm";

export const metadata: Metadata = {
  title: "로그인 · MCP 를 통한 대화하기",
  description: "Google 계정으로 로그인해 MCP 도구와 대화합니다.",
};

interface LoginPageProps {
  searchParams: Promise<{ next?: string; error?: string }>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const nextPath =
    typeof params.next === "string" && params.next.startsWith("/")
      ? params.next
      : "/";
  const errorMessage =
    params.error === "auth"
      ? "로그인에 실패했어요. 다시 시도해 주세요."
      : undefined;

  return <LoginForm nextPath={nextPath} errorMessage={errorMessage} />;
}
