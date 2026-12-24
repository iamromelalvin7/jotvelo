# Jotvelo

A calm personal workspace for notes, journaling, planning, projects, goals and habits. It's built as an iOS-first React Native app with Expo and designed for iOS 26 (Liquid Glass).

Free for everyone. Status: in development.

## Run

```sh
npm install
npx expo start --web     # web preview (layout/flows; Liquid Glass is simulated)
npm test                 # unit tests (Jest)
npm run typecheck
```

Running on an iPhone needs a development build, because `react-native-quick-crypto` is a native module that Expo Go doesn't include. Build it with EAS (`npx eas-cli@latest build --profile development --platform ios`). That requires an Expo account and an Apple Developer account.

## Architecture

```
src/
  app/          routes (expo-router): native tabs, per-tab stacks, sheets
  features/     screens by area (today, …)
  components/   shared UI: Glass, Press, Check, Icon, typography
  domain/       records, local dates, recurrence, streaks, migrations, backup
  storage/      workspace store + repositories (SQLite on iOS, localStorage on web)
  security/     HTML sanitizer, vault encryption and session lifecycle
  theme/        brand tokens, accents, light/dark
  tests/        Jest unit tests
```

- **Storage.** On iOS the workspace lives in SQLite (`jotvelo.db`), with one row per record and a schema version in `PRAGMA user_version`. Each change writes only the records that changed, in one transaction. If a save fails, the edits stay in memory and are retried on the next change, and a banner explains what happened. A snapshot of the current workspace is kept before a backup is restored.
- **Migrations.** Data from the HTML prototype (`notera-v1`) and its JSON backups is accepted. The Study folder moves to Personal, old idea boards come back as notes, unknown legacy fields are kept, and every note and journal body is re-sanitized on load.
- **Locked entries.** Encryption is PBKDF2-SHA256 (310,000 iterations) into AES-GCM-256, with a random 16-byte salt and a fresh 12-byte IV on every save. This is byte-compatible with the prototype. Only the salt, IV and ciphertext are stored. The vault auto-locks after 5 minutes idle, when the app goes to the background, and on Lock now. No password recovery is possible.

## Limitations (current)

- Ordinary notes and journal entries are stored on the device without encryption. Only Locked entries are encrypted.
- No cloud sync or accounts yet. Data stays on the device, and backups are manual JSON exports.
- The SQLite and native crypto code paths have not been run on a device yet. Unit tests cover the shared logic on Node's WebCrypto and an in-memory repository.
