/**
 * Locked notes/journal encryption — byte-compatible with the prototype (l.284–289):
 * PBKDF2-SHA256 (310,000 iterations) → AES-GCM-256, random 16-byte salt, fresh 12-byte IV per save.
 * Persisted shape: { salt, iv, data } as base64. The password and the derived key are never stored.
 *
 * The WebCrypto implementation is injected so this runs on iOS (react-native-quick-crypto),
 * web (window.crypto) and Node tests (node:crypto webcrypto) unchanged.
 */
import type { VaultConfig } from '@/domain/types';

export const PBKDF2_ITERATIONS = 310_000;
export const MIN_PASSWORD_LENGTH = 12;

export type VaultRecord = { id: string; kind?: 'note' | 'journal'; title: string; body: string; date?: string };

export type CryptoLike = {
  subtle: Pick<SubtleCrypto, 'importKey' | 'deriveKey' | 'encrypt' | 'decrypt'>;
  getRandomValues<T extends Uint8Array>(array: T): T;
};

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

/** Base64 without relying on btoa/atob or Buffer (identical output to the prototype's btoa). */
export function toBase64(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i], b = bytes[i + 1], c = bytes[i + 2];
    out += B64[a >> 2] + B64[((a & 3) << 4) | ((b ?? 0) >> 4)];
    out += b === undefined ? '=' : B64[((b & 15) << 2) | ((c ?? 0) >> 6)];
    out += c === undefined ? '=' : B64[c & 63];
  }
  return out;
}

export function fromBase64(s: string): Uint8Array {
  const clean = s.replace(/[^A-Za-z0-9+/]/g, '');
  const bytes = new Uint8Array(Math.floor((clean.length * 3) / 4));
  let n = 0;
  for (let i = 0; i < clean.length; i += 4) {
    const v = [0, 1, 2, 3].map((k) => (i + k < clean.length ? B64.indexOf(clean[i + k]) : 0));
    const triple = (v[0] << 18) | (v[1] << 12) | (v[2] << 6) | v[3];
    if (n < bytes.length) bytes[n++] = (triple >> 16) & 255;
    if (n < bytes.length) bytes[n++] = (triple >> 8) & 255;
    if (n < bytes.length) bytes[n++] = triple & 255;
  }
  return bytes;
}

const encoder = new TextEncoder();
const decoder = new TextDecoder();

export function makeVault(c: CryptoLike) {
  async function derive(password: string, salt: Uint8Array): Promise<CryptoKey> {
    const base = await c.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveKey']);
    return c.subtle.deriveKey(
      { name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations: PBKDF2_ITERATIONS },
      base,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt'],
    );
  }

  async function encrypt(key: CryptoKey, records: VaultRecord[]) {
    const iv = c.getRandomValues(new Uint8Array(12));
    const cipher = await c.subtle.encrypt({ name: 'AES-GCM', iv: iv as BufferSource }, key, encoder.encode(JSON.stringify(records)));
    return { iv: toBase64(iv), data: toBase64(new Uint8Array(cipher)) };
  }

  async function decrypt(key: CryptoKey, v: Pick<VaultConfig, 'iv' | 'data'>): Promise<VaultRecord[]> {
    const plain = await c.subtle.decrypt({ name: 'AES-GCM', iv: fromBase64(v.iv) as BufferSource }, key, fromBase64(v.data) as BufferSource);
    const parsed = JSON.parse(decoder.decode(plain));
    if (!Array.isArray(parsed)) throw new Error('Vault contents are not a list');
    return parsed as VaultRecord[];
  }

  return {
    /** First-time setup: new salt, empty encrypted list. */
    async create(password: string, confirm: string): Promise<{ key: CryptoKey; config: VaultConfig }> {
      if (password.length < MIN_PASSWORD_LENGTH || password !== confirm) {
        throw new VaultError('weak', 'Use at least 12 characters and matching passwords.');
      }
      const salt = c.getRandomValues(new Uint8Array(16));
      const key = await derive(password, salt);
      return { key, config: { salt: toBase64(salt), ...(await encrypt(key, [])) } };
    },
    /** Unlock: wrong password surfaces as VaultError('wrong-password') (GCM auth failure). */
    async unlock(password: string, config: VaultConfig): Promise<{ key: CryptoKey; records: VaultRecord[] }> {
      const key = await derive(password, fromBase64(config.salt));
      try {
        return { key, records: await decrypt(key, config) };
      } catch {
        throw new VaultError('wrong-password', 'Unable to unlock. Check your password.');
      }
    },
    /** Re-encrypt the full list with a fresh IV, keeping the salt. */
    async seal(key: CryptoKey, salt: string, records: VaultRecord[]): Promise<VaultConfig> {
      return { salt, ...(await encrypt(key, records)) };
    },
  };
}

export class VaultError extends Error {
  constructor(
    public code: 'weak' | 'wrong-password' | 'unavailable' | 'locked',
    message: string,
  ) {
    super(message);
  }
}
