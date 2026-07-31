import type { Metadata } from "next";
import { McpServersPage } from "@/app/_components/mcp/McpServersPage";

export const metadata: Metadata = {
  title: "MCP 서버 · AI 메모",
  description: "채팅에 연결할 MCP 서버를 등록하고 관리합니다.",
};

export default function McpPage() {
  return <McpServersPage />;
}
