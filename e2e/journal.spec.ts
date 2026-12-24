import { editorFrame, expect, open, stored, test, waitSaved } from './fixtures';

// §7.5: entries on several dates, mood, groups and filtering, calendar navigation and counts.
test('journal entries, moods, groups, calendar and counts', async ({ page }) => {
  await open(page, '/journal', 'Today’s prompt');
  const startCount = (await stored(page))?.journal.length ?? (await page.evaluate(() => 0));

  // entry 1: two days ago, Good, Gratitude
  await page.getByLabel('New entry').click();
  await page.getByLabel('Entry title').fill('Trip notes');
  await page.getByLabel('Previous day').click();
  await page.getByLabel('Previous day').click();
  await page.getByRole('radio', { name: 'Good' }).click();
  await page.getByRole('button', { name: 'Gratitude', exact: true }).click();
  await editorFrame(page).locator('#ed').click();
  await page.keyboard.type('Grateful for the coast road');
  await waitSaved(page, 'Grateful for the coast road');
  await page.getByRole('button', { name: 'Journal', exact: true }).click();

  // entry 2: today, Low, Work
  await page.getByLabel('New entry').click();
  await page.getByLabel('Entry title').fill('Hard day');
  await page.getByRole('radio', { name: 'Low' }).click();
  await page.getByRole('button', { name: 'Work', exact: true }).click();
  await editorFrame(page).locator('#ed').click();
  await page.keyboard.type('Long meetings');
  await waitSaved(page, 'Long meetings');
  await page.getByRole('button', { name: 'Journal', exact: true }).click();

  const w = await stored(page);
  expect(w.journal.length).toBe(startCount + 2);
  const trip = w.journal.find((e: { title: string }) => e.title === 'Trip notes');
  const hard = w.journal.find((e: { title: string }) => e.title === 'Hard day');
  expect(trip).toMatchObject({ mood: 3, group: 'Gratitude' });
  expect(hard).toMatchObject({ mood: 0, group: 'Work' }); // moods are stored 0 (Low) … 4 (Great)
  expect(trip.date < hard.date).toBe(true);

  // group filter
  await page.getByRole('tab', { name: 'Gratitude' }).click();
  await expect(page.getByRole('button', { name: 'Trip notes' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Hard day' })).toHaveCount(0);
  await page.getByRole('tab', { name: 'All' }).click();

  // reverse chronological list: Hard day (today) before Trip notes
  const titles = await page.getByRole('button', { name: /^(Trip notes|Hard day)$/ }).allInnerTexts();
  expect(titles.findIndex((t) => t.includes('Hard day'))).toBeLessThan(titles.findIndex((t) => t.includes('Trip notes')));

  // calendar marks the day with an entry and navigates months
  const tripDay = new Date(trip.date + 'T12:00').toDateString();
  await expect(page.getByLabel(new RegExp(`^${tripDay}, \\d+ items$`))).toBeVisible();
  await page.getByLabel('Previous month').click();
  await page.getByLabel('Next month').click();
  await expect(page.getByLabel(new RegExp(`^${tripDay}`))).toBeVisible();
});
