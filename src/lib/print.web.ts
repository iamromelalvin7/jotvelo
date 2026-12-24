/** Print a standalone document through a hidden iframe; the browser dialog offers Save as PDF. */
export async function printHtml(html: string) {
  const f = document.createElement('iframe');
  f.style.cssText = 'position:fixed;width:0;height:0;border:0;right:0;bottom:0';
  f.srcdoc = html;
  document.body.appendChild(f);
  await new Promise<void>((r) => (f.onload = () => r()));
  f.contentWindow?.focus();
  f.contentWindow?.print();
  setTimeout(() => f.remove(), 1000);
}
