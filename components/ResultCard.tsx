"use client";

import { useState } from "react";

import type { StreamEvent } from "@/lib/events";
import { PLATFORM_LABEL } from "./labels";

type Result = Extract<StreamEvent, { type: "done" }>;

export function ResultCard({ result, maxRevisions }: { result: Result; maxRevisions: number }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    await navigator.clipboard.writeText(result.draft);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <h2 className="mr-auto text-lg font-semibold">최종 결과</h2>
        <span className="rounded-full bg-zinc-100 px-2.5 py-1 text-xs dark:bg-zinc-800">
          {PLATFORM_LABEL[result.platform]}
        </span>
        <span className="rounded-full bg-zinc-100 px-2.5 py-1 text-xs dark:bg-zinc-800">
          {result.score}/10점
        </span>
        <span className="rounded-full bg-zinc-100 px-2.5 py-1 text-xs dark:bg-zinc-800">
          {result.revision}회 작성
        </span>
        {result.passed ? (
          <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
            검토 통과
          </span>
        ) : (
          <span
            title={`최대 ${maxRevisions}회까지만 쓰도록 제한되어 있어 그중 점수가 가장 높은 초안을 결과로 사용했습니다.`}
            className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-700 dark:bg-amber-500/15 dark:text-amber-300"
          >
            반복 리밋 도달
          </span>
        )}
      </div>

      <div className="rounded-xl bg-zinc-50 p-4 text-[15px] leading-relaxed whitespace-pre-wrap dark:bg-zinc-800/60">
        {result.draft}
      </div>

      {!result.passed && result.feedback && (
        <p className="mt-3 text-xs whitespace-pre-wrap text-zinc-500">
          <b>이 초안의 검토 의견</b>
          {"\n"}
          {result.feedback}
        </p>
      )}

      <button
        onClick={copy}
        className="mt-4 rounded-lg border border-zinc-300 px-4 py-2 text-sm transition hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
      >
        {copied ? "복사됨 ✓" : "본문 복사"}
      </button>
    </section>
  );
}
