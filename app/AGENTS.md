# app/ — App Router

## Module Context

FE와 BE가 함께 사는 유일한 애플리케이션 경계다. 채팅 UI(Client Component)와 LLM/MCP 프록시(Route Handler)가 모두 이 트리 안에 있으며, 외부 네트워크 호출은 `app/api/**`에서만 발생한다.

## Layout Convention

디렉토리는 필요할 때 아래 규칙대로 만든다. 미리 빈 폴더를 만들지 마라.

- `app/api/<domain>/route.ts` — Route Handler. 도메인 단위로 분리 (`chat`, `mcp`).
- `app/api/chat/stream/route.ts` — SSE 스트리밍 엔드포인트.
- `app/_components/` — 이 라우트 트리 전용 컴포넌트. `_` 접두사로 라우팅에서 제외한다.
- `app/_lib/` — 서버/클라이언트 공용 순수 로직.
- `app/_hooks/` — 클라이언트 훅.
- 공용 shadcn/ui 프리미티브는 관례상 루트 `components/ui/`에 생성된다(CLI 기본값). 이 위치는 변경하지 않는다.

## Server / Client Boundary

- Route Handler와 Server Component에서만 `process.env`의 비밀값을 읽는다.
- 클라이언트는 `/api/*`만 호출한다. Gemini SDK나 MCP 클라이언트를 클라이언트 컴포넌트에서 임포트하면 즉시 잘못된 구현이다.
- `"use client"`는 실제로 상호작용이 필요한 최말단 컴포넌트에만 붙인다. 페이지 전체를 클라이언트로 만들지 마라.
- 서버 전용 모듈에는 `import "server-only"`를 넣어 클라이언트 임포트를 컴파일 타임에 차단한다.

## Streaming (SSE)

- 스트리밍 응답은 `ReadableStream`을 반환하고 헤더에 `Content-Type: text/event-stream`, `Cache-Control: no-cache`, `Connection: keep-alive`를 설정한다.
- Route Handler는 `request.signal`을 LLM 호출에 전달해 클라이언트 취소가 상류로 전파되게 한다. 클라이언트는 `AbortController`로 중단한다.
- 첫 청크를 최대한 빠르게 내보낸다. 전체 응답을 버퍼링한 뒤 한 번에 보내지 마라 — 스트리밍 체감이 이 앱의 핵심 UX다.
- 스트림 종료 시 반드시 종료 이벤트를 보내고 리소스를 정리한다. 에러도 스트림 내 이벤트로 전달해 클라이언트가 재시도 UI를 띄울 수 있게 한다.

## Error Mapping

Route Handler는 상류 에러를 그대로 흘리지 않고 통일된 형태로 변환한다.

- `401` / `403` → 인증 설정 문제. 키 값 자체를 응답이나 로그에 포함하지 않는다.
- `429` → 재시도 안내(가능하면 대기 시간 포함).
- `5xx` / 네트워크 실패 → 일시적 오류로 표시하고 재시도 경로 제공.
- 응답 바디는 `{ code, message }` 형태로 고정하고, 원문 에러는 서버 로그에만 남긴다.

## Auth (Supabase Google)

- 로그인 필수. `proxy.ts`가 세션을 갱신하고 미로그인 사용자를 `/login`으로보낸다. OAuth 콜백은 `app/auth/callback`.
- 서버 클라이언트는 `app/_lib/supabase/server.ts`, 브라우저는 `getSupabaseBrowserClient()` (`@supabase/ssr`).
- 관리자는 `ADMIN_EMAILS`(서버 env)와 DB `public.admin_emails`를 함께 유지한다. UI/Route Handler 관리자 판별은 `isAdminEmail()`.
- MCP 관리 UI(`/mcp`, 사이드바 MCP 영역 톱니바퀴)와 `app/api/mcp/{connect,disconnect,refresh,call,resource}`는 관리자 전용. `app/api/mcp/prompt`는 채팅 `/` 힌트용으로 로그인 사용자 허용. `app/api/mcp/events`와 채팅 스트림도 로그인 사용자 허용. 사이드바 하단에서 MCP 도구/프롬프트/리소스와 도구 설명을 참조한다.
- 사이드바 Resources 패널과 `app/api/resources/summary`는 로그인 사용자 허용. **used/limit가 둘 다 있는 항목만** 노출한다(Gemini RPM·TPM·RPD는 프로세스 내 집계 + `GEMINI_*_LIMIT`, HF Hub는 `HF_TOKEN` 헤더, Vercel Invocations·Bandwidth는 `VERCEL_TOKEN`+팀 식별자로 `/v2/usage?type=requests` 조회 + `VERCEL_*_LIMIT`, MCP는 연결/등록 서버). 확인 불가 항목·비밀값은 넣지 않는다.

## Storage (Supabase)

- 채팅·MCP 설정 영속화는 `app/_lib/chat-storage.ts`, `app/_lib/mcp-storage.ts`와 클라이언트 훅에서만 접근한다. 컴포넌트에서 Supabase 클라이언트를 직접 호출하지 마라.
- 브라우저 클라이언트는 `app/_lib/supabase/client.ts`의 `getSupabaseBrowserClient()`만 사용한다. URL/anon 키는 `NEXT_PUBLIC_SUPABASE_*`로만 읽는다.
- 채팅은 `chat_sessions.user_id` 기준 계정별 분리(RLS). MCP 서버 설정은 인증 사용자 읽기 / 관리자만 쓰기.
- 파싱은 항상 방어적으로 한다. 스키마 불일치나 손상된 값은 무시하고 기본값으로 복구한다.

## Local Golden Rules

### Do's

- 새 엔드포인트를 만들 때 입력을 먼저 검증하고, 검증 실패는 `400`으로 즉시 반환한다.
- LLM 호출은 어댑터 함수 하나를 경유하게 한다 (Gemini 외 모델 추가 시 교체 지점을 1곳으로 유지).
- 로딩/스트리밍/에러/빈 상태 네 가지를 모두 렌더링한다.
- 입력창의 `/`는 Prompt 힌트 전용 트리거다. 다른 슬래시 명령 체계를 임의로 추가하지 마라.

### Don'ts

- Route Handler에서 `export const dynamic` 등 캐싱 옵션을 근거 없이 건드리지 마라. 스트리밍 엔드포인트는 기본적으로 캐시되어선 안 된다.
- 클라이언트 상태를 서버 응답의 단일 소스로 중복 보관하지 마라.
- 에러 메시지에 프롬프트 전문이나 사용자 입력 전체를 포함하지 마라.
- Tailwind 4 환경이다. `tailwind.config.js`를 새로 만들지 말고 `app/globals.css`의 CSS 기반 설정을 수정한다.

## Verification

이 트리를 수정한 뒤에는 `pnpm lint`와 `pnpm exec tsc --noEmit`를 실행한다. 스트리밍 관련 변경은 `pnpm dev`로 첫 청크 도착과 취소 동작을 실제로 확인한다.
