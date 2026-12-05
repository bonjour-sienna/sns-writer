import { ChatAnthropic } from "@langchain/anthropic";

import { FAST_MODEL, REVIEWER_MODEL, WRITER_MODEL } from "./graph/config";

// 모델은 처음 쓸 때 만든다 (빌드 시점에는 API 키가 없을 수 있음)
//
// maxTokens에는 모델이 답을 쓰기 전에 "생각"하는 토큰도 포함된다. 한도가 빠듯하면 생각만 하다가
// 한도에 걸려 본문 없이 끝나므로(stop_reason: max_tokens → 구조화 출력 파싱 실패) 넉넉하게 잡는다.
// writer는 고쳐 쓰기 횟수가 늘수록(피드백이 쌓이고, 서로 부딪치는 지적이 많을수록) 생각이 길어진다.
// 실제로 8000 한도에서 생각만 6700토큰을 써서 본문이 잘릴 뻔한 적이 있어 두 배로 잡았다.
let writerModel: ChatAnthropic | undefined;
let reviewerModel: ChatAnthropic | undefined;
let fastModel: ChatAnthropic | undefined;

/** 글을 쓰는 모델 */
export function getWriterModel() {
  writerModel ??= new ChatAnthropic({ model: WRITER_MODEL, maxTokens: 16000 });
  return writerModel;
}

/** 초안을 검토하는 모델 */
export function getReviewerModel() {
  reviewerModel ??= new ChatAnthropic({ model: REVIEWER_MODEL, maxTokens: 8000 });
  return reviewerModel;
}

/** 분류·추천에 쓰는 가볍고 빠른 모델 */
export function getFastModel() {
  fastModel ??= new ChatAnthropic({ model: FAST_MODEL, maxTokens: 4000 });
  return fastModel;
}
