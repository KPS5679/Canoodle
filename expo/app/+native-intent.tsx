import { savePendingInviteCode } from '@/lib/partner-invites';

/**
 * Deep links. canoodle://invite/CODE opens the invite screen; the code is
 * also saved so it survives sign-up and onboarding if the person isn't
 * signed in yet (app/_layout.tsx picks it up once setup is done).
 * Everything else opens the app home.
 */
export function redirectSystemPath({
  path,
}: { path: string; initial: boolean }) {
  const invite = path.match(/invite\/([0-9a-f]{8})/i);
  if (invite) {
    const code = invite[1].toUpperCase();
    void savePendingInviteCode(code);
    return `/invite?code=${code}`;
  }
  return '/';
}
