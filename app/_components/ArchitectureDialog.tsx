"use client";

import Image from "next/image";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface ArchitectureDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ArchitectureDialog({
  open,
  onOpenChange,
}: ArchitectureDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle>Architecture</DialogTitle>
          <DialogDescription>
            AI Chat과 MCP Host가 어떻게 연결되는지 한눈에 볼 수 있습니다.
          </DialogDescription>
        </DialogHeader>
        <div className="overflow-hidden rounded-lg border border-border/70 bg-white">
          <Image
            src="/docs/system-architecture.jpg"
            alt="AI Chat + MCP Host Architecture"
            width={1600}
            height={1000}
            className="h-auto w-full"
            sizes="(max-width: 768px) 100vw, 896px"
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}
