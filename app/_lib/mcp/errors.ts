export type McpApiErrorCode =
  | "INVALID_REQUEST"
  | "AUTH"
  | "UPSTREAM"
  | "NOT_FOUND";

export const MCP_ERROR_MESSAGES: Record<McpApiErrorCode, string> = {
  INVALID_REQUEST: "서버 설정을 다시 확인해 주세요.",
  AUTH: "인증에 실패했어요. 헤더나 환경 변수를 확인해 주세요.",
  UPSTREAM: "서버에 연결하지 못했어요. 주소와 설정을 확인해 주세요.",
  NOT_FOUND: "연결된 서버를 찾을 수 없어요.",
};

export function toMcpErrorCode(error: unknown): McpApiErrorCode {
  if (!(error instanceof Error)) return "UPSTREAM";

  const message = error.message.toLowerCase();
  if (
    message.includes("unauthorized") ||
    message.includes("401") ||
    message.includes("403") ||
    message.includes("forbidden")
  ) {
    return "AUTH";
  }

  if (
    message.includes("invalid url") ||
    message.includes("missing streamable") ||
    message.includes("missing stdio")
  ) {
    return "INVALID_REQUEST";
  }

  if (message.includes("not found")) {
    return "NOT_FOUND";
  }

  return "UPSTREAM";
}

export function logMcpFailure(code: McpApiErrorCode, error: unknown): void {
  const name = error instanceof Error ? error.name : "UnknownError";
  console.error("[api/mcp] failed", { code, name });
}
