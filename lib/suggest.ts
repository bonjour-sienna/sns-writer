import { HumanMessage, SystemMessage } from "@langchain/core/messages";
import * as z from "zod";

import { PLATFORMS } from "./graph/state";
import { getFastModel } from "./models";

export const SUGGEST_COUNT = 4;

export const SuggestRequest = z.object({
  platform: z.enum(PLATFORMS).optional(),
  tone: z.string().trim().max(30).optional(),
  // 이미 보여준 주제 (중복 방지)
  exclude: z.array(z.string().max(200)).max(40).default([]),
});
export type SuggestRequest = z.infer<typeof SuggestRequest>;

// API 호출이 실패해도 화면이 비지 않도록 쓰는 기본 추천
export const FALLBACK_TOPICS = [
  "주니어 개발자가 첫 코드 리뷰에서 배운 3가지",
  "비 오는 날 집에서 즐기는 홈카페",
  "퇴근 후 30분, 나만의 루틴 만들기",
  "처음 가보는 동네 산책 코스 추천",
];

const CATEGORIES = [
  "일상", "커리어", "여행", "음식·요리", "IT·테크", "건강·운동", "재테크", "자기계발",
  "취미", "반려동물", "환경·지속가능성", "문화생활", "인간관계", "공부법", "인테리어", "육아",
];

const PLATFORM_HINT: Record<(typeof PLATFORMS)[number], string> = {
  blog: "블로그에 어울리는, 정보를 깊이 있게 풀어낼 수 있는 주제",
  instagram: "인스타그램에 어울리는, 짧고 감성적이거나 공감을 부르는 주제",
  linkedin: "링크드인에 어울리는, 커리어·업무 인사이트를 나눌 수 있는 주제",
};

function season(month: number) {
  if (month >= 3 && month <= 5) return "봄";
  if (month >= 6 && month <= 8) return "여름";
  if (month >= 9 && month <= 11) return "가을";
  return "겨울";
}

/** 매번 다른 카테고리를 섞어서 추천이 반복되지 않게 한다 */
function pickCategories(n: number) {
  return [...CATEGORIES].sort(() => Math.random() - 0.5).slice(0, n);
}

const SuggestSchema = z.object({
  topics: z
    .array(z.string().describe("20~40자 내외의 구체적인 게시글 주제 한 문장"))
    .describe(`서로 다른 주제 ${SUGGEST_COUNT}개`),
});

export async function suggestTopics(req: SuggestRequest): Promise<string[]> {
  const now = new Date();
  const month = now.getMonth() + 1;
  const categories = pickCategories(SUGGEST_COUNT);

  const llm = getFastModel().withStructuredOutput(SuggestSchema, { method: "jsonSchema" });
  const result = await llm.invoke([
    new SystemMessage(
      `당신은 SNS 콘텐츠 기획자입니다. 사람들이 바로 쓰고 싶어질 만한 게시글 주제를 추천합니다.
- 막연한 키워드가 아니라 구체적인 한 문장 주제로 (예: "재택근무 3년 차가 정착한 책상 셋업")
- 숫자, 경험, 상황이 드러나면 좋습니다
- 각 주제는 서로 다른 카테고리에서 고르세요`,
    ),
    new HumanMessage(
      [
        `게시글 주제 ${SUGGEST_COUNT}개를 추천해 주세요.`,
        `카테고리(하나씩 사용): ${categories.join(", ")}`,
        `시기: ${month}월 (${season(month)})`,
        req.platform ? `플랫폼: ${PLATFORM_HINT[req.platform]}` : "플랫폼: 블로그·인스타그램·링크드인 어디든",
        req.tone ? `톤: ${req.tone}` : "",
        req.exclude.length ? `이미 보여준 주제 (비슷한 것도 피하기):\n- ${req.exclude.join("\n- ")}` : "",
      ]
        .filter(Boolean)
        .join("\n"),
    ),
  ]);

  const topics = result.topics.map((t) => t.trim()).filter(Boolean);
  return topics.slice(0, SUGGEST_COUNT);
}
