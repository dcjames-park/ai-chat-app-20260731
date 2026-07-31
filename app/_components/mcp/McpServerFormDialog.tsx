"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { McpKeyValueFields } from "@/app/_components/mcp/McpKeyValueFields";
import type {
  McpKeyValue,
  McpServer,
  McpServerInput,
  McpTransport,
} from "@/app/_lib/types";

const TRANSPORT_LABELS: Record<McpTransport, string> = {
  "streamable-http": "Streamable HTTP",
  stdio: "stdio",
};

interface McpServerFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  server: McpServer | null;
  onSubmit: (input: McpServerInput) => void;
}

export function McpServerFormDialog({
  open,
  onOpenChange,
  server,
  onSubmit,
}: McpServerFormDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {server ? "MCP 서버 수정" : "MCP 서버 추가"}
          </DialogTitle>
          <DialogDescription>
            설정은 이 브라우저에 저장되고, 연결은 서버에서 직접 맺어집니다.
          </DialogDescription>
        </DialogHeader>

        <ServerForm
          key={server?.id ?? "new"}
          server={server}
          onSubmit={(input) => {
            onSubmit(input);
            onOpenChange(false);
          }}
          onCancel={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  );
}

interface ServerFormProps {
  server: McpServer | null;
  onSubmit: (input: McpServerInput) => void;
  onCancel: () => void;
}

function ServerForm({ server, onSubmit, onCancel }: ServerFormProps) {
  const [name, setName] = useState(server?.name ?? "");
  const [transport, setTransport] = useState<McpTransport>(
    server?.transport ?? "streamable-http"
  );
  const [enabled, setEnabled] = useState(server?.enabled ?? true);
  const [url, setUrl] = useState(server?.http?.url ?? "");
  const [headers, setHeaders] = useState<McpKeyValue[]>(
    server?.http?.headers ?? []
  );
  const [command, setCommand] = useState(server?.stdio?.command ?? "");
  const [args, setArgs] = useState(server?.stdio?.args.join(" ") ?? "");
  const [cwd, setCwd] = useState(server?.stdio?.cwd ?? "");
  const [env, setEnv] = useState<McpKeyValue[]>(server?.stdio?.env ?? []);
  const [errors, setErrors] = useState<Record<string, string>>({});

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const nextErrors: Record<string, string> = {};
    if (name.trim().length === 0) {
      nextErrors.name = "서버 이름을 입력해 주세요.";
    }
    if (transport === "streamable-http" && url.trim().length === 0) {
      nextErrors.url = "서버 URL을 입력해 주세요.";
    }
    if (transport === "stdio" && command.trim().length === 0) {
      nextErrors.command = "실행 명령어를 입력해 주세요.";
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    onSubmit({
      name: name.trim(),
      transport,
      enabled,
      http:
        transport === "streamable-http"
          ? { url: url.trim(), headers: cleanEntries(headers) }
          : null,
      stdio:
        transport === "stdio"
          ? {
              command: command.trim(),
              args: args.trim().length > 0 ? args.trim().split(/\s+/) : [],
              env: cleanEntries(env),
              cwd: cwd.trim(),
            }
          : null,
    });
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Label htmlFor="mcp-name">서버 이름</Label>
        <Input
          id="mcp-name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="예: context7"
          aria-invalid={Boolean(errors.name)}
        />
        <FieldError message={errors.name} />
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="mcp-transport">연결 방식</Label>
        <Select
          items={TRANSPORT_LABELS}
          value={transport}
          onValueChange={(value) =>
            setTransport(value === "stdio" ? "stdio" : "streamable-http")
          }
        >
          <SelectTrigger id="mcp-transport" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="streamable-http">
              {TRANSPORT_LABELS["streamable-http"]}
            </SelectItem>
            <SelectItem value="stdio">{TRANSPORT_LABELS.stdio}</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {transport === "streamable-http" ? (
        <>
          <div className="flex flex-col gap-2">
            <Label htmlFor="mcp-url">서버 URL</Label>
            <Input
              id="mcp-url"
              value={url}
              onChange={(event) => setUrl(event.target.value)}
              placeholder="https://example.com/mcp"
              aria-invalid={Boolean(errors.url)}
            />
            <FieldError message={errors.url} />
          </div>

          <McpKeyValueFields
            label="헤더"
            addLabel="헤더 추가"
            keyPlaceholder="Authorization"
            valuePlaceholder="Bearer ..."
            entries={headers}
            onChange={setHeaders}
          />
        </>
      ) : (
        <>
          <div className="flex flex-col gap-2">
            <Label htmlFor="mcp-command">실행 명령어</Label>
            <Input
              id="mcp-command"
              value={command}
              onChange={(event) => setCommand(event.target.value)}
              placeholder="npx"
              aria-invalid={Boolean(errors.command)}
            />
            <FieldError message={errors.command} />
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="mcp-args">실행 인자</Label>
            <Input
              id="mcp-args"
              value={args}
              onChange={(event) => setArgs(event.target.value)}
              placeholder="-y @modelcontextprotocol/server-filesystem ."
            />
            <p className="text-xs text-muted-foreground">
              공백으로 구분해 입력합니다.
            </p>
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="mcp-cwd">작업 디렉터리</Label>
            <Input
              id="mcp-cwd"
              value={cwd}
              onChange={(event) => setCwd(event.target.value)}
              placeholder="비워두면 기본 경로를 사용합니다"
            />
          </div>

          <McpKeyValueFields
            label="환경 변수"
            addLabel="환경 변수 추가"
            keyPlaceholder="API_KEY"
            valuePlaceholder="값"
            entries={env}
            onChange={setEnv}
          />
        </>
      )}

      <div className="flex items-center justify-between gap-3 rounded-lg border border-border px-3 py-2.5">
        <div className="flex flex-col gap-0.5">
          <Label htmlFor="mcp-enabled">사용</Label>
          <span className="text-xs text-muted-foreground">
            끄면 목록에 남지만 연결 대상에서 제외됩니다.
          </span>
        </div>
        <Switch
          id="mcp-enabled"
          checked={enabled}
          onCheckedChange={setEnabled}
        />
      </div>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel}>
          취소
        </Button>
        <Button type="submit">{server ? "저장" : "추가"}</Button>
      </DialogFooter>
    </form>
  );
}

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return <p className="text-xs text-destructive">{message}</p>;
}

function cleanEntries(entries: McpKeyValue[]): McpKeyValue[] {
  return entries
    .map((entry) => ({ key: entry.key.trim(), value: entry.value.trim() }))
    .filter((entry) => entry.key.length > 0);
}
