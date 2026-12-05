// 그래프 동작을 결정하는 설정값. 환경변수로 덮어쓸 수 있다.

/** 환경변수를 1 이상의 정수로 읽는다. 비어 있거나 잘못된 값이면 기본값을 쓴다. */
function intEnv(name: string, fallback: number) {
  const raw = process.env[name]?.trim();
  if (!raw) return fallback;
  const value = Number(raw);
  if (Number.isInteger(value) && value >= 1) return value;
  console.warn(`[config] ${name}="${raw}" 는 1 이상의 정수가 아니어서 기본값 ${fallback}을 사용합니다.`);
  return fallback;
}

/** 검토 점수가 이 값 이상이면 통과 (점수는 1~10이므로 11 이상이면 절대 통과하지 못한다 → 리밋 테스트용) */
export const PASS_SCORE = intEnv("PASS_SCORE", 8);

/** writer 노드가 실행될 수 있는 최대 횟수 (최초 작성 + 재작성 포함) */
export const MAX_REVISIONS = intEnv("MAX_REVISIONS", 3);

/**
 * LangGraph 프레임워크 차원의 안전장치 (노드 실행 총 횟수 상한).
 * 정상 실행은 router + (writer + reviewer) × MAX_REVISIONS + finalize 를 넘지 않으므로 거기에 여유분만 더한다.
 */
export const RECURSION_LIMIT = 2 * MAX_REVISIONS + 2 + 3;

/** 글을 쓰는 모델 */
export const WRITER_MODEL = process.env.WRITER_MODEL?.trim() || "claude-sonnet-5-5";

/** 분류(router)와 검토(reviewer)에 쓰는 가볍고 빠른 모델 */
export const FAST_MODEL = process.env.FAST_MODEL?.trim() || "claude-haiku-5-5";
