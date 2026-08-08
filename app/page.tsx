import { redirect } from "next/navigation";
import { ChatApp } from "@/app/_components/ChatApp";
import { isAdminEmail } from "@/app/_lib/auth/admin";
import type { AuthUserSummary } from "@/app/_lib/auth/types";
import { createSupabaseServerClient } from "@/app/_lib/supabase/server";

export default async function Home() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const summary = toUserSummary(user);
  return <ChatApp user={summary} isAdmin={isAdminEmail(user.email)} />;
}

function toUserSummary(user: {
  id: string;
  email?: string | null;
  user_metadata?: Record<string, unknown>;
}): AuthUserSummary {
  const metadata = user.user_metadata ?? {};
  const name =
    (typeof metadata.full_name === "string" && metadata.full_name) ||
    (typeof metadata.name === "string" && metadata.name) ||
    "";
  const avatarUrl =
    (typeof metadata.avatar_url === "string" && metadata.avatar_url) ||
    (typeof metadata.picture === "string" && metadata.picture) ||
    null;

  return {
    id: user.id,
    email: user.email ?? "",
    name,
    avatarUrl,
  };
}
