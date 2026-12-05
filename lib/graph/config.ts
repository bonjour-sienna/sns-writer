// 그래프 동작을 결정하는 설정값. 환경변수로 덮어쓸 수 있다.

/** 검토 점수가 이 값 이상이면 통과 */
export const PASS_SCORE = Number(process.env.PASS_SCORE ?? 8);

/** writer 노드가 실행될 수 있는 최대 횟수 (최초 작성 + 재작성 포함) */
export const MAX_REVISIONS = Number(process.env.MAX_REVISIONS ?? 3);

/** LangGraph 프레임워크 차원의 안전장치 (노드 실행 총 횟수 상한) */
export const RECURSION_LIMIT = 20;

/** 글을 쓰는 모델 */
export const WRITER_MODEL = process.env.WRITER_MODEL ?? "claude-sonnet-5-5";

/** 분류(router)와 검토(reviewer)에 쓰는 가볍고 빠른 모델 */
export const FAST_MODEL = process.env.FAST_MODEL ?? "claude-haiku-5-5";
