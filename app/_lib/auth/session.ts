import "server-only";

import type { User } from "@supabase/supabase-js";
import { isAdminEmail } from "@/app/_lib/auth/admin";
import { createSupabaseServerClient } from "@/app/_lib/supabase/server";

export async function getAuthUser(): Promise<User | null> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user;
}

export async function requireAuthUser(): Promise<User | null> {
  return getAuthUser();
}

export async function requireAdminUser(): Promise<User | null> {
  const user = await getAuthUser();
  if (!user || !isAdminEmail(user.email)) return null;
  return user;
}

export function unauthorizedResponse(message = "로그인이 필요해요."): Response {
  return Response.json(
    { code: "UNAUTHORIZED", message },
    { status: 401 }
  );
}

export function forbiddenResponse(
  message = "관리자만 사용할 수 있어요."
): Response {
  return Response.json({ code: "FORBIDDEN", message }, { status: 403 });
}
