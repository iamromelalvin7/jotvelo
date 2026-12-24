import { choose, editorFrame, expect, open, stored, test, waitSaved } from './fixtures';

// §7.3: formatting, checklist, table, image, block reorder, autosave and reopen, history, text-to-task.
test('rich note: formatting, blocks, reorder, autosave, history and text-to-task', async ({ page }) => {
  await open(page, '/notes', 'A little life reset');
  await page.getByLabel('New note').click();
  await page.getByRole('button', { name: 'Blank note' }).click();
  await page.getByLabel('Note title').fill('Rich note');
  const ed = editorFrame(page).locator('#ed');
  await ed.click();
  await page.getByLabel('Bold').click();
  await page.keyboard.type('Bold line');
  await page.getByLabel('Bold').click();
  await page.keyboard.press('Enter');
  await page.getByLabel('Checklist').click();
  await page.keyboard.type('Call the bank');
  await page.keyboard.press('Enter');
  await page.getByLabel('Add block').click();
  await choose(page, 'Table');
  await page.keyboard.press('Enter');
  await page.keyboard.type('Last line');
  await expect(ed.locator('b, strong').first()).toHaveText('Bold line');
  await expect(ed.locator('input[type=checkbox]')).toHaveCount(1);
  await expect(ed.locator('table')).toHaveCount(1);

  // move the current block ("Last line") up one place
  const before = await ed.evaluate((e) => [...e.children].map((c) => c.textContent?.trim()).filter(Boolean));
  await page.getByLabel('Move block up').click();
  const after = await ed.evaluate((e) => [...e.children].map((c) => c.textContent?.trim()).filter(Boolean));
  const at = (list: (string | undefined)[]) => list.findIndex((x) => x?.includes('Last line'));
  expect(at(after)).toBe(at(before) - 1);

  // interactive checklist state is saved
  await ed.locator('input[type=checkbox]').click();
  await waitSaved(page, 'checked');
  await expect(page.getByText('Saved locally')).toBeVisible();

  // reopen: content survives
  await page.getByRole('button', { name: 'Notes', exact: true }).click();
  await page.getByRole('button', { name: 'Rich note' }).click();
  await expect(editorFrame(page).locator('table')).toHaveCount(1);
  await expect(editorFrame(page).getByText('Call the bank')).toBeVisible();

  // a second edit creates a version; restore it from history
  await editorFrame(page).locator('#ed').click();
  await page.keyboard.press('Control+End');
  await page.keyboard.type(' EDITED');
  await waitSaved(page, 'EDITED');
  await page.getByRole('button', { name: 'Notes', exact: true }).click();
  await page.getByRole('button', { name: 'Rich note' }).click();
  await page.getByLabel('Note actions').click();
  await choose(page, 'Version history');
  page.once('dialog', (d) => d.accept());
  await page.getByRole('button', { name: 'Rich note' }).filter({ hasText: 'Last line' }).first().click();
  await expect.poll(async () => (await stored(page)).notes.find((n: { title: string }) => n.title === 'Rich note').body.includes('EDITED')).toBe(false);
});

test('selected text becomes an unscheduled task linked to its note', async ({ page }) => {
  await open(page, '/notes', 'A little life reset');
  await page.getByRole('button', { name: /A little life reset/ }).click();
  const ed = editorFrame(page).locator('#ed');
  await ed.click();
  await ed.evaluate((e) => {
    const r = document.createRange();
    const t = e.querySelector('p, li, div') ?? e;
    r.selectNodeContents(t);
    const s = getSelection()!;
    s.removeAllRanges();
    s.addRange(r);
    document.dispatchEvent(new Event('selectionchange'));
  });
  await page.getByLabel('Note actions').click();
  await choose(page, 'Create task from selection');
  await expect(page.getByText('Task added to Planner')).toBeVisible();
  const w = await stored(page);
  const note = w.notes.find((n: { title: string }) => n.title === 'A little life reset');
  const task = w.tasks.find((t: { note?: string }) => t.note === note.id);
  expect(task).toBeTruthy();
  expect(task.date).toBe('');
});

// §9.D: drawing canvas (pointer input, Undo, Insert) saves a raster image in the note.
test('draw on the canvas and insert the drawing', async ({ page }) => {
  await open(page, '/notes', 'A little life reset');
  await page.getByLabel('New note').click();
  await page.getByRole('button', { name: 'Blank note' }).click();
  await page.getByLabel('Note title').fill('Sketch');
  await editorFrame(page).locator('#ed').click();
  await page.getByLabel('Add block').click();
  await choose(page, 'Drawing');
  const canvas = editorFrame(page).getByLabel('Drawing canvas');
  await expect(canvas).toBeVisible();
  const box = (await canvas.boundingBox())!;
  for (const y of [0.3, 0.5]) {
    await page.mouse.move(box.x + box.width * 0.2, box.y + box.height * y);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.8, box.y + box.height * (y + 0.1), { steps: 8 });
    await page.mouse.up();
  }
  await editorFrame(page).getByRole('button', { name: 'Undo' }).click();
  await editorFrame(page).getByRole('button', { name: 'Insert' }).click();
  await expect(editorFrame(page).locator('#ed img')).toHaveCount(1);
  await waitSaved(page, 'data:image/png;base64');
});
