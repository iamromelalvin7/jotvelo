import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

import { expect, open, test } from './fixtures';

const REF = resolve('reference/JOTVELO_Source.html'); // local only (gitignored), extracted from the spec's Appendix A
const OUT = resolve('.playwright-artifacts/compare');
const PAIRS: [string, string, string | RegExp][] = [
  ['home', '/today', /Good (morning|afternoon|evening)/],
  ['notes', '/notes', 'A little life reset'],
  ['journal', '/journal', 'Today’s prompt'],
  ['planner', '/planner', 'Last 7 days'],
  ['habits', '/habits', 'Check-ins this week'],
  ['settings', '/settings', 'Data and privacy'],
];

// §9.I: render the prototype and the app side by side at 390×844 (light), and check the shared brand surfaces.
test('side-by-side comparison with the HTML prototype', async ({ page, browser }) => {
  test.skip(!existsSync(REF), 'reference/JOTVELO_Source.html is not present (it is kept out of the repo)');
  mkdirSync(OUT, { recursive: true });
  const proto = await browser.newPage({ viewport: { width: 390, height: 844 }, colorScheme: 'light' });
  await proto.goto(pathToFileURL(REF).href);
  const rows: string[] = [];
  for (const [p, route, ready] of PAIRS) {
    await proto.evaluate((x) => (window as unknown as { go: (p: string) => void }).go(x), p);
    await proto.evaluate(() => document.fonts.ready);
    await proto.screenshot({ path: `${OUT}/${p}-prototype.png` });
    await open(page, route, ready);
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: `${OUT}/${p}-app.png` });
    rows.push(`<tr><th>${p}</th><td><img src="${p}-prototype.png"></td><td><img src="${p}-app.png"></td></tr>`);
  }
  // brand surfaces match: page background and the serif display heading
  const protoBg = await proto.evaluate(() => getComputedStyle(document.body).backgroundColor);
  await open(page, '/today', /Good (morning|afternoon|evening)/);
  const appBg = await page.getByText(/Good (morning|afternoon|evening)/).evaluate((el) => {
    for (let n: Element | null = el; n; n = n.parentElement) {
      const c = getComputedStyle(n).backgroundColor;
      if (c !== 'rgba(0, 0, 0, 0)' && c !== 'transparent') return c;
    }
    return getComputedStyle(document.documentElement).backgroundColor;
  });
  expect(appBg).toBe(protoBg);
  const heading = await page.getByText(/Good (morning|afternoon|evening)/).evaluate((el) => getComputedStyle(el).fontFamily);
  expect(heading).toMatch(/Georgia/);
  writeFileSync(
    `${OUT}/index.html`,
    `<!doctype html><meta charset="utf-8"><title>Prototype vs app</title><style>body{font:14px system-ui;margin:24px}img{width:300px;border:1px solid #ddd;border-radius:8px}td,th{padding:8px;vertical-align:top}</style><table><tr><th></th><th>Prototype (HTML)</th><th>App</th></tr>${rows.join('')}</table>`,
  );
  await proto.close();
});
