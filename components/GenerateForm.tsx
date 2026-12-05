"use client";

import { useState } from "react";

import type { GenerateRequest } from "@/lib/graph/input";
import type { Platform } from "@/lib/graph/state";
import { PLATFORM_LABEL, TONES } from "./labels";
import { useSuggestions } from "./useSuggestions";

type Props = {
  disabled: boolean;
  /** 글 생성이 끝나면 resolve 된다 */
  onSubmit: (req: GenerateRequest) => Promise<void>;
};

const PLATFORM_OPTIONS = [
  { value: "", label: "자동 선택" },
  ...Object.entries(PLATFORM_LABEL).map(([value, label]) => ({ value, label })),
];

export function GenerateForm({ disabled, onSubmit }: Props) {
  const [topic, setTopic] = useState("");
  const [tone, setTone] = useState<string>(TONES[0]);
  const [platform, setPlatform] = useState("");

  const platformValue = (platform || undefined) as Platform | undefined;
  const suggestions = useSuggestions({ platform: platformValue, tone });
  const refreshSuggestions = (p = platformValue) => suggestions.refresh({ platform: p, tone });

  // 추천 주제는 생성이 끝나도 그대로 둔다 (바꾸려면 "다른 주제" 버튼 또는 플랫폼 변경)
  async function submit(t: string) {
    await onSubmit({ topic: t, tone, platform: platformValue });
  }

  return (
    <form
      className="space-y-5 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900"
      onSubmit={(e) => {
        e.preventDefault();
        void submit(topic);
      }}
    >
      <div>
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium">주제</span>
          <textarea
            required
            minLength={2}
            maxLength={500}
            rows={3}
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="직접 입력하거나 아래 추천 주제를 눌러보세요"
            className="w-full resize-none rounded-lg border border-zinc-300 bg-transparent px-3 py-2 text-sm outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-500/20 dark:border-zinc-700"
          />
        </label>

        <div className="mt-3">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-medium text-zinc-500">✨ 추천 주제 · 누르면 주제란에 입력돼요</span>
            <button
              type="button"
              onClick={() => refreshSuggestions()}
              disabled={suggestions.loading}
              className="text-xs text-violet-600 hover:underline disabled:opacity-40 dark:text-violet-400"
            >
              ↻ 다른 주제
            </button>
          </div>

          <div className="flex flex-col gap-1.5">
            {suggestions.loading
              ? Array.from({ length: 4 }, (_, i) => (
                  <div
                    key={i}
                    className="h-8 animate-pulse rounded-lg bg-zinc-100 dark:bg-zinc-800"
                    style={{ width: `${70 + ((i * 37) % 30)}%` }}
                  />
                ))
              : suggestions.topics.map((t) => (
                  <button
                    key={t}
                    type="button"
                    disabled={disabled}
                    aria-pressed={topic === t}
                    onClick={() => setTopic(t)} // 주제란만 채우고, 생성은 버튼으로
                    className={`rounded-lg border px-3 py-1.5 text-left text-sm transition disabled:cursor-not-allowed disabled:opacity-50 ${
                      topic === t
                        ? "border-violet-500 bg-violet-50 font-medium text-violet-700 dark:bg-violet-500/10 dark:text-violet-300"
                        : "border-zinc-200 text-zinc-700 hover:border-violet-400 hover:bg-violet-50 hover:text-violet-700 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-violet-500/10 dark:hover:text-violet-300"
                    }`}
                  >
                    {t}
                  </button>
                ))}
          </div>
        </div>
      </div>

      <div>
        <span className="mb-1.5 block text-sm font-medium">플랫폼</span>
        <div className="grid grid-cols-4 gap-2">
          {PLATFORM_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => {
                if (opt.value === platform) return;
                setPlatform(opt.value);
                refreshSuggestions((opt.value || undefined) as Platform | undefined); // 플랫폼에 맞는 주제로 다시 추천
              }}
              className={`rounded-lg border px-2 py-2 text-sm transition ${
                platform === opt.value
                  ? "border-violet-500 bg-violet-50 font-semibold text-violet-700 dark:bg-violet-500/10 dark:text-violet-300"
                  : "border-zinc-300 hover:border-zinc-400 dark:border-zinc-700"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <label className="block">
        <span className="mb-1.5 block text-sm font-medium">톤</span>
        <select
          value={tone}
          onChange={(e) => setTone(e.target.value)}
          className="w-full rounded-lg border border-zinc-300 bg-transparent px-3 py-2 text-sm outline-none focus:border-violet-500 dark:border-zinc-700"
        >
          {TONES.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
      </label>

      <button
        type="submit"
        disabled={disabled || topic.trim().length < 2}
        className="w-full rounded-lg bg-violet-600 py-2.5 text-sm font-semibold text-white transition hover:bg-violet-700 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {disabled ? "작성 중…" : "글 생성하기"}
      </button>
    </form>
  );
}
