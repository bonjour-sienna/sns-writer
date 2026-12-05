import { SnsWriter } from "@/components/SnsWriter";
import { MAX_REVISIONS, PASS_SCORE } from "@/lib/graph/config";

const GRAPH_DIAGRAM = `START → router ─┬─ blog_writer ──────┬─ blog_reviewer + blog_style_reviewer ───────────┐
                ├─ instagram_writer ─┼─ instagram_reviewer + instagram_style_reviewer ─┼─→ review_merge ─┬─ 통과 / 리밋 → finalize → END
                └─ linkedin_writer ──┴─ linkedin_reviewer + linkedin_style_reviewer ───┘                 └─ 미달 → 같은 writer로 다시 쓰기
                  (writer 다음에 그 플랫폼의 검토자와 문체 검토자가 동시에 실행됩니다)`;

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-10">
      <header className="mb-8">
        <p className="text-xs font-semibold tracking-wider text-violet-600 uppercase">
          LangGraph.js · Claude
        </p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight">SNS 글 작성 도우미</h1>
        <p className="mt-2 text-sm text-zinc-500">
          주제를 입력하면 플랫폼별 작성 노드로 분기해 글을 쓰고, 플랫폼별 검토자와 플랫폼별 문체 검토자가
          품질을 평가해 기준에 미달하면 다시 씁니다.
        </p>
        <details className="mt-3 text-sm">
          <summary className="cursor-pointer text-zinc-500">그래프 구조 보기</summary>
          <pre className="mt-2 overflow-x-auto rounded-lg bg-zinc-100 p-4 text-xs leading-relaxed dark:bg-zinc-900">
            {GRAPH_DIAGRAM}
          </pre>
        </details>
      </header>
      <SnsWriter passScore={PASS_SCORE} maxRevisions={MAX_REVISIONS} />
    </main>
  );
}
