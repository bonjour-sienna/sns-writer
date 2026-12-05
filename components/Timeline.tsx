"use client";

import type { StreamEvent } from "@/lib/events";
import { NODE_LABEL } from "./labels";

type NodeEvent = Extract<StreamEvent, { type: "node" }>;

function dotColor(node: string) {
  if (node.endsWith("_reviewer")) return "bg-amber-500";
  if (node === "review_merge") return "bg-orange-500";
  if (node === "finalize") return "bg-emerald-500";
  if (node === "router") return "bg-sky-500";
  return "bg-violet-500";
}

function ScoreBadge({ score, passScore }: { score: number; passScore: number }) {
  const ok = score >= passScore;
  return (
    <span
      className={`ml-2 rounded-full px-2 py-0.5 text-xs font-semibold ${
        ok
          ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
          : "bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300"
      }`}
    >
      {score}/10
    </span>
  );
}

export function Timeline({
  events,
  running,
  passScore,
}: {
  events: NodeEvent[];
  running: boolean;
  passScore: number;
}) {
  if (events.length === 0 && !running) return null;

  return (
    <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
      <h2 className="mb-4 text-sm font-semibold text-zinc-500">그래프 실행 과정</h2>
      <ol className="relative space-y-4 border-l border-zinc-200 pl-5 dark:border-zinc-700">
        {events.map((ev, i) => (
          <li key={i} className="relative">
            <span
              className={`absolute -left-[26px] top-1.5 h-2.5 w-2.5 rounded-full ring-4 ring-white dark:ring-zinc-900 ${dotColor(ev.node)}`}
            />
            <div className="flex items-center text-sm font-medium">
              {NODE_LABEL[ev.node] ?? ev.node}
              <code className="ml-2 text-xs font-normal text-zinc-400">{ev.node}</code>
              {ev.score !== undefined && <ScoreBadge score={ev.score} passScore={passScore} />}
            </div>
            {ev.trace.map((t, j) => (
              <p key={j} className="mt-0.5 text-sm whitespace-pre-wrap text-zinc-600 dark:text-zinc-400">
                {t.note}
              </p>
            ))}
            {ev.draft && (
              <details className="mt-1.5 text-sm">
                <summary className="cursor-pointer text-xs text-violet-600 dark:text-violet-400">
                  이 초안 보기
                </summary>
                <pre className="mt-2 max-h-60 overflow-auto rounded-lg bg-zinc-50 p-3 font-sans text-xs whitespace-pre-wrap dark:bg-zinc-800">
                  {ev.draft}
                </pre>
              </details>
            )}
          </li>
        ))}
        {running && (
          <li className="relative">
            <span className="absolute -left-[26px] top-1.5 h-2.5 w-2.5 animate-ping rounded-full bg-zinc-400" />
            <p className="text-sm text-zinc-400">다음 노드 실행 중…</p>
          </li>
        )}
      </ol>
    </section>
  );
}
