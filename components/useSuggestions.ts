"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import type { Platform } from "@/lib/graph/state";

type Options = { platform?: Platform; tone?: string };

/** LLM 추천 주제를 불러오고, 이미 보여준 주제는 다음 요청에서 제외시킨다 */
export function useSuggestions(initial: Options) {
  const [topics, setTopics] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  const shownRef = useRef<string[]>([]);
  const abortRef = useRef<AbortController | null>(null);

  const load = useCallback(async ({ platform, tone }: Options) => {
    abortRef.current?.abort();
    const abort = new AbortController();
    abortRef.current = abort;

    try {
      const res = await fetch("/api/suggest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ platform, tone, exclude: shownRef.current.slice(-20) }),
        signal: abort.signal,
      });
      const data: { topics: string[] } = await res.json();
      shownRef.current = [...shownRef.current, ...data.topics].slice(-40);
      setTopics(data.topics);
      setLoading(false);
    } catch (err) {
      if ((err as Error).name !== "AbortError") setLoading(false);
    }
  }, []);

  /** 이벤트 핸들러에서 호출: 플랫폼 변경, 생성 완료, "다른 주제" 버튼 */
  const refresh = useCallback(
    (opts: Options) => {
      setLoading(true);
      void load(opts);
    },
    [load],
  );

  // 처음 열 때 한 번
  const initialRef = useRef(initial);
  useEffect(() => {
    void load(initialRef.current);
    return () => abortRef.current?.abort();
  }, [load]);

  return { topics, loading, refresh };
}
