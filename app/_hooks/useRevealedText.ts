"use client";

import { useEffect, useRef, useState } from "react";

const STREAM_CHARS_PER_TICK = 2;
const STREAM_TICK_MS = 18;
const CATCH_UP_CHARS_PER_TICK = 24;
const CATCH_UP_TICK_MS = 12;

/**
 * 네트워크 청크가 커도 ChatGPT처럼 글자가 흘러나오도록 표시 길이를 따라잡는다.
 * 스트리밍이 끝나면 남은 글자를 빠르게 채운 뒤 원문과 동기화한다.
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
        if (!isStreaming) {
          lengthRef.current = target.length;
          setRevealed(target);
          return;
        }
        timer = setTimeout(pump, STREAM_TICK_MS);
        return;
      }

      const step = isStreaming ? STREAM_CHARS_PER_TICK : CATCH_UP_CHARS_PER_TICK;
      const delay = isStreaming ? STREAM_TICK_MS : CATCH_UP_TICK_MS;
      lengthRef.current = Math.min(lengthRef.current + step, target.length);
      setRevealed(target.slice(0, lengthRef.current));
      timer = setTimeout(pump, delay);
    };

    timer = setTimeout(pump, 0);

    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [target, isStreaming]);

  if (!isStreaming && revealed.length >= target.length) {
    return target;
  }
  return revealed;
}
