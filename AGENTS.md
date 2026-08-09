# [AGENTS.md](http://AGENTS.md)

## Operational Commands

패키지 매니저는 **pnpm 고정**이다. `npm` / `yarn` / `bun` 사용 금지 (`pnpm-lock.yaml`, `pnpm-workspace.yaml` 기준).


| 목적         | 명령어                                    |
| ---------- | -------------------------------------- |
| 의존성 설치     | `pnpm install`                         |
| 개발 서버      | `pnpm dev`                             |
| 프로덕션 빌드 검증 | `pnpm build`                           |
| 린트         | `pnpm lint`                            |
| 타입 체크      | `pnpm exec tsc --noEmit`               |
| 의존성 추가     | `pnpm add <pkg>` / `pnpm add -D <pkg>` |


### 미구성 명령어 (중요)

`test`, `format`, `typecheck` **스크립트는** `package.json`**에 존재하지 않는다.**

- 테스트 러너와 Prettier는 아직 도입되지 않았다. `pnpm test` / `pnpm format`을 실행하거나 "테스트 통과"를 주장하지 마라.
- 코드 변경 후 검증은 `pnpm lint` + `pnpm exec tsc --noEmit` 두 개로 수행한다.
- 테스트/포맷터 도입이 필요하다고 판단되면 **먼저 제안**하고, 승인 후 스크립트를 추가한다.



## Golden Rules



### Immutable (타협 불가)

- **비밀 파일은 읽지 않는다.** 에이전트는 `.env`* 등 자격증명이 담긴 파일을 **열람·출력·복사·요약하지 않는다.** 상세는 아래 [비밀 파일 접근 금지](#비밀-파일-접근-금지) 참조.
- **외부 API 호출은 서버 사이드 전용.** Gemini API 키와 MCP 서버 자격증명은 클라이언트 번들에 절대 노출하지 않는다. 브라우저에서 Gemini/MCP를 직접 호출하는 코드는 작성 금지.
- **비밀값은** `.env.local`**에만.** 키를 소스에 하드코딩하지 않고, `.env`*를 커밋하지 않는다. 클라이언트에서 읽어야 하는 값이 아니라면 `NEXT_PUBLIC_` 접두사를 붙이지 않는다.
- **영속화는 Supabase.** 채팅 세션/메시지와 MCP 서버 설정은 `@supabase/ssr` + `@supabase/supabase-js`로 `chat_sessions` / `chat_messages` / `mcp_servers`에 저장한다. 클라이언트에는 `NEXT_PUBLIC_SUPABASE_URL`·`NEXT_PUBLIC_SUPABASE_ANON_KEY`만 노출한다. 관리자 이메일은 서버 전용 `ADMIN_EMAILS`로 판별하며 DB `admin_emails`와 동기화한다. Drizzle/Prisma 등 ORM은 사용자 승인 없이 추가하지 않는다.
- **인증은 Supabase Auth(Google).** 미로그인 사용자는 앱을 사용할 수 없다. MCP 관리 UI/조작 API는 관리자만 접근한다.
- **데이터 변경 권한 없음.** 운영 사용자 데이터 삭제/변형은 에이전트가 실행하지 않는다. 스키마 마이그레이션·시드는 사용자가 요청한 경우에만 Supabase MCP로 수행한다.



### 비밀 파일 접근 금지

아래 경로는 **읽기 금지**다. 사용자가 채팅에 직접 붙여넣지 않는 한, 에이전트는 내용을 알 수 없는 상태로 작업해야 한다.


| 분류      | 패턴                                                                                                         |
| ------- | ---------------------------------------------------------------------------------------------------------- |
| 환경 변수   | `.env`, `.env.*` (`.env.example` / `.env.template`은 예외로 허용)                                                |
| 키·인증서   | `*.pem`, `*.key`, `*.p12`, `*.pfx`, `*.keystore`, `id_rsa*`, `*.jks`                                       |
| 자격증명 파일 | `*credentials*`, `*secret*`(설정/데이터 파일 한정), `service-account*.json`, `.npmrc`, `.netrc`, `.git-credentials` |
| 클라우드/배포 | `.vercel/`, `.aws/`, `.ssh/`, `gcloud` 설정                                                                  |


금지 범위는 파일 읽기 도구뿐 아니라 **셸 우회도 포함**한다. `cat` / `Get-Content` / `type` / `rg` / `grep` / `sort` / `findstr` 등으로 위 파일의 내용을 표준 출력으로 끌어내는 행위, 다른 파일로 복사하는 행위, 커밋에 포함시키는 행위 모두 금지다. `git diff` 결과에 비밀 파일이 섞여 있으면 해당 부분을 읽지 말고 사용자에게 알린다.

허용되는 대안:

- 어떤 키가 필요한지 알아야 하면 `.env.example`(없으면 신설 제안)과 코드의 `process.env.X` 참조를 근거로 판단한다.
- 값의 **존재 여부만** 확인이 필요하면 `Test-Path .env.local` 처럼 파일 유무나 키 이름 목록까지만 확인하고, 값은 절대 출력하지 않는다.
- 실제 값이 반드시 필요하면 사용자에게 요청한다. 사용자가 값을 제공하더라도 채팅 로그·코드·주석·커밋 메시지에 그대로 남기지 않는다.
- 비밀 파일을 **생성/수정해야 할 때**도 에이전트가 직접 쓰지 않고, 사용자가 붙여넣을 수 있도록 키 이름과 형식만 안내한다.

새 비밀 파일을 도입하면 `.gitignore`와 `.cursorignore`에 함께 추가한다. `.cursorignore`가 도구 레벨의 실제 차단 장치이며, 에이전트는 이 파일을 편집할 권한이 없으므로 **추가할 패턴을 사용자에게 제시**한다.

### Do's

- 요구된 범위(MVP)만 정확히 구현한다. 요청되지 않은 기능, 추상화, 설정 파일을 추가하지 않는다.
- 모든 파일은 **500 LOC 이하**로 유지한다. 초과하면 훅/유틸/컴포넌트로 분리한다 (SRP).
- 신규 코드는 TypeScript `strict` 기준을 만족해야 한다. `any`와 `@ts-ignore` 대신 정확한 타입을 쓴다.
- 내부 모듈 임포트는 `@/*` 별칭을 사용한다 (`tsconfig.json` paths). 깊은 상대 경로(`../../..`) 금지.
- 외부 라이브러리/SDK의 API가 필요하면 추측하지 말고 **context7 MCP로 최신 문서를 조회**한다 (특히 Next.js 16, React 19, Tailwind 4는 학습 데이터와 차이가 큼).
- 에러는 사용자에게 **친절한 문구 + 재시도 경로**로 노출한다. 스택 트레이스를 그대로 보여주지 않는다.
- 로그에는 API 키, 프롬프트 전문, 사용자 식별 정보를 남기지 않는다 (민감 필드 마스킹).



### Don'ts

- 전역 상태 관리 라이브러리(Redux, Zustand 등)를 임의로 도입하지 마라. React state와 소형 커스텀 훅으로 먼저 해결한다.
- 기존 파일 전체를 재작성하지 마라. 최소 diff로 수정한다.
- 코드가 무엇을 하는지 서술하는 주석을 달지 마라. 주석은 코드로 표현할 수 없는 제약/트레이드오프에만 쓴다.
- `README.md`의 `create-next-app` 기본 내용을 근거로 판단하지 마라. 실제 `package.json` 스크립트가 유일한 사실이다.
- 버전을 추측해서 의존성을 명시하지 마라. `pnpm add`로 실제 버전을 확정한다.



## Project Context

MCP Host 겸 Client로 동작하는 AI 채팅 애플리케이션. 사용자가 등록한 MCP 서버의 툴/프롬프트를 LLM 대화 흐름에 연결하고, 응답을 스트리밍으로 표시한다.

### Tech Stack

- Next.js 16 (App Router) / React 19 / TypeScript 5 (strict)
- Tailwind CSS 4 (`@tailwindcss/postcss`)
- UI: shadcn/ui + Lucide (도입 시점에 `pnpm dlx shadcn@latest init`)
- LLM: Gemini API (서버 사이드 전용, 어댑터 계층으로 교체 가능하게 유지)
- 스트리밍: Route Handler + SSE
- 저장소: Supabase (`chat_sessions`, `chat_messages`, `mcp_servers`) + `@supabase/supabase-js`
- 배포: Vercel



### 현재 상태

채팅 UI, SSE 스트리밍 Route Handler(`app/api/chat/stream`), Gemini 어댑터, MCP 서버 관리 UI(`/mcp`), Google 로그인(Supabase Auth)이 구현되어 있다. 로그인한 사용자만 채팅을 쓰며 세션은 계정별로 분리된다. `/mcp`와 사이드바 MCP 영역 설정의 톱니바퀴는 `ADMIN_EMAILS` 관리자만 접근한다. 사이드바 하단에는 MCP 연결 상태(도구·프롬프트·리소스, 도구별 설명 포함)를 모든 로그인 사용자가 참조할 수 있다. `/mcp`는 Supabase에 저장된 서버 설정 CRUD를 제공하고, 서버 사이드 세션 매니저(`app/_lib/mcp/session-manager.ts`, `@modelcontextprotocol/sdk`)가 Streamable HTTP/stdio 트랜스포트로 실제 연결을 맺는다. 연결 상태(connected/disconnected/error)는 SSE(`app/api/mcp/events`)로 실시간 전파되며, 트랜스포트가 예기치 않게 끊기거나 오류가 나면(예: stdio 프로세스 종료) 사용자 조작 없이도 자동으로 반영된다. 서버별 tool/prompt/resource 목록을 조회·표시하고, 각각을 UI에서 직접 테스트(도구 실행, 프롬프트 실행, 리소스 미리보기)할 수 있다. 채팅(`app/_lib/llm/chat-agent.ts`)은 연결된 MCP 도구를 Gemini function calling으로 자동 선택·실행하며, SSE로 실행 중/완료(실패) 상태를 표시한 뒤 결과가 반영된 답변을 스트리밍한다. 채팅 입력의 `/`는 연결된 MCP 프롬프트 힌트로, 인자 폼(필요 시) 후 본문을 입력창에 넣는다. 사이드바 Resources는 used/limit가 확인되는 항목만 간략히 보여 준다(Gemini RPM·TPM·RPD, HF Hub, Vercel Invocations·Bandwidth, MCP 연결).

채팅 스트림(`streamChat`)은 요청마다 enabled MCP 서버 연결을 확인하고, 미연결이면 최대 3회 자동 연결을 시도한 뒤 SSE `notice`로 성공/실패를 안내한 다음 답변을 진행한다.

## Standards & References



### 코딩 컨벤션

- 컴포넌트 파일은 `PascalCase.tsx`, 훅은 `useXxx.ts`, 그 외 모듈은 `kebab-case.ts`.
- 기본은 Server Component. 상태/이벤트/브라우저 API가 필요할 때만 `"use client"`를 붙인다.
- 접근성: 시맨틱 마크업, 키보드 네비게이션, 로딩/에러 상태를 명시적으로 렌더링한다.
- 상세 구현 규칙은 `app/AGENTS.md`에 위임한다.



### Git

- 저장소가 아직 초기화되지 않았다. `git init`, 원격 추가, 최초 커밋은 사용자가 수행한다.
- 커밋 메시지: Conventional Commits (`feat:`, `fix:`, `refactor:`, `chore:`, `docs:`).
- 작업 브랜치: `feat/<scope>`, `fix/<scope>`.



### Maintenance Policy

이 문서와 실제 코드가 어긋나면(스크립트 추가, 의존성 도입, 아키텍처 변경 등) **작업을 마친 뒤 해당 섹션의 수정안을 제안**한다. 낡은 규칙을 그대로 따르거나 조용히 무시하지 마라.