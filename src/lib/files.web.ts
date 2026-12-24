/** Web implementation: downloads via a Blob link, imports via a hidden file input. */

export type PickedFile = { name: string; size: number; mimeType: string; text: () => Promise<string>; dataUrl: () => Promise<string> };

export async function exportFile(name: string, contents: string, mimeType: string) {
  const url = URL.createObjectURL(new Blob([contents], { type: mimeType }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const readAsDataUrl = (f: Blob) =>
  new Promise<string>((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result));
    r.onerror = () => rej(r.error);
    r.readAsDataURL(f);
  });

function choose(accept: string): Promise<globalThis.File | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = accept;
    input.onchange = () => resolve(input.files?.[0] ?? null);
    input.oncancel = () => resolve(null);
    input.click();
  });
}

export async function pickFile(types: string[]): Promise<PickedFile | null> {
  const f = await choose(types.join(','));
  if (!f) return null;
  return { name: f.name, size: f.size, mimeType: f.type || 'application/octet-stream', text: () => f.text(), dataUrl: () => readAsDataUrl(f) };
}

export async function pickImage(_source: 'library' | 'camera' = 'library'): Promise<string | null> {
  const f = await choose('image/png,image/jpeg,image/webp,image/gif');
  return f ? readAsDataUrl(f) : null;
}

export async function exportDataUrl(name: string, dataUrl: string) {
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

export async function uriToDataUrl(uri: string, _mimeType: string) {
  return readAsDataUrl(await (await fetch(uri)).blob());
}
