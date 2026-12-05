// 글자 수·해시태그·이모지·소제목처럼 "셀 수 있는" 규칙은 LLM이 아니라 코드로 센다.
// LLM은 글자 수를 자주 틀리게 세므로, 여기서 잰 값을 검토자에게 사실로 넘기고 점수에도 반영한다.
import type { Platform } from "./state";

type Range = readonly [min: number, max: number];

/** 플랫폼별 수치 기준. 작성 규칙 문구(prompts.ts)와 자동 측정이 같은 값을 쓴다. */
export const LIMITS = {
  blog: { chars: [800, 1200], headings: [2, 4] },
  instagram: { chars: [0, 300], hashtags: [5, 10], emojis: [0, 3] },
  linkedin: { chars: [400, 700], hashtags: [0, 3], emojis: [0, 2] },
} as const satisfies Record<Platform, { chars: Range; hashtags?: Range; emojis?: Range; headings?: Range }>;

const HASHTAG = /#[^\s#]+/g;
const EMOJI = /\p{Extended_Pictographic}/gu;
const HEADING = /^##\s+\S/gm;

export type Measurement = { label: string; value: number; range: Range; ok: boolean };

/** 본문 = 해시태그를 뺀 나머지 (공백 포함 글자 수) */
function bodyLength(draft: string) {
  return draft.replace(HASHTAG, "").trim().length;
}

function measure(label: string, value: number, range: Range): Measurement {
  return { label, value, range, ok: value >= range[0] && value <= range[1] };
}

export function measureDraft(platform: Platform, draft: string): Measurement[] {
  const limits: { chars: Range; hashtags?: Range; emojis?: Range; headings?: Range } = LIMITS[platform];
  const result = [measure("본문 글자 수(해시태그 제외, 공백 포함)", bodyLength(draft), limits.chars)];
  if (limits.headings) result.push(measure("소제목(##) 개수", draft.match(HEADING)?.length ?? 0, limits.headings));
  if (limits.hashtags) result.push(measure("해시태그 개수", draft.match(HASHTAG)?.length ?? 0, limits.hashtags));
  if (limits.emojis) result.push(measure("이모지 개수", draft.match(EMOJI)?.length ?? 0, limits.emojis));
  return result;
}

export function formatRange([min, max]: Range) {
  return min === 0 ? `${max} 이하` : `${min}~${max}`;
}

/** 검토자 프롬프트와 피드백에 넣을 측정 결과 문구 */
export function formatMeasurements(ms: Measurement[]) {
  return ms
    .map((m) => `- ${m.label}: ${m.value} (기준 ${formatRange(m.range)}) ${m.ok ? "✓" : "✗ 기준 위반"}`)
    .join("\n");
}
