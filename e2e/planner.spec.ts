import { readFileSync } from 'node:fs';

import { choose, expect, longPress, open, stored, test } from './fixtures';

type T = { title: string; date: string; done: boolean; project?: string; repeat?: string; subtasks: { title: string; done: boolean }[] };
const task = async (page: import('@playwright/test').Page, title: string): Promise<T> => (await stored(page)).tasks.find((t: T) => t.title === title);

// §7.6: tasks with date/time/priority/status, subtasks, complete/reopen, reschedule, recurrence, .ics, buckets.
test('tasks: details, completion, reschedule, recurrence, buckets and calendar export', async ({ page }) => {
  await open(page, '/planner', 'Last 7 days');
  await page.getByLabel('New task').click();
  await page.getByPlaceholder('What needs doing?').fill('Dentist; bring card, ID');
  await page.getByPlaceholder('09:30').fill('14:15');
  await page.getByRole('tab', { name: 'High' }).click();
  await page.getByRole('tab', { name: 'In progress' }).click();
  await page.getByPlaceholder('Add subtasks, one per line').fill('Insurance card\nAsk about whitening');
  await page.getByRole('button', { name: 'Add task' }).click();
  await expect(page.getByText(/14:15 · 30 min · 0\/2 subtasks/)).toBeVisible();
  expect(await task(page, 'Dentist; bring card, ID')).toMatchObject({ priority: 'High', status: 'In progress', time: '14:15' });

  await page.getByLabel('Complete Dentist; bring card, ID').click();
  await expect.poll(async () => (await task(page, 'Dentist; bring card, ID')).done).toBe(true);
  await page.getByLabel('Reopen Dentist; bring card, ID').click();
  await expect.poll(async () => (await task(page, 'Dentist; bring card, ID')).done).toBe(false);

  // reschedule: tomorrow (Upcoming), then no date (Unscheduled)
  const today = (await task(page, 'Dentist; bring card, ID')).date;
  await longPress(page, 'Dentist; bring card, ID');
  await choose(page, 'Tomorrow');
  await expect.poll(async () => (await task(page, 'Dentist; bring card, ID')).date > today).toBe(true);
  await expect(page.getByText('Upcoming')).toBeVisible();
  await longPress(page, 'Dentist; bring card, ID');
  await choose(page, 'No date');
  await expect.poll(async () => (await task(page, 'Dentist; bring card, ID')).date).toBe('');
  await longPress(page, 'Dentist; bring card, ID');
  await choose(page, 'Tomorrow');

  // recurring daily task: completing creates the next occurrence with subtasks reset
  await page.getByLabel('New task').click();
  await page.getByPlaceholder('What needs doing?').fill('Water plants');
  await page.getByRole('tab', { name: 'Daily' }).click();
  await page.getByPlaceholder('Add subtasks, one per line').fill('Balcony');
  await page.getByRole('button', { name: 'Add task' }).click();
  await page.getByLabel('Complete Water plants').click();
  await expect.poll(async () => (await stored(page)).tasks.filter((t: T) => t.title === 'Water plants').length).toBe(2);
  const occurrences = (await stored(page)).tasks.filter((t: T) => t.title === 'Water plants');
  const next = occurrences.find((t: T) => !t.done)!;
  expect(next.subtasks.every((s: { done: boolean }) => !s.done)).toBe(true);
  expect(next.date > occurrences.find((t: T) => t.done)!.date).toBe(true);

  // overdue: move a task to yesterday
  await page.getByLabel('New task').click();
  await page.getByPlaceholder('What needs doing?').fill('Late report');
  await page.getByLabel('Previous day').last().click(); // the sheet's date field, above the planner's own
  await page.getByRole('button', { name: 'Add task' }).click();
  await page.getByRole('button', { name: 'Today', exact: true }).click();
  await expect(page.getByText('Overdue')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Late report' })).toBeVisible();

  // .ics export: valid, escaped
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByLabel('Export calendar').click()]);
  const ics = readFileSync((await dl.path())!, 'utf8');
  expect(ics).toMatch(/^BEGIN:VCALENDAR\r\n/);
  expect(ics).toContain('SUMMARY:Dentist\\; bring card\\, ID');
  expect(ics).toContain('RRULE:FREQ=DAILY');
  expect(ics.trimEnd().endsWith('END:VCALENDAR')).toBe(true);
});

// §7.7: project and goal, linked tasks, milestones and progress, delete project keeps its tasks.
test('projects and goals: links, milestones, progress, delete keeps contents', async ({ page }) => {
  await open(page, '/planner', 'Last 7 days');
  await page.getByRole('tab', { name: 'Projects' }).click();
  await page.getByLabel('New project').click();
  await page.getByLabel('Name').fill('Kitchen renovation');
  await page.getByRole('button', { name: 'Save project' }).click();
  await page.getByRole('button', { name: 'New task', exact: true }).click();
  await page.getByPlaceholder('What needs doing?').fill('Get three quotes');
  await page.getByRole('button', { name: 'Add task' }).click();
  await expect(page.getByText('0% complete · 0/1 tasks')).toBeVisible();
  await page.getByLabel('Complete Get three quotes').click();
  await expect(page.getByText('100% complete · 1/1 tasks')).toBeVisible();
  const projectId = (await task(page, 'Get three quotes')).project;
  expect(projectId).toBeTruthy();

  page.once('dialog', (d) => d.accept());
  await page.getByRole('button', { name: 'Delete project' }).click();
  await expect.poll(async () => (await stored(page)).projects.some((p: { id: string }) => p.id === projectId)).toBe(false);
  const kept = await task(page, 'Get three quotes');
  expect(kept).toBeTruthy();
  expect(kept.project).toBeUndefined();

  // goal with milestones
  await page.goto('/planner');
  await page.getByRole('tab', { name: 'Goals' }).click();
  await page.getByLabel('New goal').click();
  await page.getByRole('textbox', { name: 'Goal' }).fill('Run a 10k');
  for (const m of ['5k without stopping', '8k', 'Race day']) {
    await page.getByPlaceholder('Add a milestone').fill(m);
    await page.getByRole('button', { name: 'Add', exact: true }).click();
  }
  await page.getByRole('button', { name: 'Save goal' }).click();
  await page.getByLabel('Complete 5k without stopping').click();
  await expect(page.getByText('33%', { exact: true }).last()).toBeVisible();
  const goal = (await stored(page)).goals.find((g: { title: string }) => g.title === 'Run a 10k');
  expect(goal.milestones.map((m: { done: boolean }) => m.done)).toEqual([true, false, false]);
});
