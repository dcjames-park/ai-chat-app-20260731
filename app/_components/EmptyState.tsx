import { NotebookPen, Plane, BookOpen, ListTodo } from "lucide-react";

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
    <div className="flex h-full flex-col items-center justify-center gap-6 px-4 text-center">
      <div className="flex flex-col items-center gap-3">
        <div className="flex size-16 items-center justify-center rounded-2xl bg-[#ffe8b0] text-3xl shadow-sm">
          <span role="img" aria-label="돼지">
            🐷
          </span>
        </div>
        <div className="flex flex-col gap-1">
          <h1 className="text-lg font-semibold text-[#191919]">돼지 AI</h1>
          <p className="text-sm text-[var(--kakao-meta)]">
            카톡처럼 편하게 메모를 남겨보세요
          </p>
        </div>
      </div>
      <div className="grid w-full max-w-md grid-cols-1 gap-2 sm:grid-cols-2">
        {SUGGESTIONS.map(({ icon: Icon, label }) => (
          <button
            key={label}
            type="button"
            onClick={() => onSuggestionSelect(label)}
            className="flex items-center gap-2.5 rounded-2xl bg-white/90 px-3.5 py-3 text-left text-sm text-[#191919] shadow-sm transition-colors hover:bg-white"
          >
            <Icon className="h-4 w-4 shrink-0 text-[var(--kakao-meta)]" />
            <span className="truncate">{label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
