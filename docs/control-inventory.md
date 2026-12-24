# Prototype control inventory

Source: `reference/JOTVELO_Source.html` (176,483 bytes, byte-identical to the spec's Appendix A).
Line numbers refer to that file. Later redefinitions win; the final IA block starts at line 445.
Baseline screenshots: `.playwright-artifacts/baseline/` (390×844 and 1440×900, light + dark).

## iOS mapping decisions
- Tab bar: Today · Notes · Create (sheet, not a screen) · Journal · Planner. Habits and Settings open from the header avatar.
- Web modals → iOS sheets (`presentation: 'formSheet'`/`modal`); `confirm()` → `Alert.alert`; `prompt()` → small sheet with a text field.
- Long-press 550 ms / horizontal swipe on note cards → native context menu + swipeable row actions (both keep the explicit "…" button).
- Pull-down on Today opens search → keep (pull gesture on the Today scroll view) plus the header search button.
- Desktop sidebar, Ctrl/Cmd+K and Ctrl/Cmd+Shift+N → iPad hardware-keyboard shortcuts (later); not relevant on iPhone.

## Global shell (final `header`, `go`, l.465–486)
| Control | Behaviour |
|---|---|
| Wordmark `j.` + Jotvelo | Static brand |
| Search button | `openSearch` (l.437): 100 ms debounce, multi-term AND, groups Notes/Journal/Tasks/Projects/Goals/Habits, max 40, empty query → recent notes |
| Theme toggle | `toggleTheme` (l.340): flips light/dark from current effective scheme |
| Avatar (initial) | `go('settings')` |
| Create | `createMenu` (l.495): Note → `noteCreateMenu`, Journal entry, Task, Habit, Quick capture |
| `go(p)` redirects | projects/goals → Planner tab; inbox → Notes filter Inbox; templates → Notes; vault → Notes Locked; timeline → Journal; insights → Habits; unknown → Today. Saves editor draft, locks vault, bumps `privateEpoch` |

## Today (`dashboard`, l.360)
- Date line, greeting by hour (<12 morning, <18 afternoon, else evening) + first name, "Make today count.", Customize (sliders) button.
- Day summary card: Tasks left (today, not done), Habits done x/total, Timed tasks (today, has time, not done), progress = done/today's tasks. Arrow + each metric → Planner/Habits.
- Quick tiles from `prefs.quick` (1–4 of note, journal, task, voice, daily, inbox, habit).
- Onboarding banner "Make Jotvelo yours · Set up" until `prefs.onboarded`.
- Sections in `prefs.sections` order: recent (2 notes from `recentOpened` then updated), tasks (today + Add a task), reflection (journal card + 5 moods), habits (all habits with check + edit).
- `onboardWorkspace` (l.371): 4 purposes → sections; Skip. `customizeWorkspace` (l.375): show/hide + up/down, 1–4 shortcuts, Compact cards, Side-by-side editor on tablets, Save layout.

## Notes (`notesPage` final l.503 + `oldNotesView` wrapper l.390)
- Header: "Notes" / "Capture and organize your thoughts." / New note → `noteCreateMenu` (7 options: Blank, Daily, From template, Voice, Quick capture, Save web link, Import text).
- Segmented tabs: All notes / Locked (`switchPrivateSection`).
- Search row ("Find a note…", applied on change) + Note options (sort Recent/Oldest/Title, layout Grid/List, tags picker, Manage folders) + Daily note button.
- Folder strip: All, Pinned, folders…, Archive, Trash. Active `#tag` filter chip.
- Grid/List of `noteCard` (folder tag, pin star, "…" menu, title, excerpt, date · #firstTag, color class, project name, attachment count). 48 per page + "Load more (n remaining)".
- `noteActions`: Open, Pin/Unpin, Move to folder, Archive/Unarchive, Move to trash (confirm). Trash view: Restore / Delete forever (confirm).
- Folders: Inbox + Personal protected; rename/remove others; reserved names All/Pinned/Archive/Trash/#…; remove → notes move to Personal.
- `openDailyNote` (l.355): idempotent by `daily===today`; title long date; body headings "What matters today" / "Notes and ideas"; tag `daily`.
- `quickCapture` (l.221): Note → Inbox folder / Task → no date. `captureWebLink` (l.222): http(s) only, tag `web`, Inbox. `importTextNote` (l.223): .txt/.md/.markdown ≤500 KB, Markdown → HTML, title from filename.
- Templates: 12 built-in (l.254) + `customTemplates`; `useTemplate` opens editor with body + title.

## Note editor (`editNote` l.208 + mobile wrapper l.401 + `editbar` l.410)
- Top: title "Note"/"New note", Done (submits), Close (autosaves). Adds note to `recentOpened`.
- Tool row 1: + Block (12 block types, l.413), Undo, Redo, Reorder (list with up/down + drag), Draw (canvas: color, width 2–18, Undo ×15, Clear, Insert PNG), Find & replace.
- Tool row 2: Bold, Italic, Underline, • List, 1. List, Checklist, Image (≤1.5 MB jpeg/png/webp/gif), Dictate, Heading, Quote, Table, Toggle, Link (http/s), Full screen.
- "/" on empty line opens the block menu.
- Collapsible "Folder, tags & color": folder, tags, project, color plain/sage/sand/rose/blue.
- Word · character count, save status ("Autosave enabled" → "Saved locally" / "Not saved — export a backup"), Paste Markdown, Create task (selection → unscheduled task with `note` id), Share.
- Collapsible "Related notes & backlinks": multi-select links, "Referenced by" list.
- Attachments card: + File (pdf/txt/md/csv/png/jpg/jpeg/webp/mp3/wav/webm/m4a; 750 KB/file, 1.5 MB/note), Camera photo (inline image), Record audio (≤45 s, attaches webm). Legacy PDF page notes shown.
- Pin note checkbox, linked-note chips, Markdown export, Print / PDF, History (15 versions, restore with confirm), Archive/Unarchive, Trash.
- Autosave: 650 ms debounce; doesn't create a note until title ≠ Untitled, body text, files, or explicit Done; first edit of a session snapshots a version.

## Journal (`journalPage` l.272 wrapped l.511)
- Header + New entry; segmented Entries / Locked.
- Template buttons: Morning, Evening, Gratitude, Future self (bodies l.270).
- Prompt card (6 rotating prompts by day of month) + Start writing; Mood check-in (5 moods → `state.moods[date]`); On this day (same MM-DD, earlier years).
- Calendar (Monday-first, prev/next month, days with entries marked; tap → open entry or new dated entry) + stats Entries / This month.
- Entries list (group chips All + groups, newest first). Editor: title, date, mood, journal group, rich body, Delete/Cancel/Save.

## Planner (final `plannerPage` l.517 over l.246)
- Tabs Schedule / Projects / Goals; header action changes: New task / New project / New goal.
- Schedule: 7-day completion summary; Day/Week/Month/Year chips; ← Today → ; Export calendar (.ics); Day = week strip + day list + month calendar; Week = 7 day columns; Month = calendar + selected day; Year = 12 month cards with counts. Drag to reschedule. Overdue, Unscheduled tasks, Upcoming.
- Task editor: title, details, date (optional), start time, duration 5–1440 (default 30), repeat, priority, status, project, goal, reminder checkbox, subtasks (one per line + per-subtask checks), Delete/Cancel/Save.
- Completing a repeating task creates one successor (`nextCreated`), monthly clamps day, subtasks reset.
- Reminders: 15 s interval, `date===today && time===now`, `lastReminder` de-dupe, toast + optional notification.
- Projects: list (status, title, desc, progress, counts) → detail (← All projects, Edit, desc, deadline, progress, linked tasks/notes, New task / New note). Delete keeps notes/tasks and clears `project`.
- Goals: title, desc, category, progress (computed from milestones + linked tasks, else manual slider), target date, milestone toggles, linked tasks, Add linked task, Add vision note, Edit.

## Habits (`habitsPage` l.264)
- Metrics: Today x/y, Check-ins this week, Best daily streak. Today's habits list with check/edit.
- Card per habit: emoji + title, category, weekly x/target + progress, current streak, best streak, 35-day heatmap (tap toggles that date).
- Editor: title, emoji, category (Personal/Health/Work/Mindfulness/Other), target 1–7, reminder time. Reminder at time if not checked today, de-duped by `lastReminder`.

## Settings (`settingsPage` l.382)
- Personal: name, appearance System/Light/Dark, accent Midnight/Forest/Ocean/Plum/Clay, Dashboard Customize, Setup preferences.
- Data and privacy: Export (JSON), Import (validate → confirm → lock vault → migrate), Locked entries (opens Notes › Locked), reminders enable/disable, Clear sample content (only `initial` IDs).
- About: free for everyone; Local offline editing Available; Cloud sync Planned; Native mobile features Planned. (On iOS, reminders and biometrics become real — update copy truthfully.)

## Locked (final `lockedContent` / `unlockVault` / `editVaultNote`, l.531–548)
- Not set up: "Set a private password" (≥12 chars + confirm). Set up: "Unlock notes/journal entries". Status line; wrong password → "Unable to unlock".
- Unlocked: New locked note/entry, Lock now, grid of records (journal ones have a date). Editor: title, (date), private content, Delete/Cancel/Encrypt & save.
- PBKDF2-SHA256 310,000 → AES-GCM-256, 16-byte salt, 12-byte IV, `vaultConfig = {salt, iv, data}` (base64). Auto-lock 5 min idle, on hide, on leaving the section, on `go`; `privateEpoch` guards stale unlocks.

## Data model notes found in source (beyond the spec's types)
- `state`: name, theme, notes, journal, tasks, habits, goals, folders, moods, projects, trash, customTemplates, vault (legacy, unused), boards → legacyBoards, vaultConfig, mobilePrefs, recentOpened, studyFolderRemoved.
- `mobilePrefs`: onboarded, accent, sections, hidden, quick, compact, tabletSplit, jotveloPalette, browserReminders.
- Task extras: `nextCreated`, `lastReminder`, `note` (source note id). Habit extra: `lastReminder`. Attachment: `size`.
- Accent palettes (l.313): `[base, soft, deep, light]` per accent; accent colour rule in `applyAppearance` (l.334).

## Dead code — do not port as screens
Idea board/canvas (l.274–282, keep only `migrateLegacyBoards`), Insights (l.273), Life timeline (l.88), standalone Inbox/Templates/Projects/Goals/Vault pages (l.224, 227, 255, 269, 292), Pro/upgrade CSS, PDF annotation adding (l.430; keep read-only display), old `moreMenu`, old dashboard metrics/toolbar wrapper (l.300).

## Baseline issues found
- Note editor overflows horizontally at 390 px (second toolbar row, `mobile-*-m-editor.png`). Fix in the port.
- `TypeError: Cannot read properties of null (reading 'value')` was seen once during an automated run that crashed. It didn't happen again when each view ran on its own. Treating it as unconfirmed.
