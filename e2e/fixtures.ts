import { test as base, expect, type Page } from '@playwright/test';

export const STORE = 'jotvelo-workspace-v1';

/** Each test starts from a fresh browser context (empty storage) and fails on any page error. */
export const test = base.extend<{ errors: string[] }>({
  errors: [
    async ({ page }, use) => {
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
      page.on('console', (m) => {
        if (m.type() === 'error') errors.push(m.text().slice(0, 300));
      });
      await use(errors);
      expect(errors, 'console errors').toEqual([]);
    },
    { auto: true },
  ],
});
export { expect };

export async function open(page: Page, path: string, ready: string | RegExp) {
  await page.goto(path);
  await expect(page.getByText(ready).first()).toBeVisible({ timeout: 120_000 });
}

/** The persisted workspace, as the app saved it. */
export const stored = (page: Page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) || 'null'), STORE);

export async function waitSaved(page: Page, predicate: string) {
  await page.waitForFunction(([k, p]) => (localStorage.getItem(k) || '').includes(p), [STORE, predicate] as const);
}

/** Press and hold (long press) — the touch gesture that opens a row's menu. */
export const longPress = (page: Page, name: string | RegExp) => page.getByRole('button', { name }).first().click({ delay: 700 });

/** Tap an option in the action sheet. */
export const choose = (page: Page, label: string) => page.getByRole('button', { name: label, exact: true }).last().click();

export const editorFrame = (page: Page) => page.frameLocator('iframe[title="Note editor"]');
