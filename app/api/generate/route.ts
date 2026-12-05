import type { StreamEvent } from "@/lib/events";
import { RECURSION_LIMIT } from "@/lib/graph/config";
import { graph } from "@/lib/graph/graph";
import { GenerateRequest, toGraphInput } from "@/lib/graph/input";
import type { State, TraceEntry } from "@/lib/graph/state";
import { checkRateLimit, clientIp, formatWait } from "@/lib/rate-limit";

/** 노드가 반환하는 업데이트 중 UI에 필요한 부분 (우리 노드는 Overwrite를 쓰지 않음) */
type NodeUpdate = {
  trace?: TraceEntry[];
  revision?: number;
  score?: number;
  platformScore?: number;
  styleScore?: number;
  draft?: string;
};

// Vercel 함수 실행 시간 상한(초). 작성 + 검토가 최대 5회 반복되면 블로그 기준 약 110초가 걸려서 넉넉하게 잡는다.
export const maxDuration = 300;

export async function POST(req: Request) {
  // 누구나 호출할 수 있는 공개 API이므로 IP별로 호출 횟수를 제한한다
  const limit = checkRateLimit("generate", clientIp(req));
  if (!limit.ok) {
    return Response.json(
      { error: `요청이 너무 많습니다. ${formatWait(limit.retryAfter)} 뒤에 다시 시도해 주세요.` },
      { status: 429, headers: { "Retry-After": String(limit.retryAfter) } },
    );
  }

  const parsed = GenerateRequest.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return Response.json(
      { error: parsed.error.issues[0]?.message ?? "잘못된 요청입니다" },
      { status: 400 },
    );
  }

  const encoder = new TextEncoder();
  // 사용자가 페이지를 떠나 스트림이 취소되면 true. 이후에는 enqueue/close가 예외를 던지므로 건너뛴다.
  let cancelled = false;
  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: StreamEvent) => {
        if (cancelled) return;
        controller.enqueue(encoder.encode(JSON.stringify(event) + "\n"));
      };

      try {
        let finalState: State | undefined;
        let revision = 0;

        const graphStream = await graph.stream(toGraphInput(parsed.data), {
          streamMode: ["updates", "values"],
          recursionLimit: RECURSION_LIMIT, // 프레임워크 차원의 무한 루프 방지
          signal: req.signal, // 사용자가 페이지를 떠나면 중단
        });

        for await (const [mode, chunk] of graphStream) {
          if (mode === "values") {
            finalState = chunk as State;
            continue;
          }
          // updates 모드: { 노드이름: 그 노드가 반환한 업데이트 }
          for (const [node, update] of Object.entries(chunk as Record<string, NodeUpdate | undefined>)) {
            revision += update?.revision ?? 0;
            send({
              type: "node",
              node,
              trace: update?.trace ?? [],
              revision,
              score: update?.score ?? update?.platformScore ?? update?.styleScore,
              draft: update?.draft,
            });
          }
        }

        if (!finalState?.platform) throw new Error("그래프가 결과 없이 종료되었습니다");
        send({
          type: "done",
          platform: finalState.platform,
          draft: finalState.draft,
          score: finalState.score,
          feedback: finalState.feedback,
          revision: finalState.revision,
          passed: finalState.passed,
        });
      } catch (err) {
        // 사용자가 떠나서 중단된 경우는 오류가 아니므로 조용히 끝낸다
        if (cancelled || req.signal.aborted) return;
        console.error(err);
        send({ type: "error", message: toUserMessage(err) });
      } finally {
        if (!cancelled) {
          try {
            controller.close();
          } catch {
            // 이미 닫힌 스트림
          }
        }
      }
    },
    cancel() {
      cancelled = true;
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
    },
  });
}

/** 내부 오류를 사용자에게 보여줄 문구로 바꾼다 (원문은 서버 로그에만 남김) */
function toUserMessage(err: unknown) {
  const status = (err as { status?: number })?.status;
  const name = (err as Error)?.name;
  if (status === 401) return "Anthropic API 키가 올바르지 않습니다. ANTHROPIC_API_KEY 환경변수를 확인하세요.";
  if (status === 429) return "요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.";
  if (status && status >= 500) return "Claude API가 일시적으로 응답하지 않습니다. 잠시 후 다시 시도해 주세요.";
  if (name === "GraphRecursionError") return "그래프 실행 횟수 상한에 도달해 중단했습니다.";
  // 모델이 토큰 한도에 걸리는 등으로 검토 결과(JSON)를 끝까지 쓰지 못한 경우
  if ((err as { lc_error_code?: string })?.lc_error_code === "OUTPUT_PARSING_FAILURE")
    return "검토 결과를 읽지 못했습니다. 다시 시도해 주세요.";
  if (name === "DraftTruncatedError") return "초안이 중간에 끊겨 생성을 멈췄습니다. 다시 시도해 주세요.";
  if (name === "AbortError") return "요청이 취소되었습니다.";
  return "글을 생성하는 중 오류가 발생했습니다.";
}
