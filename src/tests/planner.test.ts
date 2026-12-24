import { toggleTask } from '@/domain/actions';
import {
  blankGoal,
  blankProject,
  blankTask,
  deleteProject,
  goalProgress,
  projectProgress,
  saveGoal,
  saveProject,
  saveTask,
  taskBuckets,
  tasksOn,
  tasksToIcs,
  weekSummary,
  yearCounts,
} from '@/domain/planner';
import { memoryRepository } from '@/storage/diff';
import { flush, getWorkspace, initStore, update } from '@/storage/store';

const TODAY = '2026-12-24';
beforeEach(async () => {
  await initStore(memoryRepository(), TODAY);
  await update((w) => {
    w.tasks = [];
  });
});
const task = (id: string) => getWorkspace().tasks.find((t) => t.id === id)!;

describe('task editor rules', () => {
  it('validates title, date and time; clamps duration; keeps status and done in sync', async () => {
    expect(saveTask(blankTask({ title: ' ' }))).toMatch(/title/);
    expect(saveTask(blankTask({ title: 'x', time: '25:00' }))).toMatch(/time/);
    expect(saveTask(blankTask({ title: 'x', date: '12/24/2026' }))).toMatch(/date/);
    const t = blankTask({ title: 'Run', duration: 9999, status: 'Done', subtasks: [{ title: 'shoes', done: true }, { title: ' ', done: false }] });
    expect(saveTask(t)).toBeNull();
    await flush();
    expect(task(t.id).duration).toBe(1440);
    expect(task(t.id).done).toBe(true);
    expect(task(t.id).subtasks).toHaveLength(1);
    saveTask({ ...task(t.id), status: 'In progress', duration: 1 });
    await flush();
    expect(task(t.id).done).toBe(false);
    expect(task(t.id).duration).toBe(5);
  });
});

describe('schedule views', () => {
  it('splits overdue, unscheduled and upcoming, and orders a day by time', async () => {
    saveTask(blankTask({ id: 'a', title: 'late', date: '2026-12-20' }));
    saveTask(blankTask({ id: 'b', title: 'someday', date: '' }));
    saveTask(blankTask({ id: 'c', title: 'soon', date: '2026-12-26' }));
    saveTask(blankTask({ id: 'd', title: 'afternoon', date: TODAY, time: '15:00' }));
    saveTask(blankTask({ id: 'e', title: 'morning', date: TODAY, time: '08:00' }));
    saveTask(blankTask({ id: 'f', title: 'any time', date: TODAY }));
    await flush();
    const b = taskBuckets(getWorkspace(), TODAY);
    expect(b.overdue.map((t) => t.id)).toEqual(['a']);
    expect(b.unscheduled.map((t) => t.id)).toEqual(['b']);
    expect(b.upcoming.map((t) => t.id)).toEqual(['c']);
    expect(tasksOn(getWorkspace(), TODAY).map((t) => t.id)).toEqual(['e', 'd', 'f']);
    expect(weekSummary(getWorkspace(), TODAY).at(-1)).toEqual({ date: TODAY, total: 3, done: 0 });
    expect(yearCounts(getWorkspace(), 2026)[11]).toBe(5);
  });

  it('repeating weekly task creates its successor 7 days later', async () => {
    saveTask(blankTask({ id: 'w', title: 'Review', date: TODAY, repeat: 'Weekly' }));
    await flush();
    toggleTask('w');
    await flush();
    expect(getWorkspace().tasks.some((t) => t.title === 'Review' && t.date === '2026-12-31' && !t.done)).toBe(true);
  });
});

describe('calendar export', () => {
  it('writes valid iCalendar with all-day, timed and repeating events, escaping text', () => {
    const ics = tasksToIcs([
      blankTask({ id: 't1', title: 'Pay rent, today; ok', date: '2026-12-31' }),
      blankTask({ id: 't2', title: 'Gym', date: TODAY, time: '07:30', duration: 45, repeat: 'Weekly' }),
      blankTask({ id: 't3', title: 'No date', date: '' }),
    ]);
    expect(ics.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true);
    expect(ics).toContain('DTSTART;VALUE=DATE:20261231');
    expect(ics).toContain('DTEND;VALUE=DATE:20270101');
    expect(ics).toContain('SUMMARY:Pay rent\\, today\\; ok');
    expect(ics).toContain('DTSTART:20261224T073000');
    expect(ics).toContain('DTEND:20261224T081500');
    expect(ics).toContain('RRULE:FREQ=WEEKLY');
    expect(ics).not.toContain('No date');
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(2);
  });
});

describe('projects', () => {
  it('tracks progress and deleting keeps notes and tasks', async () => {
    const p = { ...blankProject(), title: 'Launch' };
    expect(saveProject({ ...p, title: '' })).toMatch(/name/);
    saveProject(p);
    saveTask(blankTask({ id: 'p1', title: 'a', project: p.id, status: 'Done' }));
    saveTask(blankTask({ id: 'p2', title: 'b', project: p.id }));
    await update((w) => {
      w.notes[0].project = p.id;
    });
    expect(projectProgress(getWorkspace(), p.id)).toMatchObject({ done: 1, percent: 50 });
    expect(projectProgress(getWorkspace(), p.id).notes).toHaveLength(1);
    await deleteProject(p.id);
    expect(task('p1')).toBeDefined();
    expect(task('p1').project).toBeUndefined();
    expect(getWorkspace().notes[0].project).toBeUndefined();
  });
});

describe('goals', () => {
  it('computes progress from milestones and linked tasks, else uses the manual value', async () => {
    const g = { ...blankGoal(), title: 'Run 10k', progress: 30 };
    saveGoal(g);
    await flush();
    expect(goalProgress(getWorkspace(), getWorkspace().goals.find((x) => x.id === g.id)!)).toMatchObject({ percent: 30, computed: false });
    saveGoal({ ...g, milestones: [{ title: '5k', done: true }, { title: '8k', done: false }, { title: '', done: false }] });
    saveTask(blankTask({ title: 'Long run', goal: g.id, status: 'Done' }));
    await flush();
    const saved = getWorkspace().goals.find((x) => x.id === g.id)!;
    expect(saved.milestones).toHaveLength(2);
    expect(goalProgress(getWorkspace(), saved)).toMatchObject({ percent: 67, computed: true });
  });
});
