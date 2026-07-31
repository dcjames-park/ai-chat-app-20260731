"use client";

import { Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { McpKeyValue } from "@/app/_lib/types";

interface McpKeyValueFieldsProps {
  label: string;
  addLabel: string;
  keyPlaceholder: string;
  valuePlaceholder: string;
  entries: McpKeyValue[];
  onChange: (entries: McpKeyValue[]) => void;
}

export function McpKeyValueFields({
  label,
  addLabel,
  keyPlaceholder,
  valuePlaceholder,
  entries,
  onChange,
}: McpKeyValueFieldsProps) {
  function updateEntry(index: number, patch: Partial<McpKeyValue>) {
    onChange(
      entries.map((entry, i) => (i === index ? { ...entry, ...patch } : entry))
    );
  }

  function removeEntry(index: number) {
    onChange(entries.filter((_, i) => i !== index));
  }

  return (
    <div className="flex flex-col gap-2">
      <Label>{label}</Label>

      {entries.length === 0 ? (
        <p className="text-xs text-muted-foreground">등록된 항목이 없습니다.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {entries.map((entry, index) => (
            <li key={index} className="flex items-center gap-2">
              <Input
                value={entry.key}
                onChange={(event) =>
                  updateEntry(index, { key: event.target.value })
                }
                placeholder={keyPlaceholder}
                aria-label={`${label} 이름 ${index + 1}`}
                className="flex-1"
              />
              <Input
                value={entry.value}
                onChange={(event) =>
                  updateEntry(index, { value: event.target.value })
                }
                placeholder={valuePlaceholder}
                aria-label={`${label} 값 ${index + 1}`}
                className="flex-1"
              />
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() => removeEntry(index)}
                aria-label={`${label} ${index + 1} 삭제`}
              >
                <X />
              </Button>
            </li>
          ))}
        </ul>
      )}

      <Button
        type="button"
        variant="outline"
        size="sm"
        className="self-start"
        onClick={() => onChange([...entries, { key: "", value: "" }])}
      >
        <Plus />
        {addLabel}
      </Button>
    </div>
  );
}
