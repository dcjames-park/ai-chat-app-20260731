import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { McpServersPage } from "@/app/_components/mcp/McpServersPage";
import { isAdminEmail } from "@/app/_lib/auth/admin";
import { createSupabaseServerClient } from "@/app/_lib/supabase/server";

export const metadata: Metadata = {
  title: "MCP 서버 · AI 메모",
  description: "채팅에 연결할 MCP 서버를 등록하고 관리합니다.",
};

export default async function McpPage() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  if (!isAdminEmail(user.email)) {
    redirect("/");
  }

  return <McpServersPage />;
}
