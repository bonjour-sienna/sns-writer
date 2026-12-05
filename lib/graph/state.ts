import { MessagesValue, ReducedValue, StateSchema } from "@langchain/langgraph";
import * as z from "zod";

export const PLATFORMS = ["blog", "instagram", "linkedin"] as const;
export type Platform = (typeof PLATFORMS)[number];

export const TraceEntry = z.object({
  node: z.string(),
  note: z.string(),
});
export type TraceEntry = z.infer<typeof TraceEntry>;

/**
 * 그래프 전체가 공유하는 State.
 *
 * 리듀서 3종류를 모두 사용한다.
 * - 메시지 리듀서(MessagesValue): writer ↔ reviewer 대화를 계속 덧붙인다.
 * - 커스텀 리듀서(ReducedValue): revision은 합산, trace는 배열 이어붙이기.
 * - 기본(덮어쓰기): 나머지 필드는 마지막에 쓴 값이 남는다.
 */
export const SnsState = new StateSchema({
  // 메시지 리듀서
  messages: MessagesValue,

  // 사용자 입력
  topic: z.string(),
  tone: z.string().default("친근한"),
  platform: z.enum(PLATFORMS).optional(),

  // 결과 (덮어쓰기)
  draft: z.string().default(""),

  // 두 검토자가 같은 단계에서 동시에 실행되므로 각자 자기 필드에만 쓴다
  platformScore: z.number().default(0),
  platformFeedback: z.string().default(""),
  styleScore: z.number().default(0),
  styleFeedback: z.string().default(""),

  // review_merge가 두 검토를 합친 결과 (score = 둘 중 낮은 점수)
  score: z.number().default(0),
  feedback: z.string().default(""),
  passed: z.boolean().default(false),

  // 지금까지 가장 높은 점수를 받은 초안 (리밋에 걸리면 마지막 초안 대신 이것을 결과로 쓴다)
  bestDraft: z.string().default(""),
  bestScore: z.number().default(0),
  bestFeedback: z.string().default(""),

  // writer가 실행될 때마다 1을 반환 → 합산되어 시도 횟수가 된다
  revision: new ReducedValue(z.number().default(0), {
    inputSchema: z.number(),
    reducer: (current: number, update: number) => current + update,
  }),

  // 노드 실행 로그 (UI 타임라인용)
  trace: new ReducedValue(z.array(TraceEntry).default(() => []), {
    inputSchema: z.array(TraceEntry),
    reducer: (current: TraceEntry[], update: TraceEntry[]) => current.concat(update),
  }),
});

export type State = typeof SnsState.State;
export type Update = typeof SnsState.Update;
