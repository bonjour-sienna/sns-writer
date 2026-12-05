import { HumanMessage } from "@langchain/core/messages";
import * as z from "zod";

import { PLATFORMS } from "./state";

export const GenerateRequest = z.object({
  topic: z.string().trim().min(2, "주제를 2자 이상 입력하세요").max(500),
  tone: z.string().trim().min(1).max(30).default("친근한"),
  platform: z.enum(PLATFORMS).optional(),
});
export type GenerateRequest = z.infer<typeof GenerateRequest>;

/** 사용자 요청을 그래프 초기 입력으로 변환 */
export function toGraphInput(req: GenerateRequest) {
  return {
    topic: req.topic,
    tone: req.tone,
    platform: req.platform,
    messages: [
      new HumanMessage(`다음 주제로 게시글을 작성해 주세요.\n주제: ${req.topic}\n톤: ${req.tone}`),
    ],
  };
}
