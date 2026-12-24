import { readFileSync } from 'node:fs';

import { choose, editorFrame, expect, open, stored, test, waitSaved } from './fixtures';

// 1×1 PNG
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');

async function newBlankNote(page: import('@playwright/test').Page, title: string) {
  await page.getByLabel('New note').click();
  await page.getByRole('button', { name: 'Blank note' }).click();
  await page.getByLabel('Note title').fill(title);
  await editorFrame(page).locator('#ed').click();
  await page.keyboard.type('Body for ' + title);
}

// §9.C4: import .md (Markdown converted, title from filename); reject other types and files over 500 KB.
test('import a Markdown file as a note; reject wrong type and oversize', async ({ page }) => {
  await open(page, '/notes', 'A little life reset');
  const pick = async (file: { name: string; mimeType: string; buffer: Buffer }) => {
    await page.getByLabel('New note').click();
    const [fc] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: 'Import text or Markdown' }).click()]);
    await fc.setFiles(file);
  };
  await pick({ name: 'Trip plan.md', mimeType: 'text/markdown', buffer: Buffer.from('# Lisbon\n\n- [ ] Book flights\n- Pack **light**\n\n<script>alert(1)</script>') });
  await expect(page.getByLabel('Note title')).toHaveValue('Trip plan');
  const n = (await stored(page)).notes.find((x: { title: string }) => x.title === 'Trip plan');
  expect(n.body).toContain('<h1>Lisbon</h1>');
  expect(n.body).toContain('type="checkbox"');
  expect(n.body).toContain('<strong>light</strong>');
  expect(n.body).not.toContain('<script');
  await page.getByRole('button', { name: 'Notes', exact: true }).click();

  for (const [file, msg] of [
    [{ name: 'photo.png', mimeType: 'image/png', buffer: PNG }, 'Choose a .txt or .md file.'],
    [{ name: 'huge.txt', mimeType: 'text/plain', buffer: Buffer.alloc(500_001, 'a') }, 'File too large'],
  ] as const) {
    const alert = page.waitForEvent('dialog');
    await pick(file);
    const d = await alert;
    expect(d.message()).toContain(msg);
    await d.accept();
  }
});

// §9.D4/D5: attach files within limits, reject unsupported and oversize; export Markdown; Print / PDF.
test('attachments, Markdown export and print', async ({ page }) => {
  await page.addInitScript(() => {
    (window as unknown as { __printed: string[] }).__printed = [];
    const orig = HTMLIFrameElement.prototype;
    const desc = Object.getOwnPropertyDescriptor(orig, 'contentWindow')!;
    Object.defineProperty(orig, 'contentWindow', {
      get() {
        const w = desc.get!.call(this) as Window | null;
        if (w && this.srcdoc && !this.title) w.print = () => void (window as unknown as { __printed: string[] }).__printed.push(this.srcdoc);
        return w;
      },
    });
  });
  await open(page, '/notes', 'A little life reset');
  await newBlankNote(page, 'Files & print');

  const attach = async (file: { name: string; mimeType: string; buffer: Buffer }) => {
    await page.getByLabel('Note actions').click();
    const [fc] = await Promise.all([page.waitForEvent('filechooser'), choose(page, 'Attach file')]);
    await fc.setFiles(file);
  };
  await attach({ name: 'receipt.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 test') });
  await expect(page.getByRole('button', { name: 'receipt.pdf' })).toBeVisible();
  for (const [file, msg] of [
    [{ name: 'tool.exe', mimeType: 'application/octet-stream', buffer: Buffer.from('MZ') }, 'not supported'],
    [{ name: 'big.pdf', mimeType: 'application/pdf', buffer: Buffer.alloc(760_000) }, 'Could not attach'],
  ] as const) {
    const alert = page.waitForEvent('dialog');
    await attach(file);
    const d = await alert;
    expect(d.message()).toContain(msg);
    await d.accept();
  }
  await expect.poll(async () => (await stored(page)).notes.find((n: { title: string }) => n.title === 'Files & print')?.files.map((f: { name: string }) => f.name)).toEqual(['receipt.pdf']);

  // image from the photo picker (the web stand-in for library and camera)
  const [fc] = await Promise.all([page.waitForEvent('filechooser'), page.getByLabel('Image', { exact: true }).click()]);
  await fc.setFiles({ name: 'dot.png', mimeType: 'image/png', buffer: PNG });
  await expect(editorFrame(page).locator('#ed img')).toHaveCount(1);
  await waitSaved(page, 'data:image/png;base64,iVBOR');

  // Markdown export
  await page.getByLabel('Note actions').click();
  const [dl] = await Promise.all([page.waitForEvent('download'), choose(page, 'Export Markdown')]);
  expect(dl.suggestedFilename()).toMatch(/\.md$/);
  const md = readFileSync((await dl.path())!, 'utf8');
  expect(md).toContain('# Files & print');
  expect(md).toContain('Body for Files & print');

  // Print / PDF: the printable document is handed to the browser's print dialog
  await page.getByLabel('Note actions').click();
  await choose(page, 'Print or save as PDF');
  await expect.poll(() => page.evaluate(() => (window as unknown as { __printed: string[] }).__printed.length)).toBe(1);
  const printed = await page.evaluate(() => (window as unknown as { __printed: string[] }).__printed[0]);
  expect(printed).toContain('<h1 class="title">Files &amp; print</h1>');
});

// §9.D6: when the microphone is unavailable or refused, recording fails gracefully and nothing is attached.
test('voice clip: unavailable microphone is explained, note unchanged', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia: () => Promise.reject(new DOMException('Permission denied', 'NotAllowedError')), enumerateDevices: () => Promise.resolve([]) } });
  });
  await open(page, '/notes', 'A little life reset');
  await newBlankNote(page, 'Voice test');
  let message = '';
  page.once('dialog', (d) => void ((message = d.message()), d.accept()));
  await page.getByLabel('Note actions').click();
  await choose(page, 'Record voice clip');
  await expect.poll(() => message).toMatch(/Microphone access is off|Recording is unavailable/);
  await expect(page.getByLabel('Stop and attach')).toHaveCount(0);
  await waitSaved(page, 'Body for Voice test');
  expect((await stored(page)).notes.find((n: { title: string }) => n.title === 'Voice test').files).toEqual([]);
});

// §9.C6: grid / list view toggle.
test('notes grid view shows the same notes as the list', async ({ page }) => {
  await open(page, '/notes', 'A little life reset');
  const names = async () => (await page.getByRole('button', { name: /^(A little life reset|Business ideas|Things I want to learn)$/ }).allTextContents()).length;
  const list = await names();
  await page.getByLabel('Show as grid').click();
  await expect(page.getByLabel('Show as list')).toBeVisible();
  expect(await names()).toBe(list);
});
