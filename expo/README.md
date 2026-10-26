# Canoodle

A private map and diary for adults: drop pins, choose who can see them
(Public, Friends or Secret Diary), and see your patterns in the Analytics tab,
with optional Apple Health heart rate and calories.

Built with Expo (SDK 57) and Supabase.

## Run it

```bash
npm install
npx expo start --go --tunnel
```

Scan the QR code with the iPhone Camera to open it in Expo Go. Apple Health
needs a real build (Expo Go shows labelled sample data instead).

`expo/.env` needs `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY`.

## Ship to TestFlight

```bash
npx eas-cli build -p ios --profile production --auto-submit
```

Database changes live in the `supabase-migration-*.sql` files at the repo root;
run each new one once in the Supabase SQL Editor. App Store listing text and
review notes are in `APP_STORE_SUBMISSION.md`.
