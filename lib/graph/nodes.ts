import { AIMessage, HumanMessage, SystemMessage } from "@langchain/core/messages";
import * as z from "zod";

import { getFastModel, getReviewerModel, getWriterModel } from "../models";
import { MAX_REVISIONS, PASS_SCORE } from "./config";
import {
  PLATFORM_REVIEWER_PROMPTS,
  PLATFORM_RULES,
  ROUTER_PROMPT,
  STYLE_REVIEWER_PROMPT,
  WRITER_PROMPTS,
} from "./prompts";
import { PLATFORMS, type Platform, type State, type Update } from "./state";

/* ───────────────────────── router ───────────────────────── */

const RouteSchema = z.object({
  platform: z.enum(PLATFORMS).describe("가장 잘 맞는 플랫폼"),
  reason: z.string().describe("그렇게 고른 이유 한 문장"),
});

export async function router(state: State): Promise<Update> {
  if (state.platform) {
    return {
      trace: [{ node: "router", note: `사용자 선택: ${state.platform}` }],
    };
  }

  // 구조화 출력(JSON Schema)으로 플랫폼을 고르게 한다
  const llm = getFastModel().withStructuredOutput(RouteSchema, { method: "jsonSchema" });
  const result = await llm.invoke([
    new SystemMessage(ROUTER_PROMPT),
    new HumanMessage(`주제: ${state.topic}\n톤: ${state.tone}`),
  ]);

  return {
    platform: result.platform,
    trace: [{ node: "router", note: `자동 선택: ${result.platform} (${result.reason})` }],
  };
}

/* ───────────────────────── writers ───────────────────────── */

/** 플랫폼별 writer 노드를 만드는 팩토리 */
function makeWriter(platform: Platform) {
  return async function writer(state: State): Promise<Update> {
    // state.messages 에는 [최초 요청, 초안1, 피드백1, 초안2, 피드백2 ...] 가 쌓여 있다.
    // 덕분에 재작성할 때 이전 초안과 검토 피드백을 그대로 참고할 수 있다.
    const response = await getWriterModel().invoke([
      new SystemMessage(WRITER_PROMPTS[platform]),
      ...state.messages,
    ]);
    const draft = response.text.trim();
    const attempt = state.revision + 1;

    return {
      draft,
      messages: [new AIMessage({ content: draft, name: "writer" })],
      revision: 1, // 합산 리듀서 → 누적 시도 횟수
      trace: [{ node: `${platform}_writer`, note: `${attempt}차 초안 작성 (${draft.length}자)` }],
    };
  };
}

export const blogWriter = makeWriter("blog");
export const instaWriter = makeWriter("instagram");
export const linkedinWriter = makeWriter("linkedin");

/* ───────────────────────── reviewers ───────────────────────── */

const ReviewSchema = z.object({
  score: z.number().int().describe("1~10 사이 정수 점수"),
  feedback: z.string().describe("다음 버전에서 고칠 점 (구체적인 지시문 1~4개)"),
});

async function review(systemPrompt: string, userPrompt: string) {
  const llm = getReviewerModel().withStructuredOutput(ReviewSchema, { method: "jsonSchema" });
  const result = await llm.invoke([new SystemMessage(systemPrompt), new HumanMessage(userPrompt)]);
  return {
    score: Math.min(10, Math.max(1, Math.round(result.score))),
    feedback: result.feedback,
  };
}

/** 플랫폼별 검토자 노드를 만드는 팩토리: 그 플랫폼의 작성 규칙과 독자 관점에서 채점한다 */
function makePlatformReviewer(platform: Platform) {
  return async function platformReviewer(state: State): Promise<Update> {
    const { score, feedback } = await review(
      PLATFORM_REVIEWER_PROMPTS[platform],
      [
        `주제: ${state.topic}`,
        `\n--- 작성 규칙 ---\n${PLATFORM_RULES[platform]}`,
        `\n--- 초안 (${state.draft.length}자) ---\n${state.draft}`,
      ].join("\n"),
    );
    return {
      platformScore: score,
      platformFeedback: feedback,
      trace: [{ node: `${platform}_reviewer`, note: `${score}점 — ${feedback}` }],
    };
  };
}

export const blogReviewer = makePlatformReviewer("blog");
export const instaReviewer = makePlatformReviewer("instagram");
export const linkedinReviewer = makePlatformReviewer("linkedin");

/** 공통 문체 검토자: 플랫폼과 무관하게 AI스러운 단어·말투와 요청 톤을 본다 */
export async function styleReviewer(state: State): Promise<Update> {
  const { score, feedback } = await review(
    STYLE_REVIEWER_PROMPT,
    [
      `요청 톤: ${state.tone}`,
      `\n--- 작성 규칙 (지켜야 하는 조건, 평가 대상 아님) ---\n${PLATFORM_RULES[state.platform ?? "blog"]}`,
      `\n--- 초안 ---\n${state.draft}`,
    ].join("\n"),
  );
  return {
    styleScore: score,
    styleFeedback: feedback,
    trace: [{ node: "style_reviewer", note: `${score}점 — ${feedback}` }],
  };
}

/** 두 검토 결과를 합친다. 둘 다 기준을 넘어야 통과이므로 종합 점수는 둘 중 낮은 점수다. */
export function reviewMerge(state: State): Update {
  const score = Math.min(state.platformScore, state.styleScore);
  const feedback = `[플랫폼 검토 ${state.platformScore}/10]\n${state.platformFeedback}\n\n[문체 검토 ${state.styleScore}/10]\n${state.styleFeedback}`;
  // 동점이면 피드백을 더 많이 반영한 최신 초안을 택한다
  const isBest = score >= state.bestScore;

  return {
    score,
    feedback,
    ...(isBest ? { bestDraft: state.draft, bestScore: score, bestFeedback: feedback } : {}),
    // 피드백을 사람(편집자) 메시지로 쌓아두면 다음 writer가 이를 보고 고쳐 쓴다
    messages: [
      new HumanMessage({
        content: `${feedback}\n\n두 검토의 피드백을 모두 반영해 개선된 전체 본문을 다시 써 주세요.`,
        name: "reviewer",
      }),
    ],
    trace: [
      {
        node: "review_merge",
        note: `종합 ${score}점 (플랫폼 ${state.platformScore}점 · 문체 ${state.styleScore}점 중 낮은 점수)`,
      },
    ],
  };
}

/* ───────────────────────── finalize ───────────────────────── */

export function finalize(state: State): Update {
  if (state.score >= PASS_SCORE) {
    return {
      passed: true,
      trace: [{ node: "finalize", note: `통과 (${state.score}점, ${state.revision}회 시도)` }],
    };
  }

  // 리밋 도달: 마지막 초안이 이전 초안보다 점수가 낮으면 가장 점수가 높았던 초안으로 되돌린다
  if (state.bestScore > state.score) {
    return {
      passed: false,
      draft: state.bestDraft,
      score: state.bestScore,
      feedback: state.bestFeedback,
      trace: [
        {
          node: "finalize",
          note: `반복 리밋 ${MAX_REVISIONS}회 도달 — 마지막 초안(${state.score}점) 대신 가장 점수가 높았던 초안을 결과로 사용 (${state.bestScore}점)`,
        },
      ],
    };
  }

  return {
    passed: false,
    trace: [
      {
        node: "finalize",
        note: `반복 리밋 ${MAX_REVISIONS}회 도달 — 마지막 초안을 결과로 사용 (${state.score}점)`,
      },
    ],
  };
}
