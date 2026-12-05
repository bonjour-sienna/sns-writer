# SNS 글 작성 도우미 (LangGraph.js + Claude)

주제와 톤을 입력하면 **플랫폼(블로그 / 인스타그램 / 링크드인)별 작성 노드로 분기**해 글을 쓰고,
**플랫폼별 검토자**(형식·길이·독자 반응)와 **플랫폼별 문체 검토자**(AI스러운 단어·말투, 그 플랫폼다운 말투, 요청 톤)가 동시에 점수를 매깁니다. 글자 수·해시태그·이모지·소제목 개수는 LLM이 아니라 코드로 세서 검토자에게 넘기고, 기준을 어기면 통과시키지 않습니다. 두 점수 중 하나라도 기준(9점)에 못 미치면 피드백을 반영해 다시 쓰는데, 글쓰기는 **최대 5회**까지로 제한하고, 끝까지 통과하지 못하면 그중 **점수가 가장 높았던 초안**을 결과로 씁니다.
웹 화면에서 어떤 노드를 거쳤는지 실시간으로 볼 수 있습니다.

LLM이 추천하는 **추천 주제**를 누르면 주제란에 입력되고, "글 생성하기" 버튼으로 작성을 시작합니다. 추천 주제는 페이지를 열 때 한 번 받아오고, 그 뒤에는 "다른 주제" 버튼을 누를 때만 (선택된 플랫폼·톤에 맞춰) 바뀝니다.

## 그래프 구조

```mermaid
flowchart LR
    START((START)) --> router
    router -- blog --> blog_writer
    router -- instagram --> instagram_writer
    router -- linkedin --> linkedin_writer
    blog_writer --> blog_reviewer & blog_style_reviewer
    instagram_writer --> instagram_reviewer & instagram_style_reviewer
    linkedin_writer --> linkedin_reviewer & linkedin_style_reviewer
    blog_reviewer & blog_style_reviewer & instagram_reviewer & instagram_style_reviewer & linkedin_reviewer & linkedin_style_reviewer --> review_merge
    review_merge -- "score < 9 && revision < 5" --> blog_writer & instagram_writer & linkedin_writer
    review_merge -- "통과 또는 리밋 도달" --> finalize --> END((END))
```

| 요구사항 | 구현 위치 |
|---|---|
| **노드 분기** | `router` → 플랫폼별 writer (`addConditionalEdges`), `review_merge` → 다시 쓰기 / 마무리 ([graph.ts](lib/graph/graph.ts)) |
| **병렬 실행** | writer에서 엣지 두 개가 나가 그 플랫폼의 검토자와 문체 검토자(`*_style_reviewer`)가 같은 단계에서 동시에 실행되고, `review_merge`가 두 결과를 합침 (종합 점수 = 둘 중 낮은 점수) |
| **메시지 리듀서** | `messages: MessagesValue`에 `[요청, 초안1, 피드백1, 초안2, …]`가 쌓이고, writer는 이 대화를 보고 고쳐 씀 ([state.ts](lib/graph/state.ts)) |
| **커스텀 리듀서** | `revision`: 합산 리듀서 (writer가 매번 `1` 반환), `trace`: 배열 이어붙이기 리듀서 |
| **반복 리밋** | `routeAfterReview`에서 `revision >= MAX_REVISIONS(5)`이면 종료하고, 이중 안전장치로 `recursionLimit`(= `3 × MAX_REVISIONS + 5`)도 설정 |
| **검토 노드** | 플랫폼별 검토자 3개(작성 규칙·주제 충실도·플랫폼 독자 관점)와 플랫폼별 문체 검토자 3개(AI스러운 단어·말투, 플랫폼 말투, 요청 톤)가 구조화 출력(JSON Schema)으로 `{score, feedback}`를 반환 ([nodes.ts](lib/graph/nodes.ts)). 글자 수·개수 규칙은 [metrics.ts](lib/graph/metrics.ts)가 코드로 재고, 어기면 플랫폼 점수를 7점으로 제한 |

모델: 작성과 검토는 `claude-sonnet-5-5`, 라우터와 추천 주제는 `claude-haiku-5-5`가 맡습니다. 환경변수(`WRITER_MODEL`, `REVIEWER_MODEL`, `FAST_MODEL`)로 바꿀 수 있습니다.

## 폴더 구조

```
lib/graph/
  state.ts     State 정의 (리듀서)
  nodes.ts     router / writer×3 / 플랫폼 검토자×3 / 문체 검토자×3 / review_merge / finalize
  metrics.ts   플랫폼별 수치 기준(LIMITS)과 글자 수·해시태그·이모지·소제목 자동 측정
  graph.ts     노드·엣지 연결, 조건부 분기
  prompts.ts   플랫폼별 작성 규칙·말투, 톤 지침, 작성·검토 프롬프트
  config.ts    PASS_SCORE, MAX_REVISIONS, 모델명
  input.ts     요청 검증(zod) → 그래프 입력 변환
app/api/generate/route.ts   그래프 실행 결과를 NDJSON으로 스트리밍
app/api/suggest/route.ts    추천 주제 4개 생성 (그래프 밖의 단발 LLM 호출)
lib/rate-limit.ts           IP별 호출 제한 (글 생성: 분당 5회·하루 20회, 추천: 분당 2회·하루 20회)
lib/suggest.ts              추천 프롬프트 (무작위 카테고리 + 계절 + 이미 본 주제 제외)
components/                 입력 폼, 실행 타임라인, 결과 카드
scripts/run-graph.ts        콘솔에서 그래프 단독 실행
```

## 로컬 실행

```bash
npm install
cp .env.local.example .env.local   # ANTHROPIC_API_KEY 입력
npm run dev                        # http://localhost:3000
```

콘솔에서 그래프만 실행해 보기:

```bash
npx tsx --env-file=.env.local scripts/run-graph.ts "주니어 개발자의 첫 코드 리뷰" linkedin 전문적인

# 반복 리밋 확인: 절대 통과할 수 없는 기준을 주면 writer가 정확히 5번 돌고 끝납니다
PASS_SCORE=11 npx tsx --env-file=.env.local scripts/run-graph.ts "주말 브런치 카페 추천" instagram
```

## Vercel 배포

1. GitHub에 저장소를 만들고 push합니다.
2. [vercel.com/new](https://vercel.com/new)에서 저장소를 Import합니다. Framework는 Next.js로 자동 인식됩니다.
3. **Environment Variables**에 `ANTHROPIC_API_KEY`를 추가합니다. 필요하면 `PASS_SCORE`, `MAX_REVISIONS`, `WRITER_MODEL`, `REVIEWER_MODEL`, `FAST_MODEL`도 추가합니다.
4. Deploy를 누릅니다.

CLI로 배포하려면 `npm i -g vercel && vercel && vercel env add ANTHROPIC_API_KEY && vercel --prod`를 실행합니다.

> API 라우트는 `maxDuration = 300`초로 설정되어 있습니다. 글쓰기 5회를 모두 돌면 블로그 기준 약 110초가 걸리므로, 시간이 초과되지 않게 넉넉히 잡은 값입니다.
