# Jotvelo

A calm personal workspace for notes, journaling, planning, projects, goals and habits. It's built as an iOS-first React Native app with Expo and designed for iOS 26 (Liquid Glass).

Free for everyone. Status: in development.

## Run

```sh
npm install
npx expo start --web     # web preview (layout/flows; Liquid Glass is simulated)
npm test                 # unit tests (Jest, src/tests)
npm run test:e2e         # end-to-end tests (Playwright, WebKit, against the web build)
node --test server/sync-server.test.mjs   # sync server tests
node server/sync-server.mjs --port 8787 --data ./sync-data.json   # run a sync server
npm run typecheck
```

The E2E suite starts `expo start --web` on port 8081 itself, or reuses one that's already running. Install its browser once with `npx playwright install webkit`. The HTML report and screenshots go to `.playwright-artifacts/`. Results against the spec's acceptance tests are in [docs/traceability.md](docs/traceability.md).

Running on an iPhone needs a development build, because `react-native-quick-crypto` is a native module that Expo Go doesn't include. Build it with EAS (`npx eas-cli@latest build --profile development --platform ios`, or `--profile preview --platform android` for an Android APK). That requires an Expo account, plus an Apple Developer account for iOS.

## Architecture

```
src/
  app/          routes (expo-router): native tabs, per-tab stacks, sheets
  features/     screens by area (today, notes, editor, journal, planner)
  components/   shared UI: Glass, Press, Check, Icon, typography
  domain/       records, local dates, recurrence, streaks, migrations, backup
  storage/      workspace store + repositories (SQLite on iOS, localStorage on web)
  security/     HTML sanitizer, vault encryption and session lifecycle
  theme/        brand tokens, accents, light/dark
  lib/          platform adapters: files, print, reminders (.web.ts variants)
  sync/         sync engine (offline queue, conflicts), HTTP transport, background controller
server/         reference sync server (Node, no dependencies) and its tests
  tests/        Jest unit tests
e2e/            Playwright end-to-end specs
```

- **Storage.** On iOS the workspace lives in SQLite (`jotvelo.db`), with one row per record and a schema version in `PRAGMA user_version`. Each change writes only the records that changed, in one transaction. If a save fails, the edits stay in memory and are retried on the next change, and a banner explains what happened. A snapshot of the current workspace is kept before a backup is restored.
- **Migrations.** Data from the HTML prototype (`notera-v1`) and its JSON backups is accepted. The Study folder moves to Personal, old idea boards come back as notes, unknown legacy fields are kept, and every note and journal body is re-sanitized on load.
- **Locked entries.** Encryption is PBKDF2-SHA256 (310,000 iterations) into AES-GCM-256, with a random 16-byte salt and a fresh 12-byte IV on every save. This is byte-compatible with the prototype. Only the salt, IV and ciphertext are stored. The vault auto-locks after 5 minutes idle, when the app goes to the background, and on Lock now. No password recovery is possible.

- **Editor.** Notes and journal entries use a contenteditable document hosted in a WebView on iOS and an iframe on web, with a strict CSP and a JSON message bridge. The formatting bar is native (Liquid Glass). Bodies are sanitized with an allowlist on load, import and save.
- **Sync and sharing.** Off by default. Settings › Sync and sharing connects to a sync server you run (`server/sync-server.mjs`). Every note, entry, task, habit, project, goal, database and setting is one record. Edits are queued on the device and pushed when online, so offline edits are never lost. Conflicts resolve per record: the later edit wins. The owner invites others with codes that can edit or only view, and the server enforces the role. Joining replaces the joining device's content with the shared workspace. Access tokens are stored outside the workspace, so they never appear in backups.
- **Databases.** Notes › Databases: tables with text, number, select, date, checkbox and relation columns. Saved views combine AND filters with a sort. Relations link rows to notes, tasks and projects.
- **Reminders.** On iOS, tasks with Remind me on and habits with a time are scheduled as local notifications (up to 60 pending). On web, in-app reminders appear while Jotvelo is open.

## Limitations (current)

- Ordinary notes and journal entries are stored on the device without encryption. Only Locked entries are encrypted.
- Sync needs a server you host. There is no hosted Jotvelo service or account system: access is by invite code. The server stores ordinary records in plain text, so run it yourself behind HTTPS. Sync is last-writer-wins per record, so two people editing the same note at once keep the later version rather than merging the text.
- No iOS or Android build has been run on a device yet. This Windows machine can't build for iOS, and has no Android SDK. Both native JavaScript bundles compile. That includes SQLite, native crypto, the WebView editor, notifications, recording, printing and the camera. Unit tests cover the shared logic, and 34 E2E tests (including two-device sync, databases, axe accessibility scans and a prototype comparison) cover the same screens through the web build. Blockers and how to clear them are in docs/traceability.md.
- Deliberate differences from the prototype: no desktop sidebar layout; long press and menus instead of swipe and drag-to-reschedule; SVG habit icons instead of emoji; iOS keyboard dictation instead of browser speech recognition. See [docs/traceability.md](docs/traceability.md).
