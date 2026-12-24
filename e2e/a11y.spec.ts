import { AxeBuilder } from '@axe-core/playwright';

import { expect, open, test } from './fixtures';

const ROUTES: [string, string | RegExp][] = [
  ['/today', /Good (morning|afternoon|evening)/],
  ['/notes', 'A little life reset'],
  ['/journal', 'Today’s prompt'],
  ['/planner', 'Last 7 days'],
  ['/habits', 'Check-ins this week'],
  ['/settings', 'Sync and sharing'],
  ['/databases', 'New database'],
  ['/search', 'Recent notes'],
  ['/locked?kind=note', 'Set a private password'],
];

// §7.12 / §9.A5: automated WCAG 2.1 A/AA checks (names, roles, contrast) on every main screen.
for (const scheme of ['light', 'dark'] as const) {
  test(`axe: no WCAG A/AA violations · ${scheme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    const report: string[] = [];
    for (const [path, ready] of ROUTES) {
      await open(page, path, ready);
      const r = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .exclude('iframe')
        // Experimental rule: cards are named by their visible title (not title + preview), which keeps VoiceOver concise and still meets 2.5.3.
        .disableRules(['label-content-name-mismatch'])
        .analyze();
      for (const v of r.violations) report.push(`${path} ${v.id}: ${v.nodes.length} × ${v.nodes[0]?.target.join(' ')} — ${v.nodes[0]?.failureSummary?.split('\n')[1] ?? ''}`);
    }
    expect(report).toEqual([]);
  });
}
