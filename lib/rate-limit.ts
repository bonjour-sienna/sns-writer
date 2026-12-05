// IP별 호출 제한 (고정 윈도 카운터).
//
// 카운터는 서버 인스턴스의 메모리에 있다. Vercel에서는 인스턴스가 여러 개 뜨거나 새로 뜨면
// 카운터가 따로 놀기 때문에 "정확한" 제한은 아니고, 한 곳에서 반복 호출해 API 요금을 태우는 것을
// 막는 1차 방어선이다. 엄격한 제한이 필요하면 Vercel Firewall 규칙이나 Redis 기반 제한을 쓴다.

type Rule = { limit: number; windowMs: number };
type Counter = { count: number; resetAt: number };

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

/** 엔드포인트별 제한. 한 IP가 모든 규칙을 만족해야 통과한다. */
export const RATE_LIMITS = {
  // 글 생성 1회 = LLM 호출 최대 16회 (라우터 1 + (작성 1 + 검토 2) × MAX_REVISIONS 5)
  generate: [
    { limit: 5, windowMs: MINUTE },
    { limit: 20, windowMs: DAY },
  ],
  // 추천 1회 = 가벼운 LLM 호출 1회
  suggest: [
    { limit: 2, windowMs: MINUTE },
    { limit: 20, windowMs: DAY },
  ],
} satisfies Record<string, Rule[]>;

const counters = new Map<string, Counter>();
const MAX_ENTRIES = 10_000;

function prune(now: number) {
  for (const [key, c] of counters) if (c.resetAt <= now) counters.delete(key);
  // 만료된 것을 지워도 넘치면 통째로 비운다 (메모리 보호가 우선)
  if (counters.size > MAX_ENTRIES) counters.clear();
}

/** Vercel은 x-forwarded-for를 실제 접속 IP로 덮어쓰므로 클라이언트가 속일 수 없다 */
export function clientIp(req: Request) {
  const forwarded = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || req.headers.get("x-real-ip") || "unknown";
}

/**
 * 호출 1회를 기록하고 허용 여부를 돌려준다.
 * 제한을 넘었으면 `retryAfter`(초) 뒤에 다시 시도할 수 있다.
 */
export function checkRateLimit(
  name: keyof typeof RATE_LIMITS,
  ip: string,
  now = Date.now(),
): { ok: true } | { ok: false; retryAfter: number } {
  if (counters.size > MAX_ENTRIES) prune(now);

  const rules: Rule[] = RATE_LIMITS[name];
  const active = rules.map((rule) => {
    const key = `${name}:${rule.windowMs}:${ip}`;
    let counter = counters.get(key);
    if (!counter || counter.resetAt <= now) {
      counter = { count: 0, resetAt: now + rule.windowMs };
      counters.set(key, counter);
    }
    return { rule, counter };
  });

  // 하나라도 넘었으면 어느 카운터도 올리지 않는다 (막힌 요청이 일일 한도를 깎지 않도록)
  const blocked = active.filter(({ rule, counter }) => counter.count >= rule.limit);
  if (blocked.length > 0) {
    const resetAt = Math.max(...blocked.map(({ counter }) => counter.resetAt));
    return { ok: false, retryAfter: Math.max(1, Math.ceil((resetAt - now) / 1000)) };
  }

  for (const { counter } of active) counter.count += 1;
  return { ok: true };
}

/** 사용자에게 보여줄 대기 시간 문구 */
export function formatWait(seconds: number) {
  if (seconds < 60) return `${seconds}초`;
  if (seconds < 3600) return `${Math.ceil(seconds / 60)}분`;
  return `${Math.ceil(seconds / 3600)}시간`;
}
