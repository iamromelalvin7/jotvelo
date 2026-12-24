import type { Page } from '@playwright/test';

import { choose, expect, open, stored, test } from './fixtures';

const answer = (page: Page, text: string) => page.once('dialog', (d) => d.accept(text));

// H4: structured database views — typed properties, rows, saved filtered and sorted views, relations; persists.
test('database: typed columns, filter and sort views, relation to a note, survives reload', async ({ page }) => {
  test.setTimeout(180_000);
  await open(page, '/notes', 'A little life reset');
  await page.getByLabel('Databases').click();
  answer(page, 'Reading list');
  await page.getByRole('button', { name: 'New database' }).click();
  await expect(page.getByText('No rows yet.')).toBeVisible();

  // columns: Name (text) and Status (select) exist; add Pages (number), Read (checkbox), About (relation to notes)
  for (const [name, type] of [
    ['Pages', 'Number'],
    ['Read', 'Checkbox'],
  ] as const) {
    answer(page, name);
    await page.getByRole('button', { name: 'Add property' }).click();
    await choose(page, type);
    await expect(page.getByLabel(`${name}, ${type} column`)).toBeVisible();
  }
  answer(page, 'About');
  await page.getByRole('button', { name: 'Add property' }).click();
  await choose(page, 'Relation');
  await choose(page, 'Notes');

  // three rows
  const books = [
    ['Dune', '612', 'Done'],
    ['Atomic Habits', '320', 'In progress'],
    ['Short story', '40', 'Done'],
  ];
  for (const [i, [title, pages, status]] of books.entries()) {
    await page.getByRole('button', { name: 'Add row' }).click();
    await page.getByLabel(`Name, row ${i + 1}`).fill(title);
    await page.getByLabel(`Pages, row ${i + 1}`).fill(pages);
    await page.getByLabel(`Pages, row ${i + 1}`).blur();
    await page.getByLabel(`Status, row ${i + 1}: empty`).click();
    await choose(page, status);
  }
  await page.getByRole('checkbox', { name: 'Read, row 1' }).click();
  await expect(page.getByRole('checkbox', { name: 'Read, row 1' })).toHaveAttribute('aria-checked', 'true');
  await page.getByLabel('About, row 2: empty').click();
  await choose(page, 'A little life reset');
  await expect(page.getByLabel('About, row 2: A little life reset')).toBeVisible();
  await expect(page.getByText('3 rows', { exact: true })).toBeVisible();

  // validation: text in a number column is rejected (stored empty)
  await page.getByLabel('Pages, row 3').fill('lots');
  await page.getByLabel('Pages, row 3').blur();
  await expect.poll(async () => (await stored(page)).databases[0].rows[2].values[(await stored(page)).databases[0].properties[2].id]).toBeNull();
  await page.getByLabel('Pages, row 3').fill('40');
  await page.getByLabel('Pages, row 3').blur();

  // a saved view: Status is Done, sorted by Pages descending
  answer(page, 'Finished');
  await page.getByLabel('Database actions').click();
  await choose(page, 'New view');
  await page.getByRole('tab', { name: 'Finished' }).click();
  await page.getByRole('button', { name: 'Add filter' }).click();
  await choose(page, 'Status');
  await choose(page, 'is');
  await choose(page, 'Done');
  await expect(page.getByText('2 of 3 rows', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Sort', exact: true }).click();
  await choose(page, 'Pages, ascending');
  await expect(page.getByLabel('Name, row 1')).toHaveValue('Short story');
  await expect(page.getByLabel('Name, row 2')).toHaveValue('Dune');
  await page.screenshot({ path: '.playwright-artifacts/e2e/database-view.png' });

  // the default view is untouched
  await page.getByRole('tab', { name: 'All' }).click();
  await expect(page.getByText('3 rows', { exact: true })).toBeVisible();

  // reload: everything persisted
  await page.reload();
  await expect(page.getByRole('group', { name: 'Reading list' })).toBeVisible({ timeout: 120_000 });
  await page.getByRole('tab', { name: 'Finished' }).click();
  await expect(page.getByText('2 of 3 rows', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: /Remove filter Status is Done/ }).click();
  await expect(page.getByText('3 rows', { exact: true })).toBeVisible();
  const db = (await stored(page)).databases[0];
  expect(db.properties.map((p: { name: string; type: string }) => `${p.name}:${p.type}`)).toEqual(['Name:text', 'Status:select', 'Pages:number', 'Read:checkbox', 'About:relation']);
  expect(db.rows.map((r: { values: Record<string, unknown> }) => r.values[db.properties[2].id])).toEqual([612, 320, 40]);
});
