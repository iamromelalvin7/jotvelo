import { choose, editorFrame, expect, longPress, open, stored, test, waitSaved } from './fixtures';

const TITLE = 'Q3 plan: R&D <draft> “quotes” — café';

// §7.2: create, edit, pin, move, search, archive, trash, restore, delete; special characters; tags; reload.
test('note lifecycle persists across reload', async ({ page }) => {
  await open(page, '/notes', 'A little life reset');
  await page.getByLabel('New note').click();
  await page.getByRole('button', { name: 'Blank note' }).click();
  await page.getByLabel('Note title').fill(TITLE);
  await editorFrame(page).locator('#ed').click();
  await page.keyboard.type('Budget 50% & timeline <soon>');
  page.once('dialog', (d) => d.accept('work, ideas, q3'));
  await page.getByLabel('Note actions').click();
  await choose(page, 'Tags');
  await waitSaved(page, 'ideas, q3');
  await page.getByRole('button', { name: 'Notes', exact: true }).click();

  await page.reload();
  await expect(page.getByRole('button', { name: TITLE })).toBeVisible({ timeout: 120_000 });
  const saved = (await stored(page)).notes.find((n: { title: string }) => n.title === TITLE);
  expect(saved.tags).toBe('work, ideas, q3');
  expect(saved.body).toContain('Budget 50% &amp; timeline &lt;soon&gt;');

  // search: case-insensitive, multiple words, special characters
  await page.getByPlaceholder('Search notes').fill('r&d CAFÉ');
  await expect(page.getByRole('button', { name: TITLE })).toBeVisible();
  await page.getByPlaceholder('Search notes').fill('');

  // pin, move, archive
  await longPress(page, TITLE);
  await choose(page, 'Pin');
  await longPress(page, TITLE);
  await choose(page, 'Move to folder');
  await choose(page, 'Work');
  await expect.poll(async () => (await stored(page)).notes.find((n: { title: string }) => n.title === TITLE)).toMatchObject({ pinned: true, folder: 'Work' });
  await longPress(page, TITLE);
  await choose(page, 'Archive');
  await expect(page.getByRole('button', { name: TITLE })).toHaveCount(0);
  await page.getByRole('tab', { name: 'Archive' }).click();
  await expect(page.getByRole('button', { name: TITLE })).toBeVisible();

  // trash, restore, delete forever
  await longPress(page, TITLE);
  await choose(page, 'Move to Trash');
  await page.getByRole('tab', { name: 'Trash' }).click();
  await page.getByRole('button', { name: TITLE }).click();
  await choose(page, 'Restore');
  await expect.poll(async () => (await stored(page)).notes.some((n: { title: string }) => n.title === TITLE)).toBe(true);
  await page.getByRole('tab', { name: 'Archive' }).click();
  await longPress(page, TITLE);
  await choose(page, 'Move to Trash');
  await page.getByRole('tab', { name: 'Trash' }).click();
  page.once('dialog', (d) => d.accept());
  await page.getByRole('button', { name: TITLE }).click();
  await choose(page, 'Delete forever');
  await expect(page.getByRole('button', { name: TITLE })).toHaveCount(0);
  const w = await stored(page);
  expect([...w.notes, ...w.trash].some((n: { title: string }) => n.title === TITLE)).toBe(false);
});

// §7.4: the daily note is one record per day; a template can be applied and edited.
test('daily note opens the same record twice; template applies and edits', async ({ page }) => {
  await open(page, '/notes', 'A little life reset');
  for (let i = 0; i < 2; i++) {
    await page.getByLabel('New note').click();
    await page.getByRole('button', { name: 'Daily note' }).click();
    await expect(editorFrame(page).getByText('What matters today')).toBeVisible();
    await page.getByRole('button', { name: 'Notes', exact: true }).click();
  }
  const daily = (await stored(page)).notes.filter((n: { daily?: string }) => n.daily);
  expect(daily).toHaveLength(1);

  await page.getByLabel('New note').click();
  await page.getByRole('button', { name: 'From template' }).click();
  await page
    .getByRole('button', { name: /Meeting notes/ })
    .first()
    .click();
  await expect(page.getByLabel('Note title')).toHaveValue('Meeting notes');
  await editorFrame(page).locator('#ed').click();
  await page.keyboard.press('Control+End');
  await page.keyboard.type('Decision: ship on Friday');
  await waitSaved(page, 'Decision: ship on Friday');
});
