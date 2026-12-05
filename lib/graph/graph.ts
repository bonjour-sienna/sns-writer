import { END, START, StateGraph } from "@langchain/langgraph";

import { MAX_REVISIONS, PASS_SCORE } from "./config";
import { blogWriter, finalize, instaWriter, linkedinWriter, reviewer, router } from "./nodes";
import { SnsState, type Platform, type State } from "./state";

const WRITER_BY_PLATFORM = {
  blog: "blog_writer",
  instagram: "instagram_writer",
  linkedin: "linkedin_writer",
} as const satisfies Record<Platform, string>;

/** 분기 ①: router 다음에 어느 writer로 갈지 */
function routeToWriter(state: State) {
  return WRITER_BY_PLATFORM[state.platform ?? "blog"];
}

/** 분기 ②: 검토 후 통과/반복/리밋 판단 */
export function routeAfterReview(state: State) {
  if (state.score >= PASS_SCORE) return "finalize"; // 품질 통과
  if (state.revision >= MAX_REVISIONS) return "finalize"; // 반복 리밋 도달
  return WRITER_BY_PLATFORM[state.platform ?? "blog"]; // 다시 쓰기
}

export const graph = new StateGraph(SnsState)
  .addNode("router", router)
  .addNode("blog_writer", blogWriter)
  .addNode("instagram_writer", instaWriter)
  .addNode("linkedin_writer", linkedinWriter)
  .addNode("reviewer", reviewer)
  .addNode("finalize", finalize)

  .addEdge(START, "router")
  .addConditionalEdges("router", routeToWriter, [
    "blog_writer",
    "instagram_writer",
    "linkedin_writer",
  ])
  .addEdge("blog_writer", "reviewer")
  .addEdge("instagram_writer", "reviewer")
  .addEdge("linkedin_writer", "reviewer")
  .addConditionalEdges("reviewer", routeAfterReview, [
    "finalize",
    "blog_writer",
    "instagram_writer",
    "linkedin_writer",
  ])
  .addEdge("finalize", END)
  .compile();
