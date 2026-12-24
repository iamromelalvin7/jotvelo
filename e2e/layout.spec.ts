import { expect, open, test } from './fixtures';

const ROUTES: [string, string | RegExp][] = [
  ['/today', /Good (morning|afternoon|evening)/],
  ['/notes', 'A little life reset'],
  ['/journal', 'Today’s prompt'],
  ['/planner', 'Last 7 days'],
  ['/habits', 'Check-ins this week'],
  ['/settings', 'Data and privacy'],
  ['/search', 'Recent notes'],
];
const SIZES = [
  { name: 'small-320', width: 320, height: 640 },
  { name: 'iphone-390', width: 390, height: 844 },
  { name: 'tablet-820', width: 820, height: 1180 },
  { name: 'desktop-1440', width: 1440, height: 900 },
];

// §7.1 / §7.12: every main screen at phone, small phone, tablet and desktop widths, light and dark.
for (const scheme of ['light', 'dark'] as const) {
  for (const size of SIZES) {
    test(`no horizontal overflow · ${size.name} · ${scheme}`, async ({ page }) => {
      await page.setViewportSize(size);
      await page.emulateMedia({ colorScheme: scheme });
      for (const [path, ready] of ROUTES) {
        await open(page, path, ready);
        await page.evaluate(() => document.fonts.ready);
        const offenders = await page.evaluate(() => {
          const w = window.innerWidth;
          const clipped = (el: Element) => {
            for (let p = el.parentElement; p; p = p.parentElement) {
              const o = getComputedStyle(p).overflowX;
              if (o === 'auto' || o === 'scroll' || o === 'hidden') return true;
            }
            return false;
          };
          return [...document.querySelectorAll('body *')]
            .filter((el) => {
              const r = el.getBoundingClientRect();
              return r.width > 0 && r.right > w + 1 && !clipped(el);
            })
            .map((el) => `${el.tagName}.${(el.textContent || '').slice(0, 30)}`)
            .slice(0, 5);
        });
        expect(offenders, `${path} overflows`).toEqual([]);
        await page.screenshot({ path: `.playwright-artifacts/e2e/${size.name}-${scheme}${path.replace(/\//g, '-')}.png` });
      }
    });
  }
}
