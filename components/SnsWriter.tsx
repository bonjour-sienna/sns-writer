"use client";

import { useRef, useState } from "react";

import type { StreamEvent } from "@/lib/events";
import type { GenerateRequest } from "@/lib/graph/input";
import { GenerateForm } from "./GenerateForm";
import { ResultCard } from "./ResultCard";
import { Timeline } from "./Timeline";

type NodeEvent = Extract<StreamEvent, { type: "node" }>;
type DoneEvent = Extract<StreamEvent, { type: "done" }>;

const INTERRUPTED_MESSAGE =
  "글을 완성하기 전에 서버와의 연결이 끊겼습니다. 잠시 후 다시 시도해 주세요.";

export function SnsWriter({ passScore, maxRevisions }: { passScore: number; maxRevisions: number }) {
  const [running, setRunning] = useState(false);
  const [events, setEvents] = useState<NodeEvent[]>([]);
  const [result, setResult] = useState<DoneEvent | null>(null);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  async function generate(req: GenerateRequest) {
    abortRef.current?.abort();
    const abort = new AbortController();
    abortRef.current = abort;

    setRunning(true);
    setEvents([]);
    setResult(null);
    setError(null);

    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(req),
        signal: abort.signal,
      });
      if (!res.ok || !res.body) {
        const body = await res.json().catch(() => null);
        throw new Error(body?.error ?? `요청 실패 (${res.status})`);
      }

      // NDJSON 스트림을 한 줄씩 읽는다
      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      let buffer = "";
      let finished = false; // done 또는 error 이벤트를 받았는지
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += value;
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.trim()) continue;
          const event = JSON.parse(line) as StreamEvent;
          if (event.type === "node") {
            setEvents((prev) => [...prev, event]);
          } else {
            finished = true;
            if (event.type === "done") setResult(event);
            else setError(event.message);
          }
        }
      }
      // 서버 시간 초과 등으로 결과 없이 스트림만 끝난 경우
      if (!finished) setError(INTERRUPTED_MESSAGE);
    } catch (err) {
      if ((err as Error).name === "AbortError") return;
      // fetch·스트림 읽기 중 연결이 끊기면 브라우저가 TypeError를 던진다
      setError(err instanceof TypeError ? INTERRUPTED_MESSAGE : (err as Error).message);
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)]">
      <div className="space-y-6">
        <GenerateForm disabled={running} onSubmit={generate} />
        <p className="px-1 text-xs leading-relaxed text-zinc-500">
          플랫폼 검토와 문체(AI 티·플랫폼 말투) 검토 점수가 모두 <b>{passScore}점</b> 이상이면 통과합니다. 미달이면
          피드백을 반영해 다시 쓰고, 최대 <b>{maxRevisions}회</b>까지만 반복합니다.
        </p>
      </div>

      <div className="space-y-6">
        {error && (
          <div className="rounded-xl border border-rose-300 bg-rose-50 p-4 text-sm text-rose-700 dark:border-rose-500/40 dark:bg-rose-500/10 dark:text-rose-300">
            {error}
          </div>
        )}
        {result && <ResultCard result={result} maxRevisions={maxRevisions} />}
        <Timeline events={events} running={running} passScore={passScore} />
        {!running && events.length === 0 && !result && !error && (
          <div className="flex h-full min-h-60 items-center justify-center rounded-2xl border border-dashed border-zinc-300 p-6 text-center text-sm text-zinc-400 dark:border-zinc-700">
            주제를 입력하고 &lsquo;글 생성하기&rsquo;를 누르면
            <br />
            LangGraph가 어떤 노드를 거쳐 글을 완성하는지 여기에 표시됩니다.
          </div>
        )}
      </div>
    </div>
  );
}
