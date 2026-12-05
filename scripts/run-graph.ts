/**
 * 그래프를 콘솔에서 단독 실행해 분기·반복·리듀서 동작을 확인하는 스크립트.
 *
 *   npx tsx --env-file=.env.local scripts/run-graph.ts "주제" [blog|instagram|linkedin] [톤]
 *   PASS_SCORE=11 npx tsx --env-file=.env.local scripts/run-graph.ts "주제" instagram   # 리밋 테스트
 */
import { RECURSION_LIMIT } from "../lib/graph/config";
import { graph } from "../lib/graph/graph";
import { GenerateRequest, toGraphInput } from "../lib/graph/input";

async function main() {
  const [topic = "재택근무 생산성을 높이는 아침 루틴", platform, tone] = process.argv.slice(2);
  const req = GenerateRequest.parse({ topic, platform: platform || undefined, tone });

  console.log("▶ 입력:", req, "\n");

  let final: Record<string, unknown> = {};
  const stream = await graph.stream(toGraphInput(req), {
    streamMode: ["updates", "values"],
    recursionLimit: RECURSION_LIMIT,
  });

  for await (const [mode, chunk] of stream) {
    if (mode === "values") {
      final = chunk as Record<string, unknown>;
      continue;
    }
    for (const [node, update] of Object.entries(chunk as Record<string, { trace?: { note: string }[] }>)) {
      for (const t of update?.trace ?? []) console.log(`● ${node.padEnd(16)} ${t.note}`);
    }
  }

  const messages = final.messages as { name?: string }[];
  const trace = final.trace as { node: string }[];
  const writerRuns = trace.filter((t) => t.node.endsWith("_writer")).length;
  const reviewerRuns = trace.filter((t) => t.node === "review_merge").length; // 피드백 메시지는 review_merge가 한 번씩 쌓는다

  console.log("\n──────── 최종 결과 ────────");
  console.log(final.draft);
  console.log("\n──────── 검증 ────────");
  console.log(
    `platform=${final.platform} score=${final.score} (플랫폼 ${final.platformScore} · 문체 ${final.styleScore}) passed=${final.passed}`,
  );
  console.log(`revision(합산 리듀서)=${final.revision}  writer 실행=${writerRuns}`);
  console.log(
    `messages(메시지 리듀서)=${messages.length}  기대값=1(요청)+${writerRuns}+${reviewerRuns}=${1 + writerRuns + reviewerRuns}`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
