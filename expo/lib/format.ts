/**
 * "Just now", "12m", "3h", "4d", then a real date once it's over a week
 * old ("12 Mar", or "12 Mar 2025" from a previous year) - "412d ago" is
 * harder to read than the date itself.
 */
export function formatRelativeTime(timestamp: number, now: number = Date.now()): string {
  const diff = Math.max(0, now - timestamp);
  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);

  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m`;
  if (hours < 24) return `${hours}h`;
  if (days < 7) return `${days}d`;

  const date = new Date(timestamp);
  const sameYear = date.getFullYear() === new Date(now).getFullYear();
  return date.toLocaleDateString('en-GB', sameYear
    ? { day: 'numeric', month: 'short' }
    : { day: 'numeric', month: 'short', year: 'numeric' });
}

/** "28 Sept 2026" - for history lists, where the full date matters. */
export function formatFullDate(timestamp: number): string {
  return new Date(timestamp).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

/** Chat separators: "17:17" today, "Yesterday 17:17", "Mon 17:17" this
 * week, then "28 Sept, 17:17". A bare time is ambiguous across days. */
export function formatChatTimestamp(timestamp: number, now: number = Date.now()): string {
  const date = new Date(timestamp);
  const time = date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);
  const dayMs = 86400000;
  if (timestamp >= startOfToday.getTime()) return time;
  if (timestamp >= startOfToday.getTime() - dayMs) return `Yesterday ${time}`;
  if (timestamp >= startOfToday.getTime() - 6 * dayMs) {
    return `${date.toLocaleDateString('en-GB', { weekday: 'short' })} ${time}`;
  }
  return `${date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}, ${time}`;
}
