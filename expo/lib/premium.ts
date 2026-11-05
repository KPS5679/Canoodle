/**
 * Premium features. Everything is unlocked while Canoodle is in early
 * access. When payments arrive (Apple In-App Purchase), this becomes the
 * user's real entitlement, and each feature listed below is already gated
 * by its usePremium() check.
 *
 * Premium candidates (decide before launch):
 *   - Stats card colours (components/CardThemePicker.tsx)
 */
const PREMIUM_FOR_EVERYONE = true;

export function usePremium(): boolean {
  return PREMIUM_FOR_EVERYONE;
}
