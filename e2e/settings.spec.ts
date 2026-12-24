import { readFileSync, writeFileSync } from 'node:fs';

import { expect, open, stored, test } from './fixtures';

// §7.9: personalize Today (sections, shortcuts), name, theme and accent; survives reload.
test('personalization persists after reload', async ({ page }) => {
  await open(page, '/settings', 'Data and privacy');
  await page.getByLabel('Your name').fill('Ama Owusu');
  await page.getByLabel('Your name').press('Enter');
  await page.getByRole('tab', { name: 'Dark' }).click();
  await page.getByLabel('Ocean accent').click();
  await page.getByRole('checkbox', { name: 'Voice' }).click();
  await page.getByRole('checkbox', { name: 'Daily note' }).click();
  await page.getByLabel('Show Daily habits').click();
  await page.getByLabel('Move Today’s tasks up').click();
  await expect.poll(async () => (await stored(page)).mobilePrefs).toMatchObject({ accent: 'Ocean', quick: ['note', 'journal', 'task', 'daily'], hidden: ['habits'], sections: ['tasks', 'recent', 'reflection', 'habits'] });

  await page.goto('/today');
  await page.reload();
  await expect(page.getByText(/Good (morning|afternoon|evening), Ama\./)).toBeVisible({ timeout: 120_000 });
  await expect(page.getByRole('button', { name: 'Daily note' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Voice', exact: true })).toHaveCount(0);
  await expect(page.getByText('Daily habits')).toHaveCount(0);
  const order = await page.evaluate(() => ['Today\u2019s tasks', 'Recent notes'].map((t) => [...document.querySelectorAll('div')].findIndex((d) => d.textContent === t)));
  expect(order[0]).toBeLessThan(order[1]);
  expect((await stored(page)).theme).toBe('dark');
  const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(bg).not.toBe('rgb(255, 255, 255)');
});

// §7.9 onboarding: choices rearrange Today; Skip just closes.
test('onboarding arranges Today around the chosen focus', async ({ page }) => {
  await open(page, '/today', 'Make Jotvelo yours');
  await page.getByText('Set up').click();
  await page.getByRole('checkbox', { name: 'Building habits' }).click();
  await page.getByRole('button', { name: 'Set up workspace' }).click();
  await expect.poll(async () => (await stored(page)).mobilePrefs).toMatchObject({ onboarded: true, sections: ['habits', 'recent', 'tasks', 'reflection'] });
  await expect(page.getByText('Make Jotvelo yours')).toHaveCount(0);
});

// §7.11: backup, restore, malformed import rejected, clearing samples keeps user records.
test('backup round trip, malformed import rejected, clear samples keeps user data', async ({ page }, info) => {
  await open(page, '/notes', 'A little life reset');
  await page.getByLabel('New note').click();
  await page.getByRole('button', { name: 'Quick capture' }).click();
  await page.getByLabel('Title').fill('Keep me after clearing');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect.poll(async () => (await stored(page)).notes.some((n: { title: string }) => n.title === 'Keep me after clearing')).toBe(true);

  await page.goto('/settings');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /Export backup/ }).click()]);
  const backupPath = info.outputPath('backup.json');
  await dl.saveAs(backupPath);
  const backup = JSON.parse(readFileSync(backupPath, 'utf8'));
  expect(backup.notes.some((n: { title: string }) => n.title === 'Keep me after clearing')).toBe(true);

  // clear sample content: the user's note stays, samples go
  page.once('dialog', (d) => d.accept());
  await page.getByRole('button', { name: /Clear sample content/ }).click();
  await expect.poll(async () => (await stored(page)).notes.map((n: { title: string }) => n.title)).toEqual(['Keep me after clearing']);

  // malformed import is rejected and nothing changes
  const bad = info.outputPath('bad.json');
  writeFileSync(bad, '{"notes": "not a list"');
  const alert = page.waitForEvent('dialog');
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: /Import backup/ }).click()]);
  await chooser.setFiles(bad);
  const d = await alert;
  expect(d.message()).toContain('Couldn’t import');
  await d.accept();
  expect((await stored(page)).notes).toHaveLength(1);

  // restoring the real backup brings the samples back
  page.once('dialog', (x) => x.accept());
  const [chooser2] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: /Import backup/ }).click()]);
  await chooser2.setFiles(backupPath);
  await expect(page.getByText('Backup restored')).toBeVisible();
  expect((await stored(page)).notes.length).toBe(backup.notes.length);
});
