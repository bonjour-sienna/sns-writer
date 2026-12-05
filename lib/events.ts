// 서버 → 클라이언트로 스트리밍되는 이벤트 형식 (NDJSON 한 줄 = 이벤트 하나)
import type { Platform, TraceEntry } from "./graph/state";

export type StreamEvent =
  | {
      type: "node";
      node: string;
      trace: TraceEntry[];
      revision: number;
      score?: number;
      draft?: string;
    }
  | {
      type: "done";
      platform: Platform;
      draft: string;
      score: number;
      feedback: string;
      revision: number;
      passed: boolean;
    }
  | { type: "error"; message: string };
