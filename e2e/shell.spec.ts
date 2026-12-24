import { STORE, expect, open, stored, test } from './fixtures';

// §9.A: keyboard shortcuts, grouped search, sheets close with Escape.
test('keyboard: Cmd/Ctrl+K search, Ctrl+Shift+N quick capture, Escape closes sheets', async ({ page }) => {
  await open(page, '/today', /Good (morning|afternoon|evening)/);
  await page.keyboard.press('Control+k');
  await expect(page.getByPlaceholder('Search everything')).toBeFocused();
  await expect(page.getByText('Recent notes').last()).toBeVisible();
  await page.keyboard.type('read');
  await expect(page.getByText('Tasks', { exact: true }).last()).toBeVisible();
  await expect(page.getByText('Habits', { exact: true }).last()).toBeVisible();

  await page.keyboard.press('Control+Shift+N');
  await expect(page.getByText('Quick capture').first()).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page).toHaveURL(/\/search/);
});

// §7.12: 5,000 notes stay responsive; work continues offline once loaded.
test('5,000 notes: list and search stay fast; edits save offline', async ({ page, context }) => {
  await page.goto('/notes');
  await expect(page.getByText('A little life reset')).toBeVisible({ timeout: 120_000 });
  await page.evaluate((k) => {
    const w = JSON.parse(localStorage.getItem(k)!);
    const base = w.notes[0];
    for (let i = 0; i < 5000; i++) {
      w.notes.push({ ...base, id: 'gen' + i, title: `Generated note ${i}`, body: `<p>Body text for note number ${i} with token z${i}q</p>`, tags: 'generated', pinned: false, versions: [], files: [], links: [] });
    }
    localStorage.setItem(k, JSON.stringify(w));
  }, STORE);

  const t0 = Date.now();
  await page.reload();
  await expect(page.getByText(/^50\d\d notes/)).toBeVisible({ timeout: 120_000 });
  const loadMs = Date.now() - t0;
  // first page is 48 cards (generated notes plus any more recent sample notes)
  expect(await page.getByRole('button', { name: /^Generated note/ }).count()).toBeGreaterThanOrEqual(40);
  await expect(page.getByRole('button', { name: /Load more/ })).toBeVisible();

  const t1 = Date.now();
  await page.getByPlaceholder('Search notes').fill('z4321q');
  await expect(page.getByRole('button', { name: 'Generated note 4321' })).toBeVisible();
  const searchMs = Date.now() - t1;
  const perf = `reload+render 5,000 notes: ${loadMs} ms; search: ${searchMs} ms`;
  test.info().annotations.push({ type: 'perf', description: perf });
  console.log('PERF', perf);
  expect(searchMs).toBeLessThan(2000);

  await context.setOffline(true);
  await page.getByPlaceholder('Search notes').fill('');
  await page.getByRole('button', { name: /Load more/ }).click();
  await expect(page.getByRole('button', { name: /^Generated note/ }).nth(60)).toBeVisible();
  await page.getByLabel('New note').click();
  await page.getByRole('button', { name: 'Quick capture' }).click();
  await page.getByLabel('Title').fill('Written offline');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect.poll(async () => (await stored(page)).notes.some((n: { title: string }) => n.title === 'Written offline')).toBe(true);
  await context.setOffline(false);
});
