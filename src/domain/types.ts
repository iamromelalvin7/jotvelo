/** Record shapes, matching the prototype's JSON model (storage key `notera-v1`). */
export type LocalDate = string; // YYYY-MM-DD in the device's local time zone
export type ID = string;

export type Attachment = {
  name: string;
  data: string; // data URL (legacy) or file URI (native)
  type?: string;
  size?: number;
  annotations?: { page: number; text: string }[]; // legacy, read-only
};
export type NoteVersion = { title: string; body: string; date: string };
export type NoteColor = 'plain' | 'sage' | 'sand' | 'rose' | 'blue';

export type Note = {
  id: ID;
  title: string;
  body: string; // sanitized HTML
  folder: string;
  tags: string; // comma separated
  date: LocalDate;
  pinned: boolean;
  archived?: boolean;
  project?: ID;
  color?: NoteColor;
  updated?: string;
  daily?: LocalDate;
  links: ID[];
  files: Attachment[];
  versions: NoteVersion[];
  deletedAt?: LocalDate;
};

export type Entry = { id: ID; title: string; body: string; date: LocalDate; mood: number; group?: string };

export type Repeat = 'Never' | 'Daily' | 'Weekly' | 'Monthly';
export type Priority = 'Normal' | 'High' | 'Low';
export type TaskStatus = 'To do' | 'In progress' | 'Done';
export type Subtask = { title: string; done: boolean };
export type Task = {
  id: ID;
  title: string;
  desc?: string;
  date: LocalDate | '';
  time?: string;
  duration?: number;
  repeat?: Repeat;
  priority: Priority;
  status?: TaskStatus;
  done: boolean;
  reminder?: boolean;
  project?: ID;
  goal?: ID;
  note?: ID;
  subtasks: Subtask[];
  nextCreated?: boolean;
  lastReminder?: string;
};

export type Habit = {
  id: ID;
  title: string;
  /** SVG icon key (see components/icon habitIcons). Legacy `emoji` is kept for prototype backups. */
  icon: string;
  emoji?: string;
  days: LocalDate[];
  target?: number;
  category?: string;
  time?: string;
  lastReminder?: LocalDate;
};

export type Milestone = { title: string; done: boolean };
export type Goal = {
  id: ID;
  title: string;
  desc: string;
  date: LocalDate;
  deadline?: LocalDate;
  progress: number;
  category?: string;
  milestones: Milestone[];
};

export type Project = { id: ID; title: string; desc: string; deadline: string; status: string; color: string; date?: LocalDate };

export type QuickAction = 'note' | 'journal' | 'task' | 'voice' | 'daily' | 'inbox' | 'habit';
export type HomeSection = 'recent' | 'tasks' | 'reflection' | 'habits';

export type Prefs = {
  onboarded: boolean;
  accent: 'Midnight' | 'Forest' | 'Ocean' | 'Plum' | 'Clay';
  sections: HomeSection[];
  hidden: string[];
  quick: QuickAction[];
  compact: boolean;
  tabletSplit: boolean;
  jotveloPalette?: boolean;
  browserReminders?: boolean;
};

export type VaultConfig = { salt: string; iv: string; data: string };

export type Workspace = {
  name: string;
  theme: 'system' | 'light' | 'dark';
  notes: Note[];
  journal: Entry[];
  tasks: Task[];
  habits: Habit[];
  goals: Goal[];
  projects: Project[];
  databases: import('./databases').Database[];
  folders: string[];
  moods: Record<LocalDate, number>;
  trash: Note[];
  customTemplates: { name: string; body: string }[];
  recentOpened: ID[];
  mobilePrefs: Prefs;
  vaultConfig?: VaultConfig;
  legacyBoards?: unknown[];
  studyFolderRemoved?: boolean;
  [legacy: string]: unknown; // unknown legacy properties are preserved
};
