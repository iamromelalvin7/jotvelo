import { expect, open, stored, test } from './fixtures';

// §7.8: check today and previous days, uncheck, counts/streaks/heatmap update; editor create and delete.
test('habit check-ins update counts, streaks and the heatmap', async ({ page }) => {
  await open(page, '/habits', 'Check-ins this week');
  await page.getByLabel('New habit').click();
  await page.getByPlaceholder('e.g. Read 10 pages').fill('Stretch');
  await page.getByLabel('Icon leaf').click();
  await page.getByRole('tab', { name: '5' }).click();
  await page.getByPlaceholder('07:30').fill('07:30');
  await page.getByRole('button', { name: 'Add habit' }).click();
  const card = page.getByRole('group', { name: 'Stretch' });
  await expect(card.getByText('0/5 this week')).toBeVisible();

  await page.getByLabel('Check in Stretch').click();
  await expect(card.getByText('1/5 this week')).toBeVisible();
  await expect(card.getByText('1 day streak · best 1')).toBeVisible();
  await expect(card.getByRole('checkbox', { name: /, checked in$/ })).toHaveCount(1);

  // yesterday from the 35-day heatmap (cell 34 of 35)
  const cells = card.getByRole('checkbox', { name: /^\w+day, \w+ \d+/ });
  await cells.nth(33).click();
  await expect(card.getByText('2 day streak · best 2')).toBeVisible();
  await expect(card.getByRole('checkbox', { name: /, checked in$/ })).toHaveCount(2);

  // uncheck today
  await cells.nth(34).click();
  await expect(card.getByText('1/5 this week')).toBeVisible();
  await expect(card.getByText('1 day streak · best 1')).toBeVisible(); // only yesterday remains
  const h = (await stored(page)).habits.find((x: { title: string }) => x.title === 'Stretch');
  expect(h).toMatchObject({ icon: 'leaf', target: 5, time: '07:30' });
  expect(h.days).toHaveLength(1);

  // delete
  await page.getByRole('button', { name: 'Edit Stretch' }).click();
  page.once('dialog', (d) => d.accept());
  await page.getByRole('button', { name: 'Delete habit' }).click();
  await expect(page.getByText('Stretch')).toHaveCount(0);
});
