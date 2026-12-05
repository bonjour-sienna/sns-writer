import { ChatAnthropic } from "@langchain/anthropic";

import { FAST_MODEL, REVIEWER_MODEL, WRITER_MODEL } from "./graph/config";

// 모델은 처음 쓸 때 만든다 (빌드 시점에는 API 키가 없을 수 있음)
let writerModel: ChatAnthropic | undefined;
let reviewerModel: ChatAnthropic | undefined;
let fastModel: ChatAnthropic | undefined;

/** 글을 쓰는 모델 */
export function getWriterModel() {
  writerModel ??= new ChatAnthropic({ model: WRITER_MODEL, maxTokens: 4000 });
  return writerModel;
}

/** 초안을 검토하는 모델 */
export function getReviewerModel() {
  reviewerModel ??= new ChatAnthropic({ model: REVIEWER_MODEL, maxTokens: 1500 });
  return reviewerModel;
}

/** 분류·추천에 쓰는 가볍고 빠른 모델 */
export function getFastModel() {
  fastModel ??= new ChatAnthropic({ model: FAST_MODEL, maxTokens: 1500 });
  return fastModel;
}
