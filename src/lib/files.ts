import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import * as Sharing from 'expo-sharing';

import { fromBase64 } from '@/security/vault-core';

/**
 * File input/output on iOS: export through the share sheet (Save to Files, AirDrop, Mail…),
 * import through the document picker. The web build has its own implementation (files.web.ts).
 */

export type PickedFile = { name: string; size: number; mimeType: string; text: () => Promise<string>; dataUrl: () => Promise<string> };

export async function exportFile(name: string, contents: string, mimeType: string) {
  const file = new File(Paths.cache, name);
  if (file.exists) file.delete();
  file.create();
  file.write(contents);
  if (!(await Sharing.isAvailableAsync())) throw new Error('Sharing is not available on this device.');
  await Sharing.shareAsync(file.uri, { mimeType, dialogTitle: name });
}

export async function pickFile(types: string[]): Promise<PickedFile | null> {
  const r = await DocumentPicker.getDocumentAsync({ type: types, copyToCacheDirectory: true, multiple: false });
  if (r.canceled || !r.assets?.[0]) return null;
  const a = r.assets[0];
  const file = new File(a.uri);
  const mimeType = a.mimeType || 'application/octet-stream';
  return {
    name: a.name,
    size: a.size ?? file.size ?? 0,
    mimeType,
    text: () => file.text(),
    dataUrl: async () => `data:${mimeType};base64,${await file.base64()}`,
  };
}

/** Photo library (or camera) → inline JPEG data URL, sized for notes. */
export async function pickImage(source: 'library' | 'camera' = 'library'): Promise<string | null> {
  const opts: ImagePicker.ImagePickerOptions = { mediaTypes: 'images', base64: true, quality: 0.7, allowsEditing: false };
  if (source === 'camera') {
    const p = await ImagePicker.requestCameraPermissionsAsync();
    if (!p.granted) throw new Error('Camera access is off. You can turn it on in Settings.');
  }
  const r = source === 'camera' ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
  if (r.canceled || !r.assets[0]?.base64) return null;
  return `data:image/jpeg;base64,${r.assets[0].base64}`;
}

/** Share a stored attachment (data URL) through the share sheet. */
export async function exportDataUrl(name: string, dataUrl: string) {
  const m = /^data:([^;,]+)?(;base64)?,(.*)$/s.exec(dataUrl);
  if (!m) throw new Error('This attachment cannot be opened.');
  const file = new File(Paths.cache, name);
  if (file.exists) file.delete();
  file.create();
  file.write(m[2] ? fromBase64(m[3]) : decodeURIComponent(m[3]));
  await Sharing.shareAsync(file.uri, { mimeType: m[1] || 'application/octet-stream', dialogTitle: name });
}

/** Read a local file (e.g. a finished recording) as a data URL. */
export async function uriToDataUrl(uri: string, mimeType: string) {
  return `data:${mimeType};base64,${await new File(uri).base64()}`;
}
