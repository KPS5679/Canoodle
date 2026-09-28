/**
 * True for a request that died in transit (no connection, or iOS's
 * "The network connection was lost" - NSURLError -1005, which the
 * simulator hits often and real devices occasionally on a stale keep-alive
 * connection) rather than one the server answered with an error. Only
 * these are worth retrying automatically.
 */
export function isNetworkError(err: unknown): boolean {
  const text = [
    (err as { message?: string })?.message,
    (err as { details?: string })?.details,
  ].filter(Boolean).join(' ');
  return /network connection was lost|network request failed|fetch failed|internet connection appears to be offline|timed out/i.test(text);
}
