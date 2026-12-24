import { expect, open, test } from './fixtures';

// §9.F3/G2: in-app reminders while the app is open: one toast + one notification per reminder.
test('task and habit reminders fire once at their time', async ({ page }) => {
  await page.addInitScript(() => {
    const sent: string[] = [];
    (window as unknown as { __sent: string[] }).__sent = sent;
    class FakeNotification {
      static permission = 'granted';
      static requestPermission = () => Promise.resolve('granted');
      constructor(title: string) {
        sent.push(title);
      }
    }
    (window as unknown as { Notification: unknown }).Notification = FakeNotification;
  });
  const start = new Date();
  start.setHours(10, 0, 0, 0);
  await page.clock.install({ time: start });
  await open(page, '/settings', 'Data and privacy');
  await page.getByLabel('Reminders', { exact: true }).click();

  await page.goto('/planner');
  await page.getByLabel('New task').click();
  await page.getByPlaceholder('What needs doing?').fill('Call the plumber');
  await page.getByPlaceholder('09:30').fill('10:05');
  await page.getByLabel('Remind me').click();
  await page.getByRole('button', { name: 'Add task' }).click();

  await page.goto('/habits');
  await page.getByLabel('New habit').click();
  await page.getByPlaceholder('e.g. Read 10 pages').fill('Drink water');
  await page.getByPlaceholder('07:30').fill('10:10');
  await page.getByRole('button', { name: 'Add habit' }).click();
  await expect(page.getByRole('group', { name: 'Drink water' })).toBeVisible();

  await page.clock.fastForward('06:00');
  await expect(page.getByText('Call the plumber · Task reminder')).toBeVisible();
  await page.clock.fastForward('05:00');
  await expect(page.getByText('Drink water · Time for your habit')).toBeVisible();
  await page.clock.fastForward('30:00');
  const sent = await page.evaluate(() => (window as unknown as { __sent: string[] }).__sent);
  expect(sent).toEqual(['Call the plumber', 'Drink water']); // no duplicates
});
