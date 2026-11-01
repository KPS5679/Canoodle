# Canoodle — App Store submission kit

Everything to paste into App Store Connect, in the order you'll need it.
Anything in **[brackets]** is yours to fill in.

App Store Connect app: https://appstoreconnect.apple.com/apps/6824533946
Privacy Policy: https://claude.ai/artifact/5NsqYXNSNW7kfQUjYStHuW
Terms of Service: https://claude.ai/artifact/2jPwJZPjnKCmJARvhzEWQ8
Support email: shagg.app.support@gmail.com (swap in a Canoodle address when you have one)

---

## 1. TestFlight → Test Information (needed to share with friends)

**Beta App Description**

> Canoodle is a private map and diary for adults. Drop a pin where it happened,
> rate it, choose a position, and keep it to yourself (Secret Diary), share it
> with friends, or make it public. The Analytics tab charts your activity over
> time and, if you connect Apple Health, shows heart rate and calories for each
> session.

**Feedback Email:** shagg.app.support@gmail.com

**What to Test** (per build)

> - Onboarding: choose a privacy mode and connect (or skip) Apple Health.
> - Drop a pin and log a Single Player entry, with and without a description.
> - Analytics: switch ranges (D / W / M / 6M / Y), tap bars, filter by position,
>   edit weekly goals.
> - With an Apple Watch or Oura ring connected to Apple Health, check heart rate
>   and calories appear for new pins.
> - Report anything confusing or broken via TestFlight's screenshot feedback.

**Sign-in required:** Yes → use the demo account from section 5.

---

## 2. App information

**Name:** `Canoodle: Couples Map` (21 characters)

The name under the icon on the phone stays "Canoodle" whatever you pick here.

**Subtitle** (30 max)
- `Your private love map & diary`

**Category:** Lifestyle (secondary: Health & Fitness)

**Age rating questionnaire** — answer so it comes out **18+**:
| Question | Answer |
|---|---|
| Mature or Suggestive Themes | Frequent/Intense |
| Sexual Content or Nudity | Infrequent/Mild (stylised position illustrations, no nudity) |
| Profanity or Crude Humour | Infrequent/Mild |
| Violence, horror, gambling, drugs, alcohol, contests | None |
| User-generated content | Yes |
| Unrestricted web access | No |
| Made for Kids | No |

---

## 3. Store listing

**Promotional text** (170 max, can change any time)

> Map your love life, privately. Drop pins, rate the moment, and see your
> patterns in Analytics — now with Apple Health heart rate and calories.

**Description**

> Canoodle is a private map and diary for consenting adults.
>
> DROP A PIN
> Mark where it happened, rate it, pick a position, add how long it lasted, a
> note or a photo — or keep it quick. Log solo moments too.
>
> YOU DECIDE WHO SEES IT
> • Public — share with everyone and climb the global rankings
> • Friends — only people you've accepted
> • Secret Diary — only you, never in any ranking
>
> ANALYTICS
> See your activity by day, week, month, six months or year, your favourite
> times and positions, average ratings and durations, and set weekly goals with
> streaks to keep.
>
> APPLE HEALTH (OPTIONAL)
> Connect Apple Health to see heart rate and calories for each session from your
> Apple Watch, Oura ring or other tracker. Health data is read on your phone and
> never uploaded. Your pins can be logged to Sexual Activity in the Health app —
> date and time only.
>
> FRIENDS & FEED
> Add friends, share posts, comment and message. Tag a partner to verify a pin
> together.
>
> SAFE BY DESIGN
> Block or report anyone. Reported content is hidden straight away while we
> review it.
>
> Canoodle is for adults 18+.

**Keywords** (100 characters max, comma-separated, no spaces)

```
couples,date,map,diary,journal,relationship,romance,tracker,private,partner,love,stats,pins,log
```

**Support URL:** the Privacy Policy link above works until you have a website.
**Privacy Policy URL:** https://claude.ai/artifact/5NsqYXNSNW7kfQUjYStHuW

**Screenshots** — 6.9" iPhone (1320 × 2868) is required. Suggested five:
1. Map with pins
2. Drop a Pin sheet (positions)
3. Analytics — Activity chart
4. Analytics — Apple Health tiles & goals
5. Privacy choice from onboarding

---

## 4. App Privacy (the "nutrition label")

Tracking: **No** — the app does not track users across other companies' apps or sites.

Data **collected** (all **linked to the user**, used for **App Functionality** only, **not used for tracking**):

| Apple category | Data type | Why |
|---|---|---|
| Contact Info | Email Address | Account sign-in |
| Location | Precise Location | Placing pins, centring the map (only while the app is open) |
| User Content | Photos or Videos | Photos on pins, posts, profile |
| User Content | Emails or Text Messages | In-app chats and group chats |
| User Content | Other User Content | Pins, posts, comments |
| Identifiers | User ID | Account |
| Sensitive Info | Sensitive Info | Pins record sexual activity — declaring this is the safe choice |
| Other Data | Other Data Types | Date of birth (18+ check), country, gender (optional) and relationship status (optional, shown on profile unless hidden) |

**Not collected:**
- **Health & Fitness** — Apple Health data is read and processed only on the
  phone and never sent to a server. Apple treats on-device-only data as not
  collected.
- Usage data, diagnostics, purchases, financial info, contacts, browsing history.

---

## 5. App Review information

**Sign-in information** — create a dedicated review account in the app
(email sign-up), drop two or three pins on it so the screens aren't empty, and
put its details here:
- User name: **[review account email]**
- Password: **[review account password]**

**Contact:** your name, phone and email.

**Notes for the reviewer**

> Canoodle is an adults-only (18+) private diary and map for logging intimate
> encounters. New accounts enter their date of birth during onboarding;
> anyone under 18 cannot continue (checked in the app and on the server).
>
> Demo account: see Sign-in Information. It already has sample pins. On first
> sign-in it shows the profile step (date of birth, country, optional gender
> and relationship status); any adult date of birth works.
>
> SAMPLE ACCOUNTS: so the feed and rankings aren't empty at launch, the app
> includes 12 sample accounts with made-up pins and posts. Each is labelled
> "Sample account" on its profile, and we will remove them as real users join.
>
> PRIVACY: During onboarding the user picks Public, Friends or Secret Diary.
> Secret Diary keeps everything private to the user.
>
> APPLE HEALTH (optional, off by default): offered during onboarding and in
> Settings → Apple Health.
> • Writes: each pin as a Sexual Activity sample, start/end time only.
> • Reads: heart rate and active energy for the time around the user's own pins,
>   shown to that user only (pin details and the Analytics tab).
> • All Health data stays on the device. It is never uploaded to our servers,
>   shared, or used for advertising or marketing.
> The demo account cannot show Health data unless the review device has heart
> rate data in Apple Health; the Analytics tab still shows activity charts.
>
> USER-GENERATED CONTENT: users can report pins, posts and users and block
> users. Reported content is hidden immediately pending review. Terms of
> Service prohibit non-consensual
> content and anything involving minors.
>
> The position icons are simple stylised stick-figure illustrations; the app
> contains no nudity or explicit imagery.
>
> Location is only used while the app is open, to show the map and place pins.

---

## 6. Export compliance

Already answered in the build (`ITSAppUsesNonExemptEncryption: false`), so App
Store Connect won't ask.

---

## 7. Release checklist

- [ ] Upload a build (Claude can run `eas build --auto-submit`)
- [x] Pick the store name (section 2): Canoodle: Couples Map
- [ ] Age rating questionnaire (section 2)
- [ ] Listing text, keywords, screenshots (section 3)
- [ ] App Privacy answers (section 4)
- [ ] Create the review account and fill section 5
- [ ] Select the build on the version page → **Add for Review** → **Submit**
