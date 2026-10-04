import { Alert } from 'react-native';

const RATE_LIMIT_PREFIX = 'rate_limited:';

/**
 * The friendly text from a database rate-limit error (see
 * supabase-migration-12-rate-limits-and-report-alerts.sql), or null for any
 * other error.
 */
export function rateLimitMessage(err: unknown): string | null {
  const message = (err as { message?: string })?.message ?? '';
  const index = message.indexOf(RATE_LIMIT_PREFIX);
  return index === -1 ? null : message.slice(index + RATE_LIMIT_PREFIX.length).trim();
}

/** For fire-and-forget actions: tell the user when they've hit a limit,
 * instead of the action silently failing. Returns true if it alerted. */
export function alertIfRateLimited(err: unknown): boolean {
  const message = rateLimitMessage(err);
  if (!message) return false;
  Alert.alert('Slow down', message);
  return true;
}
