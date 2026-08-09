export type MessageRole = "user" | "assistant";

export type MessageStatus = "complete" | "streaming" | "error";

export type ChatToolCallStatus = "running" | "done" | "error";

export interface ChatToolCall {
  id: string;
  label: string;
  status: ChatToolCallStatus;
}

export type ChatNoticeLevel = "success" | "error";

export interface ChatNotice {
  id: string;
  level: ChatNoticeLevel;
  message: string;
}

export interface ChatMessage {
  id: string;
  role: MessageRole;
  content: string;
  status: MessageStatus;
  createdAt: string;
  /** MCP 도구 결과가 만든 이미지. content와 분리해 큰 base64도 렌더링한다. */
  images?: McpImageContent[];
  /** 스트리밍 중 도구 상태. content에 실행 중 문구를 넣지 않는다. */
  toolCalls?: ChatToolCall[];
  /** MCP 자동 연결 등 스트림 안내. 본문과 분리해 표시한다. */
  notices?: ChatNotice[];
}

export interface ChatSession {
  id: string;
  title: string;
  updatedAt: string;
  messages: ChatMessage[];
}

export type McpTransport = "streamable-http" | "stdio";

export interface McpKeyValue {
  key: string;
  value: string;
}

export interface McpHttpConfig {
  url: string;
  headers: McpKeyValue[];
}

export interface McpStdioConfig {
  command: string;
  args: string[];
  env: McpKeyValue[];
  cwd: string;
}

export interface McpServer {
  id: string;
  name: string;
  transport: McpTransport;
  enabled: boolean;
  http: McpHttpConfig | null;
  stdio: McpStdioConfig | null;
  createdAt: string;
  updatedAt: string;
}

export type McpServerInput = Omit<
  McpServer,
  "id" | "createdAt" | "updatedAt"
>;

export interface McpToolProperty {
  name: string;
  type: string;
  description: string;
  required: boolean;
}

export interface McpToolInfo {
  name: string;
  description: string;
  properties: McpToolProperty[];
}

export interface McpImageContent {
  mimeType: string;
  data: string;
}

export interface McpToolCallResult {
  isError: boolean;
  text: string;
  images: McpImageContent[];
}

export interface McpPromptArgument {
  name: string;
  description: string;
  required: boolean;
}

export interface McpPromptInfo {
  name: string;
  description: string;
  arguments: McpPromptArgument[];
}

export interface McpPromptResult {
  text: string;
}

export interface McpResourceInfo {
  uri: string;
  name: string;
  description: string;
  mimeType: string;
}

export interface McpResourceContent {
  uri: string;
  mimeType: string;
  text: string;
  isBinary: boolean;
  image: McpImageContent | null;
}

export type McpConnectionStatus =
  | "connected"
  | "connecting"
  | "disconnected"
  | "error";

export interface McpConnectionSnapshot {
  id: string;
  name: string;
  status: McpConnectionStatus;
  errorMessage: string | null;
  tools: McpToolInfo[];
  prompts: McpPromptInfo[];
  resources: McpResourceInfo[];
  connectedAt: string | null;
  updatedAt: string;
}
