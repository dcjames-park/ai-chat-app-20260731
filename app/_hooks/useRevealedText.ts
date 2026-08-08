"use client";

import { useEffect, useRef, useState } from "react";

const CHARS_PER_TICK = 2;
const TICK_MS = 16;

/**
 * 네트워크 청크가 커도 ChatGPT처럼 글자가 흘러나오도록 표시 길이를 따라잡는다.
 * 스트리밍이 끝나도 남은 글자는 같은 속도로 이어서 보여 준다.
 */
export function useRevealedText(target: string, isStreaming: boolean): string {
  const [revealed, setRevealed] = useState(() => (isStreaming ? "" : target));
  const lengthRef = useRef(isStreaming ? 0 : target.length);

  useEffect(() => {
    if (lengthRef.current > target.length) {
      lengthRef.current = 0;
    }

    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const pump = () => {
      if (cancelled) return;

      if (lengthRef.current >= target.length) {
        setRevealed(target);
        if (isStreaming) {
          timer = setTimeout(pump, TICK_MS);
        }
        return;
      }

      lengthRef.current = Math.min(
        lengthRef.current + CHARS_PER_TICK,
        target.length
      );
      setRevealed(target.slice(0, lengthRef.current));
      timer = setTimeout(pump, TICK_MS);
    };

    timer = setTimeout(pump, 0);

    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [target, isStreaming]);

  return revealed;
}
