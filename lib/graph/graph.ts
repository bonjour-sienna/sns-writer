import { END, START, StateGraph } from "@langchain/langgraph";

import { MAX_REVISIONS, PASS_SCORE } from "./config";
import {
  blogReviewer,
  blogStyleReviewer,
  blogWriter,
  finalize,
  instaReviewer,
  instaStyleReviewer,
  instaWriter,
  linkedinReviewer,
  linkedinStyleReviewer,
  linkedinWriter,
  reviewMerge,
  router,
} from "./nodes";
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
  .addNode("blog_reviewer", blogReviewer)
  .addNode("instagram_reviewer", instaReviewer)
  .addNode("linkedin_reviewer", linkedinReviewer)
  .addNode("blog_style_reviewer", blogStyleReviewer)
  .addNode("instagram_style_reviewer", instaStyleReviewer)
  .addNode("linkedin_style_reviewer", linkedinStyleReviewer)
  .addNode("review_merge", reviewMerge)
  .addNode("finalize", finalize)

  .addEdge(START, "router")
  .addConditionalEdges("router", routeToWriter, [
    "blog_writer",
    "instagram_writer",
    "linkedin_writer",
  ])

  // 병렬 검토: writer 하나에서 엣지 두 개가 나가므로 그 플랫폼의 검토자와 문체 검토자가 같은 단계에서 동시에 실행된다
  .addEdge("blog_writer", "blog_reviewer")
  .addEdge("blog_writer", "blog_style_reviewer")
  .addEdge("instagram_writer", "instagram_reviewer")
  .addEdge("instagram_writer", "instagram_style_reviewer")
  .addEdge("linkedin_writer", "linkedin_reviewer")
  .addEdge("linkedin_writer", "linkedin_style_reviewer")

  // 두 검토자가 같은 단계에서 끝나므로 review_merge는 다음 단계에 한 번만 실행된다
  .addEdge("blog_reviewer", "review_merge")
  .addEdge("instagram_reviewer", "review_merge")
  .addEdge("linkedin_reviewer", "review_merge")
  .addEdge("blog_style_reviewer", "review_merge")
  .addEdge("instagram_style_reviewer", "review_merge")
  .addEdge("linkedin_style_reviewer", "review_merge")

  .addConditionalEdges("review_merge", routeAfterReview, [
    "finalize",
    "blog_writer",
    "instagram_writer",
    "linkedin_writer",
  ])
  .addEdge("finalize", END)
  .compile();
