import { sanitizeHtml } from '@/security/sanitize';
import { update } from '@/storage/store';

/** The 12 built-in note templates, contents preserved from the prototype (l.254). */
/** Give every heading a writable paragraph so typing never continues inside the heading. */
const writable = (html: string) => html.replace(/<\/h2>(?!<p|<div)/g, '</h2><p><br></p>');

export const builtInTemplates: { name: string; body: string }[] = ([
  { name: 'Business plan', body: '<h2>Business overview</h2><p>Problem, solution and customers</p><h2>Market and competition</h2><h2>Revenue model</h2><h2>Next steps</h2>' },
  { name: 'Meeting notes', body: '<h2>Agenda</h2><h2>Discussion</h2><h2>Decisions</h2><h2>Action items</h2>' },
  { name: 'Weekly planner', body: '<h2>Top priorities</h2><h2>Monday – Friday</h2><h2>Weekend</h2><h2>Weekly review</h2>' },
  { name: 'Brain dump', body: '<h2>What’s on my mind?</h2><p>Capture ideas without editing.</p><h2>Next actions</h2>' },
  { name: 'Goal planner', body: '<h2>My goal</h2><h2>Why it matters</h2><h2>Milestones</h2><h2>Next step</h2>' },
  { name: 'Daily journal', body: '<h2>Today I feel…</h2><h2>One small win</h2><h2>Tomorrow I will…</h2>' },
  { name: 'Travel planner', body: '<h2>Destination</h2><h2>Itinerary</h2><h2>Packing list</h2><h2>Budget</h2>' },
  { name: 'Shopping list', body: '<div><input type="checkbox"> Item</div><div><input type="checkbox"> Item</div>' },
  { name: 'Content calendar', body: '<h2>Campaign objective</h2><h2>Content ideas</h2><h2>Posting schedule</h2><h2>Performance review</h2>' },
  { name: 'Reading list', body: '<h2>Want to read</h2><h2>Currently reading</h2><h2>Finished</h2>' },
  { name: 'Budget planner', body: '<h2>Income</h2><h2>Expenses</h2><h2>Savings</h2><h2>Review</h2>' },
  { name: 'Project proposal', body: '<h2>Overview</h2><h2>Scope</h2><h2>Deliverables</h2><h2>Timeline</h2><h2>Budget</h2>' },
] as { name: string; body: string }[]).map((t) => ({ ...t, body: writable(t.body) }));

export function addCustomTemplate(name: string, body: string) {
  const n = name.trim();
  if (!n) return 'Enter a template name.';
  update((w) => {
    w.customTemplates.push({ name: n, body: sanitizeHtml(body) });
  });
  return null;
}

export const deleteCustomTemplate = (index: number) =>
  update((w) => {
    w.customTemplates.splice(index, 1);
  });

/** Journal templates (l.270). */
const rawJournal: Record<'Morning' | 'Evening' | 'Gratitude' | 'Future', string> = {
  Morning: '<h2>How do I feel this morning?</h2><h2>My intentions</h2><h2>Three priorities</h2>',
  Evening: '<h2>Today’s wins</h2><h2>What challenged me?</h2><h2>Tomorrow’s intention</h2>',
  Gratitude: '<h2>Three things I am grateful for</h2><p>1. </p><p>2. </p><p>3. </p>',
  Future: '<h2>Dear future me,</h2><p> </p>',
};
export const journalTemplates = Object.fromEntries(Object.entries(rawJournal).map(([k, v]) => [k, writable(v)])) as typeof rawJournal;

export const prompts = [
  'What made today meaningful?',
  'What are three things you are grateful for?',
  'What would you tell your future self?',
  'What is one small win worth celebrating?',
  'What do you want to make room for?',
  'What did you learn about yourself today?',
];
export const promptFor = (d = new Date()) => prompts[d.getDate() % prompts.length];
