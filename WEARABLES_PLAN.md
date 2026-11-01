# Oura + WHOOP integration plan

Status: plan only. Start after App Store version 1.0 is approved — changing
health features while 1.0 is in review can restart the review.

---

## 1. What each API can give us

| | **Oura** (API v2) | **WHOOP** (API v2) |
|---|---|---|
| Sign-in | OAuth 2.0, authorization code | OAuth 2.0, authorization code |
| Heart rate during a session | **Yes** — `/v2/usercollection/heartrate`, ~5 min at rest, denser during activity | **No raw heart rate.** Only avg/max inside a *workout* or the whole day's *cycle* |
| Stress | **Yes** — `daily_stress` (time in high stress / high recovery per day) | No stress score — use recovery + HRV instead |
| Recovery / readiness | `daily_readiness` (score + contributors) | `recovery` (score 0–100, HRV RMSSD, resting HR, SpO2, skin temp) |
| HRV | Sleep HRV (nightly average) | Recovery HRV (RMSSD, ms) |
| Sleep | `sleep` (stages, HRV, efficiency) | `sleep` (stages, performance, respiratory rate) |
| Calories / effort | `daily_activity` (day totals only) | Workout & cycle **strain** + kilojoules (→ kcal) |
| Webhooks | Yes (not for heart rate) | `recovery`, `sleep`, `workout` updated/deleted |
| Users before approval | ~10 | 10 (Sandbox tier), then tiers one at a time |
| Token life | ~30 days, refresh token single-use (rotates) | Short access token + refresh token |
| Freshness | Only as fresh as the user's last Oura app sync (can lag hours; sleep/readiness need the app opened) | After WHOOP app sync; recovery appears after waking |

**What this means for Canoodle**
- **Oura** can give a real per-session heart-rate curve, plus that day's stress and next-morning readiness.
- **WHOOP** can't give per-session heart rate unless the user (or WHOOP's auto-detect) logged an activity overlapping the pin. What WHOOP does well is the *before and after*: recovery, HRV and sleep around the night of a session, plus the day's strain.
- Apple Health stays the primary source for per-session heart rate and calories. The wearables add **stress, recovery, HRV, readiness and strain**, which Apple Health doesn't provide.

---

## 2. Privacy design (the most important decision)

Today the promise is: *health data is read on the phone and never uploaded.* We can keep that.

**Recommended: "server holds the keys, phone holds the data."**
- The OAuth **client secrets** must live on a server, so a Supabase Edge Function does the sign-in exchange and token refreshes.
- The server stores only the **refresh token** (encrypted with Supabase Vault), the provider, granted scopes and connection date. **No health readings ever touch our database.**
- The phone gets a short-lived **access token** from the Edge Function and calls Oura/WHOOP **directly**. Readings are summarised on the phone, cached on the phone (AsyncStorage), and shown only to the user.
- No webhooks in version 1. They'd mean our server receiving notifications about users' health data. Instead the phone fetches on demand when a pin or Analytics opens. (Webhooks could come later for push notifications like "your recovery is in".)

With this, App Privacy can still say Health & Fitness is **not collected**, because data flows provider → phone and never reaches us. Wording still needs updates (section 7).

---

## 3. Architecture

```
Canoodle app                    Supabase                         Oura / WHOOP
────────────                    ────────                         ────────────
Settings → Connect Oura ──► wearable-auth-start  ─(signed state)─► authorize page
                                                                      │ user approves
                            wearable-auth-callback ◄── code ──────────┘
                              · exchange code (client secret)
                              · store refresh token (Vault)
   canoodle://wearables/connected ◄── 302 redirect
App needs data ───────────► wearable-token
                              · refresh if needed (rotate + store)
   ◄── access token (memory only, never written to disk)
App ─────────────────── GET /v2/... with access token ───────────► API
   · summarise per pin / per day on the phone
   · cache summaries on the phone
```

### Edge Functions (new, in `supabase/functions/`)
1. **`wearable-auth-start`**: takes `provider`. Checks the Supabase user, builds the authorize URL with scopes and a **signed `state`** (user id + provider + expiry, HMAC), and returns it.
2. **`wearable-auth-callback`**: the HTTPS redirect URI registered with Oura/WHOOP. Verifies `state`, exchanges `code` for tokens, stores the refresh token encrypted, then 302s to `canoodle://wearables/connected?provider=oura` (or `…/error?reason=`).
3. **`wearable-token`**: returns a valid access token for the signed-in user and provider. Refreshes when it's under 5 min from expiry. Oura refresh tokens are **single-use**, so the new one is saved atomically (row lock) to avoid two refreshes racing and logging the user out.
4. **`wearable-disconnect`**: revokes at the provider (WHOOP `DELETE /v2/user/access`, Oura `/oauth/revoke`) and deletes the row.

### Database (new migration, `supabase-migration-15-wearables.sql`)
```sql
create table public.wearable_connections (
  user_id    text not null references public.profiles(id) on delete cascade,
  provider   text not null check (provider in ('oura', 'whoop')),
  refresh_token_secret_id uuid not null,   -- Supabase Vault secret
  scopes     text[] not null,
  connected_at timestamptz not null default now(),
  primary key (user_id, provider)
);
alter table public.wearable_connections enable row level security;
-- Users may only see that a connection exists, never the token:
create view public.my_wearables as
  select provider, scopes, connected_at from public.wearable_connections
  where user_id = auth.uid()::text;
```
- Account deletion: cascade deletes the row. The existing delete flow also calls `wearable-disconnect` for each provider so the provider revokes access too.

### App (new files)
- `lib/wearables/oura.ts`, `lib/wearables/whoop.ts`: typed fetchers, pagination (WHOOP max 25 per page), 429 handling with `Retry-After`.
- `lib/wearables/session.ts`: per-pin summary in one shape, whatever the source:
  `{ source, heartRate?: {avg, peak, samples}, stress?, recovery?, hrv?, readiness?, strain?, sleepAfter? }`
- `lib/wearables/connections.ts`: zustand store of connected providers. Calls the Edge Functions and opens the sign-in with `expo-web-browser` `openAuthSessionAsync`.
- Change the app URL scheme from `rork-app` to **`canoodle`** (needs a new build anyway).

---

## 4. What we show

### Pin details: "Your body" section
| Data | Oura | WHOOP |
|---|---|---|
| Heart rate during | avg / peak + mini curve | only if a workout overlaps: avg / max |
| Stress that day | high-stress vs high-recovery time | — |
| Next morning | Readiness score + sleep HRV | Recovery % + HRV + resting HR |
| Effort | — | Strain (if workout overlaps) |
| Sleep after | Sleep score, duration | Sleep performance, duration |

Source precedence for heart rate: Apple Health (densest) → Oura → WHOOP workout.

### Analytics tab: new "Recovery & Stress" card (Standard / Single Player as today)
- **Morning after vs your usual**: average next-day readiness/recovery after session days compared with other days ("+6% recovery the morning after").
- **HRV after vs baseline**: next-night HRV vs the user's 30-day average.
- **Stress on session days**: Oura high-stress minutes on session days vs other days.
- **Strain** (WHOOP): average strain of sessions that had a workout.
- Same chart style as today (BarChart, D/W/M/6M/Y), same footnote style: "Read from Oura on this phone and never uploaded."

### Settings → Connected Devices
- Rows for Apple Health (existing), Oura and WHOOP, each with a status, last sync and Disconnect.
- Use each brand's logo and name per their brand guidelines (WHOOP approval requires it).
- Onboarding's health step gets "Also use Oura or WHOOP?" links (optional, skippable).

---

## 5. Build phases

| Phase | Work | Rough size |
|---|---|---|
| **0. Accounts** | Register apps in the Oura and WHOOP developer portals, set the redirect URI, store client id/secret as Supabase secrets. **Check both companies' API terms allow an intimacy-tracking app** (see risks). | You, ~1 hr |
| **1. Plumbing** | Migration 14, the 4 Edge Functions, URL scheme, connections store, Settings → Connected Devices with connect/disconnect | 2–3 days |
| **2. Oura data** | Fetchers, per-pin heart rate + stress + readiness + sleep, pin-detail section, phone cache | 2 days |
| **3. WHOOP data** | Fetchers, workout overlap matching, recovery/HRV/sleep around the pin, pin-detail section | 2 days |
| **4. Analytics** | Recovery & Stress card, morning-after / baseline maths (unit-tested like `activity-stats.ts`), preview sample data for Expo Go | 2 days |
| **5. Legal & store** | Privacy Policy + Terms update, App Privacy re-check, onboarding copy, review notes | half a day |
| **6. Beta** | TestFlight with ≤10 Oura and ≤10 WHOOP users (sandbox limits), fix sync edge cases | ~1 week of testing |
| **7. Approvals** | Submit to Oura and WHOOP for production access, then an App Store update | Depends on their review times |

---

## 6. Risks and unknowns

- **Provider terms.** Oura and WHOOP review apps manually. An app built around sexual activity might be refused, or need careful framing (e.g. "intimacy & recovery"). Ask both early, before building phase 2/3.
- **10-user limits** until each provider approves, so this can't ship to everyone until both approve.
- **Data lag.** Oura data can be hours behind, and sleep/readiness need the Oura app opened. The UI must say "Waiting for Oura to sync" rather than show nothing.
- **WHOOP has no heart rate stream.** Per-session numbers only exist if an activity was logged. Be upfront in the UI.
- **Refresh token rotation (Oura).** If a refresh response is lost, the user must reconnect. The row-locked refresh in `wearable-token` keeps this rare.
- **Apple review (guideline 5.1.3).** Health data must not be used for advertising or shared. Our design keeps readings on the phone, but review notes must explain it clearly.

---

## 7. Legal and store text to update
- **Privacy Policy, Apple Health section** → "Apple Health and connected devices". It covers what's read from Oura/WHOOP, that only a sign-in token is stored on our servers (encrypted), that readings stay on the phone, and how to disconnect.
- **Terms §06**: add "Oura and WHOOP data are only as accurate as those devices".
- **App Privacy**: Health & Fitness stays **not collected**, provided readings never reach our servers. Re-check if webhooks are ever added.
- **Review notes**: a paragraph on connected devices with the same on-device explanation.
