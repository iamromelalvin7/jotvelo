# Traceability matrix (§7 acceptance tests, §9 parity audit)

Results come from runs on 2026-12-24:

- **Unit:** `npm test`, Jest: 73 of 73 passed.
- **E2E:** `npm run test:e2e`, Playwright, WebKit at 390×844: 24 of 24 passed. These tests run the same React Native code through Expo web.

What a result means:

- **Pass**: an automated test ran and passed.
- **Code only**: implemented, with no automated test.
- **Not run**: the code exists, but only on iOS, and it has not been run on a device. No iOS build has been made yet, because that needs the owner's Expo and Apple accounts.
- **Deviation**: deliberately different from the prototype, with the reason given.
- **Planned**: not built.

All web E2E results stand in for iOS behaviour. The iOS-only code paths are not verified until a development build runs on a phone. These are SQLite storage, the WebView editor, native tabs and sheets, notifications, recording, printing, camera and haptics.

## §7 acceptance tests

| # | Test | Where | Result |
|---|---|---|---|
| 1 | Layout at 320, 390, 820 and 1440 px, light and dark: no overflow or clipping, correct palette | `e2e/layout.spec.ts` (8 tests × 7 screens), screenshots in `.playwright-artifacts/e2e/` | Pass. At 820 and 1440 px the phone layout stretches to full width, because there is no desktop sidebar shell (see A1). |
| 2 | Note create, edit, pin, move, search, archive, trash, restore and delete; special characters; several tags; reload | `e2e/notes.spec.ts` › note lifecycle; `notes.test.ts` | Pass |
| 3 | Rich note: formatting, checklist and table | `e2e/editor.spec.ts` › rich note | Pass |
| 3 | Image, block reorder, autosave and reopen, history restore | `e2e/editor.spec.ts` › rich note, plus draw | Pass. Images are inserted through the picker, which is not automated. |
| 3 | Import, export, text-to-task | `notes.test.ts` (markdown, textToTask); `e2e/editor.spec.ts` › text-to-task | Pass. File import and export dialogs: code only. |
| 3 | Mic and camera permission errors | `voice-recorder.tsx`, `lib/files.ts` | Not run. Permission denial shows an explanation. |
| 4 | Daily note opened twice gives one record; apply a template and edit it | `e2e/notes.spec.ts` › daily note; `notes.test.ts` | Pass |
| 5 | Journal entries on several dates, moods, group filter, calendar, counts | `e2e/journal.spec.ts`; `journal.test.ts` | Pass |
| 6 | Tasks: details, subtasks, complete and reopen, reschedule, recurrence, buckets, .ics | `e2e/planner.spec.ts` › tasks; `planner.test.ts` | Pass |
| 7 | Project and goal: links, milestones, progress; deleting a project keeps its tasks | `e2e/planner.spec.ts` › projects and goals | Pass |
| 8 | Habits: check today and past days, uncheck; counts, streaks and heatmap update | `e2e/habits.spec.ts`; `habits.test.ts` | Pass |
| 9 | Personalization (sections, shortcuts, name, theme, accent) survives a reload; onboarding | `e2e/settings.spec.ts`; `prefs.test.ts` | Pass. This found a bug, now fixed: hidden sections were reset on every load, which the prototype also does. |
| 10 | Vault: weak, wrong and right passwords; no plaintext in storage, search or export; locks on leaving and after 5 minutes idle | `e2e/vault.spec.ts` (uses a fake clock); `vault.test.ts` | Pass. Locking when the app goes to the background: code only (AppState). |
| 11 | Backup and restore, malformed import rejected, clearing samples keeps the user's records | `e2e/settings.spec.ts` › backup; `backup.test.ts` | Pass |
| 11 | Fallback when storage is unavailable | `storage-banner.tsx`, `store.test.ts` (save failure, retry) | Pass (unit) |
| 12 | Keyboard shortcuts | `e2e/shell.spec.ts` › keyboard | Pass. This found a bug, now fixed: shortcuts didn't fire while typing in a field. |
| 12 | 5,000 notes | `e2e/shell.spec.ts` | Pass. Reload and render took about 2.7 s; search took 0.11 s. The list pages 48 at a time. |
| 12 | Works offline after load | `e2e/shell.spec.ts` | Pass. Offline after a cold start is inherent on iOS because the bundle is local; not run. |
| 12 | Screen-reader names | Every control has a role and a name; the E2E suite drives the app only through roles and labels | Pass (by construction). VoiceOver: not run. |

## §9 parity audit

### A. Shell, search and navigation

| Item | Implemented in | Test | Result / outstanding |
|---|---|---|---|
| A1 Destinations: tabs Today, Notes, Create, Journal, Planner; Habits and Settings through the avatar | `app/(tabs)`, `features/today/header-actions*` | layout, settings specs | Pass on mobile. Deviation: the desktop sidebar and breadcrumb are not built, because this is an iPhone app. |
| A2 Create sheet: Note, Journal entry, Task, Habit, Quick capture (plus Daily note, Template, Web link) | `app/create.tsx` | shell spec (capture) | Pass. Projects and goals are created in Planner. |
| A3 Global search: suggestions for an empty query; multi-term and case-insensitive; grouped Notes, Journal, Tasks, Projects, Goals, Habits; opens items; skips trash and locked entries; capped at 40 | `domain/search.ts`, `app/search.tsx` | `search.test.ts`; shell and vault specs | Pass. `useDeferredValue` replaces the 100 ms debounce. |
| A4 Ctrl/Cmd+K, Ctrl/Cmd+Shift+N, Escape; pull down on Today for search | `components/shortcuts.web.tsx`; RefreshControl on Today | shell spec | Keys: pass. Pull-down: not run (iOS). |
| A5 Close and back controls, empty states, feedback, names | `Sheet`, `TopBar`, toasts, `Empty` | all specs | Pass |

### B. Today and personalization

| Item | Implemented in | Test | Result / outstanding |
|---|---|---|---|
| B1 Greeting, summary metrics and links, 2 recent notes, tasks, reflection and mood, habit rows | `features/today` | layout and settings specs | Pass |
| B2 Onboarding choices, Set up and Skip; show, hide and move sections; 1–4 shortcuts; compact cards | `app/onboarding.tsx`, `domain/prefs.ts`, `app/settings.tsx` | `prefs.test.ts`, settings spec | Pass. The iPad side-by-side toggle is stored only; it has no iPad layout yet. |
| B3 System, Light and Dark; five accents (Midnight by default); name | `app/settings.tsx`, `theme/` | settings and layout specs | Pass |

### C. Notes

| Item | Implemented in | Test | Result / outstanding |
|---|---|---|---|
| C1 Seven new-note choices | `newNoteMenu` | notes spec (blank, daily, template, capture) | Pass. Voice opens a note and points to iOS keyboard dictation. |
| C2 Daily note: one record, headings, daily tag | `openDailyNote` | `notes.test.ts`, notes spec | Pass |
| C3 Quick capture of a note to Inbox or a task to Unscheduled | `app/capture.tsx` | `notes.test.ts`, settings and shell specs | Pass |
| C4 Web link (http and https only); .txt, .md and .markdown import up to 500 KB | `saveWebLink`, `importTextNote` | `notes.test.ts` | Pass (unit); the file dialog is code only |
| C5 12 templates; custom template add and delete | `domain/templates.ts`, `app/templates.tsx` | `notes.test.ts`, notes spec | Pass |
| C6 Search, sort, pinned first, grid and list, tag chips, folder filters, manage folders (protected, duplicates rejected), no Study folder | `notes-screen.tsx`, `app/folders.tsx` | `notes.test.ts`, notes spec | Pass. Grid view: code only. |
| C7 Card details, pages of 48 with Load more, long-press menu, trash with restore and delete forever, history | `NoteRow`, `NoteCard` | notes and shell specs | Pass. Deviation: no horizontal swipe; long press and the menu cover the same actions. |

### D. Rich editor and files

| Item | Implemented in | Test | Result / outstanding |
|---|---|---|---|
| D1 Toolbar: add block, undo, redo, reorder, draw, find and replace, B/I/U, lists, checklist, image, heading, quote, table, toggle, link | `features/editor/toolbar.tsx` | editor spec | Pass. Deviation: no full-screen toggle, since the phone editor is already full screen. Dictation is the iOS keyboard mic. |
| D2 All 12 block types; drawing canvas with ink, width, Undo, Clear, Insert, Close | `editor-html.ts` | editor spec › draw | Pass |
| D3 Title, words and characters, save status, folder, tags, colour, links and backlinks, project, pin; ~600 ms autosave; 15 versions; no empty note on close | `app/note/[id].tsx`, `saveNote` | `notes.test.ts`, editor spec | Pass |
| D4 Paste Markdown, text-to-task, Share, Markdown export, Print or PDF | note actions menu, `lib/print*` | `notes.test.ts`, editor spec | Pass for the logic. The share and print dialogs are code only (iOS print: not run). |
| D5 Attachments: type list, 750 KB per file, 1.5 MB per note, images up to 1.5 MB | `attachmentError`, `lib/files*` | `notes.test.ts` | Pass (unit) |
| D6 Camera photo; voice clip up to 45 s, attached, microphone released; legacy PDF comments read-only | `pickImage('camera')`, `voice-recorder.tsx` | none | Not run. A browser cannot use a microphone or camera in a headless test. |
| D7 Keep the recording if the editor closes mid-recording | the recorder's unmount cleanup attaches the clip | none | Code only |

### E. Journal

| Item | Implemented in | Test | Result / outstanding |
|---|---|---|---|
| E1 Create, edit and delete; date, title, body, five moods, six default groups plus migrated groups; filter; newest first | `app/entry/[id].tsx`, `domain/journal.ts` | journal spec, `journal.test.ts` | Pass. This found a bug, now fixed: the default groups were missing. |
| E2 Prompts, four templates, mood, calendar, counts, On this day, Entries and Locked | `journal-screen.tsx` | journal spec | Pass |
| E3 Locked content never reaches search, moods or recents | vault storage is separate | vault spec | Pass |

### F. Planner

| Item | Implemented in | Test | Result / outstanding |
|---|---|---|---|
| F1 Tabs, 7-day summary, Day, Week, Month and Year, navigation, buckets, valid .ics | `planner-screen.tsx`, `tasksToIcs` | planner spec, `planner.test.ts` | Pass. Deviation: no drag to reschedule; a long-press menu offers Today, Tomorrow, Next week and No date. |
| F2 Task fields, duration 5–1440 min, subtasks; recurrence on completion with subtasks reset and monthly dates clamped | `app/task/[id].tsx`, `domain/planner.ts` | planner spec, `planner.test.ts` | Pass |
| F3 Reminders, no repeats | `domain/reminders.ts`, `lib/reminders*` | `reminders.test.ts` | Plan: pass. iOS notifications: not run. Web in-app toasts: code only. |
| F4 Projects: status, deadline, colour, progress; linked note and task; deleting keeps the records | `app/project/[id].tsx` | planner spec | Pass |
| F5 Goals: category, target, manual progress, milestones, linked tasks | `app/goal/[id].tsx` | planner spec, `planner.test.ts` | Pass |

### G. Habits

| Item | Implemented in | Test | Result / outstanding |
|---|---|---|---|
| G1 Title, icon, category, target 1–7, reminder time; edit and delete; 35-day heatmap; streaks; weekly progress; metrics | `app/habits.tsx`, `app/habit/[id].tsx` | habits spec, `habits.test.ts` | Pass. Deviation: an SVG icon picker replaces the emoji field, at the owner's request. Prototype emoji are mapped to icons. |
| G2 Habit reminders; Today uses the same state | `plannedReminders` | `reminders.test.ts` | Plan: pass. iOS delivery: not run. |

### H. Data, privacy and delivery

| Item | Implemented in | Test | Result / outstanding |
|---|---|---|---|
| H1 Settings: prefs, export and import with confirmation, ciphertext kept, clear samples, Locked link, reminders, truthful About | `app/settings.tsx` | settings and vault specs | Pass |
| H2 Vault: setup and confirm, wrong password, Encrypt & save, Lock now, 5-minute timeout, lock on leaving or backgrounding | `app/locked.tsx`, `security/` | vault spec, `vault.test.ts` | Pass (backgrounding: code only) |
| H3 Legacy `notera-v1`, Study migration, idea boards become notes, vault, prefs, no Pro tier | `domain/normalize.ts`, `storage/` | `backup.test.ts`, `store.test.ts` | Pass |
| H4 Production workstreams: sync, offline queue, structured database, collaboration, Android | none | none | Planned. Blocked on a backend and accounts. The iOS build needs the owner's EAS login. |
| H5 Free; no Study, standalone boards or PDF annotation editor | throughout | none | Pass (by construction) |

### I. Sign-off

- Every §9 item above has a route and a control.
- Every item is either tested or marked Code only, Not run, Deviation or Planned.
- The comparison against the prototype's source screenshots was visual only, in `.playwright-artifacts/progress/`. There is no pixel diff.
- `reference/JOTVELO_Source.html` is kept intact and gitignored.
