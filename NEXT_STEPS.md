# Backend wiring — what changed and what's left to do

## What I changed (already done, in this folder)
- **Auth**: switched from Firebase Auth to Supabase Auth. Firebase was only
  used for login/signup in this app (push notifications already go through
  Expo's own push service) — dropping it removes a whole redundant service.
  Changed: `expo/lib/supabase.ts`, `expo/contexts/AuthContext.tsx`,
  `expo/app/login.tsx` (email/password + Apple Sign In). Deleted:
  `expo/lib/firebase.ts`. Removed the `firebase` package from `package.json`.
- **Photo uploads**: pin photos, post photos, and profile photos were being
  saved as a local `file://` URI straight into the database — which only
  ever resolves on the device that took the photo. Added
  `expo/lib/supabase-storage.ts`, which uploads to Supabase Storage first and
  saves the real, shareable URL instead. Wired into pin creation, post
  creation, and profile updates.
- **Security**: the app was calling Supabase with only the public anon key
  and no user session, so Row Level Security couldn't have been protecting
  anything correctly — same key is visible to anyone who inspects the app
  bundle. `supabase-migration.sql` (repo root) locks every table down so a
  user can only read/write what they should, and adds three database
  functions for the handful of actions that legitimately need to touch
  another user's row (liking a post, commenting, accepting a friend
  request). `expo/lib/supabase-data.ts` now calls those functions instead of
  raw table updates for those four operations.

## What you need to do (I can't do these myself — dashboard/account setup)

1. **Run the migration.** Open your Supabase project → SQL Editor → New
   query → paste all of `supabase-migration.sql` → Run. Safe to re-run.

2. **Update env vars — this actually gets simpler.** You only need two now:
   - `EXPO_PUBLIC_SUPABASE_URL`
   - `EXPO_PUBLIC_SUPABASE_ANON_KEY`
   Both are in Supabase → Project Settings → API. All the `EXPO_PUBLIC_FIREBASE_*`
   ones can be deleted. Update these in Rork's project environment settings
   (so the Rork-hosted build keeps working) and, for local development,
   create `expo/.env` with the same two lines (it's gitignored already).

3. **Apple Sign In (optional).** If you want the Apple button to keep
   working, Supabase needs Apple configured as an auth provider: Supabase
   dashboard → Authentication → Providers → Apple, with your Services ID,
   Team ID, Key ID and private key from your Apple Developer account. Email
   sign-in/sign-up works regardless of this.

4. **Re-run `bun install`** in `expo/` so `node_modules` and `bun.lock`
   catch up with `firebase` being removed from `package.json`.

5. **Expect a clean slate.** User identities are now Supabase-issued instead
   of Firebase-issued, so any existing test account/profile/pins under your
   old Firebase login are orphaned (invisible to a fresh sign-up). Since
   it's just test data, easiest is to sign up fresh and ignore or delete the
   old rows later from Supabase's Table Editor.

## Worth doing later (not urgent, didn't touch these)
- **Realtime messaging**: messages currently only refresh when a screen
  re-fetches (no push-live updates). Supabase Realtime subscriptions would
  fix that.
- **Private profiles**: the `is_private` flag exists on profiles but nothing
  currently enforces it (any signed-in user can read any profile via the
  policy above). Worth adding if "private profile" is meant to actually
  restrict visibility.
