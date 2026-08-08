import { NextResponse } from "next/server";
import {
  OAUTH_NEXT_COOKIE,
  resolveRequestOrigin,
  sanitizeNextPath,
} from "@/app/_lib/auth/oauth-next";
import { createSupabaseServerClient } from "@/app/_lib/supabase/server";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const origin = resolveRequestOrigin(request);
  const code = searchParams.get("code");
  const nextFromQuery = searchParams.get("next");

  const cookieHeader = request.headers.get("cookie") ?? "";
  const nextFromCookie = cookieHeader
    .split("; ")
    .find((part) => part.startsWith(`${OAUTH_NEXT_COOKIE}=`))
    ?.slice(OAUTH_NEXT_COOKIE.length + 1);

  const next = sanitizeNextPath(
    nextFromQuery ??
      (nextFromCookie ? decodeURIComponent(nextFromCookie) : undefined)
  );

  if (code) {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      const response = NextResponse.redirect(`${origin}${next}`);
      response.cookies.set(OAUTH_NEXT_COOKIE, "", {
        path: "/",
        maxAge: 0,
      });
      return response;
    }
  }

  const response = NextResponse.redirect(`${origin}/login?error=auth`);
  response.cookies.set(OAUTH_NEXT_COOKIE, "", {
    path: "/",
    maxAge: 0,
  });
  return response;
}
