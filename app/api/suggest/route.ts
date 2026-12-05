import { checkRateLimit, clientIp } from "@/lib/rate-limit";
import { FALLBACK_TOPICS, suggestTopics, SuggestRequest } from "@/lib/suggest";

export const maxDuration = 30;

// 매번 새 추천을 받아야 하므로 캐시되지 않는 POST로 둔다
export async function POST(req: Request) {
  // 호출 제한을 넘으면 LLM을 부르지 않고 기본 주제로 응답한다 (화면은 비지 않게)
  if (!checkRateLimit("suggest", clientIp(req)).ok) {
    return Response.json({ topics: FALLBACK_TOPICS, source: "fallback" });
  }

  const parsed = SuggestRequest.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return Response.json({ error: "잘못된 요청입니다" }, { status: 400 });
  }

  try {
    const topics = await suggestTopics(parsed.data);
    if (topics.length === 0) throw new Error("빈 추천 결과");
    return Response.json({ topics, source: "llm" });
  } catch (err) {
    console.error(err);
    // 추천은 부가 기능이므로 실패해도 기본 주제로 응답한다
    return Response.json({ topics: FALLBACK_TOPICS, source: "fallback" });
  }
}
