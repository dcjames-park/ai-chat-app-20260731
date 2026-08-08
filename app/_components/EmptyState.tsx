import { BookOpen, ListTodo, NotebookPen, Plane } from "lucide-react";

const SUGGESTIONS = [
  { icon: NotebookPen, label: "오늘 회의 내용을 메모로 정리해줘" },
  { icon: Plane, label: "주말 여행 일정 짜는 거 도와줘" },
  { icon: BookOpen, label: "방금 읽은 글 핵심만 요약해줘" },
  { icon: ListTodo, label: "이번 주 할 일 목록 만들어줘" },
];

interface EmptyStateProps {
  onSuggestionSelect: (text: string) => void;
}

export function EmptyState({ onSuggestionSelect }: EmptyStateProps) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-10 px-4 pb-8 text-center">
      <div className="flex flex-col items-center gap-3">
        <h1 className="text-[1.75rem] font-semibold tracking-tight text-foreground sm:text-[2rem]">
          무엇을 도와드릴까요?
        </h1>
        <p className="max-w-md text-sm text-muted-foreground">
          메모 정리, 일정, 요약까지 — 편하게 물어보세요.
        </p>
      </div>
      <div className="grid w-full max-w-2xl grid-cols-1 gap-2.5 sm:grid-cols-2">
        {SUGGESTIONS.map(({ icon: Icon, label }) => (
          <button
            key={label}
            type="button"
            onClick={() => onSuggestionSelect(label)}
            className="flex items-start gap-3 rounded-2xl border border-border/80 bg-background px-4 py-3.5 text-left text-sm text-foreground transition-colors hover:bg-muted/60"
          >
            <Icon className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
            <span className="leading-snug">{label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
