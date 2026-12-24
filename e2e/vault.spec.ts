import { readFileSync } from 'node:fs';

import { expect, open, stored, test } from './fixtures';

const PW = 'correct horse battery';

async function createVault(page: import('@playwright/test').Page) {
  await open(page, '/locked?kind=note', 'Set a private password');
  await page.getByLabel('Password', { exact: true }).fill('short');
  await page.getByLabel('Confirm password').fill('short');
  await page.getByRole('button', { name: 'Create locked space' }).click();
  await expect(page.getByText(/at least 12/).last()).toBeVisible();
  await page.getByLabel('Password', { exact: true }).fill(PW);
  await page.getByLabel('Confirm password').fill(PW);
  await page.getByRole('button', { name: 'Create locked space' }).click();
  await page.getByRole('button', { name: 'New locked note' }).click({ timeout: 30_000 });
  await page.getByLabel('Title').fill('Bank PIN hint');
  await page.getByLabel('Private content').fill('The secret phrase is pineapple');
  await page.getByRole('button', { name: 'Encrypt & save' }).click();
  await expect(page.getByRole('button', { name: 'Bank PIN hint' })).toBeVisible({ timeout: 30_000 });
}

// §7.10: password-protected notes; wrong and right password; no plaintext in storage, search or export.
test('locked notes stay encrypted everywhere', async ({ page }, info) => {
  await createVault(page);
  const raw = await page.evaluate(() => localStorage.getItem('jotvelo-workspace-v1')!);
  expect(raw).not.toContain('pineapple');
  expect(raw).not.toContain('Bank PIN');

  await page.getByRole('button', { name: 'Lock now' }).click();
  await page.getByLabel('Password', { exact: true }).fill('wrong password here');
  await page.getByRole('button', { name: 'Unlock' }).click();
  await expect(page.getByText(/Unable to unlock/)).toBeVisible({ timeout: 30_000 });
  await page.getByLabel('Password', { exact: true }).fill(PW);
  await page.getByRole('button', { name: 'Unlock' }).click();
  await expect(page.getByRole('button', { name: 'Bank PIN hint' })).toBeVisible({ timeout: 30_000 });

  // global search never sees locked entries
  await page.goto('/search');
  await page.getByPlaceholder('Search everything').fill('pineapple');
  await expect(page.getByText('No results for “pineapple”.')).toBeVisible();

  // the backup carries ciphertext only
  await page.goto('/settings');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /Export backup/ }).click()]);
  const file = info.outputPath('b.json');
  await dl.saveAs(file);
  const text = readFileSync(file, 'utf8');
  expect(text).not.toContain('pineapple');
  expect(JSON.parse(text).vaultConfig.data).toBeTruthy();
});

// §7.10: leaving the private section locks it; 5 minutes idle locks it.
test('vault locks when you leave it and after 5 minutes idle', async ({ page }) => {
  await page.clock.install();
  await createVault(page);
  await page.getByRole('button', { name: 'Back' }).click();
  await page.goto('/locked?kind=note');
  await expect(page.getByText('Unlock notes')).toBeVisible();

  await page.getByLabel('Password', { exact: true }).fill(PW);
  await page.getByRole('button', { name: 'Unlock' }).click();
  await expect(page.getByRole('button', { name: 'Bank PIN hint' })).toBeVisible({ timeout: 30_000 });
  await page.clock.fastForward('05:01');
  await expect(page.getByText('Unlock notes')).toBeVisible();
  expect((await stored(page)).vaultConfig).toBeTruthy();
});
