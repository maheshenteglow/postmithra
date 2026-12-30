import { getDatabase } from "./database";

export const SECURITY_ATTEMPT_LIMIT = 5;
export const SECURITY_WINDOW_MS = 15 * 60 * 1000;
export const SECURITY_LOCKOUT_MS = 15 * 60 * 1000;

type SecurityAttempt = {
  action: string;
  key: string;
  failures: number;
  window_start: number;
  blocked_until: number;
  updated_at: number;
};

export function isSecurityAttemptBlocked(action: string, key: string) {
  const now = Date.now();
  const row = getDatabase().prepare(`
    SELECT action, key, failures, window_start, blocked_until, updated_at
    FROM security_attempts
    WHERE action = ? AND key = ?
  `).get(action, key) as SecurityAttempt | undefined;

  if (!row) return false;
  if (row.blocked_until > now) return true;
  if (row.window_start <= now - SECURITY_WINDOW_MS || row.blocked_until > 0) {
    clearSecurityAttempt(action, key);
  }
  return false;
}

export function recordSecurityFailure(action: string, key: string) {
  const now = Date.now();
  const row = getDatabase().prepare(`
    SELECT action, key, failures, window_start, blocked_until, updated_at
    FROM security_attempts
    WHERE action = ? AND key = ?
  `).get(action, key) as SecurityAttempt | undefined;

  let failures = 1;
  let windowStart = now;
  if (row) {
    if (row.window_start > now - SECURITY_WINDOW_MS && row.blocked_until <= now) {
      failures = row.failures + 1;
      windowStart = row.window_start;
    }
  }

  const blockedUntil = failures >= SECURITY_ATTEMPT_LIMIT ? now + SECURITY_LOCKOUT_MS : 0;
  getDatabase().prepare(`
    INSERT INTO security_attempts (action, key, failures, window_start, blocked_until, updated_at)
    VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(action, key) DO UPDATE SET
      failures = excluded.failures,
      window_start = excluded.window_start,
      blocked_until = excluded.blocked_until,
      updated_at = excluded.updated_at
  `).run(action, key, failures, windowStart, blockedUntil, now);
  return { failures, blockedUntil };
}

export function clearSecurityAttempt(action: string, key: string) {
  getDatabase().prepare(`
    DELETE FROM security_attempts
    WHERE action = ? AND key = ?
  `).run(action, key);
}

export function consumeApiRateLimit(
  action: string,
  userId: string,
  limit: number,
  windowMs: number,
) {
  const db = getDatabase();
  const now = Date.now();
  return db.transaction(() => {
    const row = db.prepare(`
      SELECT window_start, request_count
      FROM api_rate_limits
      WHERE action = ? AND user_id = ?
    `).get(action, userId) as { window_start: number; request_count: number } | undefined;

    if (!row || row.window_start <= now - windowMs) {
      db.prepare(`
        INSERT INTO api_rate_limits (action, user_id, window_start, request_count)
        VALUES (?, ?, ?, 1)
        ON CONFLICT(action, user_id) DO UPDATE SET
          window_start = excluded.window_start,
          request_count = 1
      `).run(action, userId, now);
      return { allowed: true, retryAfterMs: 0 };
    }

    if (row.request_count >= limit) {
      return { allowed: false, retryAfterMs: Math.max(windowMs - (now - row.window_start), 0) };
    }

    db.prepare(`
      UPDATE api_rate_limits
      SET request_count = request_count + 1
      WHERE action = ? AND user_id = ?
    `).run(action, userId);
    return { allowed: true, retryAfterMs: 0 };
  })();
}
