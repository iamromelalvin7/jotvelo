import { spawn, type ChildProcess } from 'node:child_process';
import { once } from 'node:events';

import type { Browser, Page } from '@playwright/test';

import { editorFrame, expect, open, STORE, test } from './fixtures';

// H4: sync between devices through the reference server, offline queue, roles. Each "device" is a separate
// browser context (its own storage), so this exercises exactly what two phones would do.
let server: ChildProcess;
let url = '';
test.beforeAll(async () => {
  const port = 18700 + Math.floor(Math.random() * 200);
  server = spawn(process.execPath, ['server/sync-server.mjs', '--port', String(port)], { stdio: ['ignore', 'pipe', 'inherit'] });
  await once(server.stdout!, 'data');
  url = `http://localhost:${port}`;
});
test.afterAll(() => void server?.kill());

async function device(browser: Browser) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  return { ctx, page: await ctx.newPage() };
}

async function newNote(page: Page, title: string, navigate = true) {
  if (navigate) await open(page, '/notes', 'Notes');
  await page.getByLabel('New note').click();
  await page.getByRole('button', { name: 'Blank note' }).click();
  await page.getByLabel('Note title').fill(title);
  await editorFrame(page).locator('#ed').click();
  await page.keyboard.type('body of ' + title);
  await page.waitForFunction(([k, t]) => (localStorage.getItem(k) || '').includes(t), [STORE, 'body of ' + title] as const);
}

test('two devices sync, edits made offline are queued and delivered, viewers are read-only', async ({ page, browser }) => {
  test.setTimeout(240_000);
  // Device A: a note of its own, then start a sync space
  await newNote(page, 'From device A');
  await open(page, '/settings', 'Sync and sharing');
  await page.getByLabel('Server address').fill(url);
  await page.getByRole('button', { name: 'Start syncing' }).click();
  await expect(page.getByText('Synced just now')).toBeVisible({ timeout: 20_000 });
  await page.getByText('Invite someone who can edit').click();
  const editorCode = await page.getByLabel('Invite code to send').inputValue();
  expect(editorCode).toMatch(/^jv1\./);

  // Device B: fresh install joins with the code and adopts A's workspace
  const b = await device(browser);
  await open(b.page, '/settings', 'Sync and sharing');
  await b.page.getByLabel('Invite code').fill(editorCode);
  b.page.once('dialog', (d) => d.accept());
  await b.page.getByRole('button', { name: 'Join workspace' }).click();
  await expect(b.page.getByText(/Can edit/)).toBeVisible({ timeout: 20_000 });
  await open(b.page, '/notes', 'From device A');

  // B goes offline, writes a note: it is queued, not lost
  await b.ctx.setOffline(true);
  await newNote(b.page, 'Written offline on B', false); // offline: move around inside the app, no page loads
  await b.page.getByRole('button', { name: 'Notes', exact: true }).click();
  await b.page.getByLabel('Today', { exact: true }).last().click();
  await b.page.getByRole('button', { name: 'Settings' }).first().click();
  await expect(b.page.getByText(/Offline\. Changes are kept/)).toBeVisible({ timeout: 20_000 });
  await expect(b.page.getByText(/changes? (is|are) queued on this device/)).toBeVisible();

  // back online: the queue is delivered
  await b.ctx.setOffline(false);
  await b.page.evaluate(() => window.dispatchEvent(new Event('online')));
  await expect(b.page.getByText('Synced just now')).toBeVisible({ timeout: 20_000 });

  // A receives it (sync runs on launch)
  await open(page, '/notes', 'Written offline on B');

  // the access token never enters the workspace (or a backup of it)
  const token = JSON.parse(atob(editorCode.slice(4))).t as string;
  expect(await b.page.evaluate((k) => localStorage.getItem(k) || '', STORE)).not.toContain(token);

  // Viewer: receives, cannot change the shared copy
  await open(page, '/settings', 'Sync and sharing');
  await page.getByText('Invite someone to view').click();
  await expect(page.getByLabel('Invite code to send')).not.toHaveValue(editorCode);
  const viewerCode = await page.getByLabel('Invite code to send').inputValue();
  const v = await device(browser);
  await open(v.page, '/settings', 'Sync and sharing');
  await v.page.getByLabel('Invite code').fill(viewerCode);
  v.page.once('dialog', (d) => d.accept());
  await v.page.getByRole('button', { name: 'Join workspace' }).click();
  await expect(v.page.getByText(/View only/).first()).toBeVisible({ timeout: 20_000 });
  await open(v.page, '/notes', 'Written offline on B');
  await open(page, '/settings', 'Sync and sharing');
  await page.getByText('Sync and sharing').scrollIntoViewIfNeeded();
  await page.screenshot({ path: '.playwright-artifacts/e2e/sync-settings.png' });

  await b.ctx.close();
  await v.ctx.close();
});
