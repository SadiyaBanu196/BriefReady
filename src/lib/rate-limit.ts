/**
 * Lightweight in-memory sliding-window rate limiter per client IP.
 *
 * Limitation: On serverless platforms like Vercel, each function instance
 * maintains its own memory and cold starts reset state, so limits are
 * enforced per-instance rather than globally across all instances.
 * For strict distributed enforcement, replace this store with Redis (e.g. Upstash).
 */

export interface RateLimitConfig {
  maxRequests: number;
  windowMs: number;
}

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  retryAfterSeconds: number;
  resetAt: number;
}

export const DEFAULT_RATE_LIMIT_MAX_REQUESTS = 10;
export const DEFAULT_RATE_LIMIT_WINDOW_SECONDS = 60;

const requestLog = new Map<string, number[]>();

function parsePositiveInt(raw: string | undefined, fallback: number): number {
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw.trim(), 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export function getRateLimitConfig(): RateLimitConfig {
  const maxRequests = parsePositiveInt(
    process.env.RATE_LIMIT_MAX_REQUESTS,
    DEFAULT_RATE_LIMIT_MAX_REQUESTS
  );
  const windowSeconds = parsePositiveInt(
    process.env.RATE_LIMIT_WINDOW_SECONDS,
    DEFAULT_RATE_LIMIT_WINDOW_SECONDS
  );

  return {
    maxRequests,
    windowMs: windowSeconds * 1000,
  };
}

export function getClientIp(request: Request): string {
  const forwardedFor = request.headers.get("x-forwarded-for");
  if (forwardedFor) {
    const firstIp = forwardedFor.split(",")[0]?.trim();
    if (firstIp) return firstIp;
  }

  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;

  return "unknown";
}

function pruneExpiredEntries(now: number, windowMs: number): void {
  if (requestLog.size < 500) return;
  const cutoff = now - windowMs;
  for (const [key, timestamps] of requestLog.entries()) {
    const recent = timestamps.filter((ts) => ts > cutoff);
    if (recent.length === 0) {
      requestLog.delete(key);
    } else {
      requestLog.set(key, recent);
    }
  }
}

export function checkRateLimit(
  ip: string,
  options?: Partial<RateLimitConfig> & { now?: number }
): RateLimitResult {
  const config = getRateLimitConfig();
  const maxRequests = options?.maxRequests ?? config.maxRequests;
  const windowMs = options?.windowMs ?? config.windowMs;
  const now = options?.now ?? Date.now();
  const cutoff = now - windowMs;

  pruneExpiredEntries(now, windowMs);

  const existing = requestLog.get(ip) ?? [];
  const activeTimestamps = existing.filter((ts) => ts > cutoff);

  if (activeTimestamps.length >= maxRequests) {
    const oldestActive = activeTimestamps[0] ?? now;
    const resetAt = oldestActive + windowMs;
    const retryAfterSeconds = Math.max(1, Math.ceil((resetAt - now) / 1000));
    requestLog.set(ip, activeTimestamps);

    return {
      allowed: false,
      limit: maxRequests,
      remaining: 0,
      retryAfterSeconds,
      resetAt,
    };
  }

  activeTimestamps.push(now);
  requestLog.set(ip, activeTimestamps);

  const oldestActive = activeTimestamps[0] ?? now;
  const resetAt = oldestActive + windowMs;

  return {
    allowed: true,
    limit: maxRequests,
    remaining: Math.max(0, maxRequests - activeTimestamps.length),
    retryAfterSeconds: 0,
    resetAt,
  };
}

export function resetRateLimiter(): void {
  requestLog.clear();
}
