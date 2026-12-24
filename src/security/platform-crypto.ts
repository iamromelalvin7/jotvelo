import type { CryptoLike } from './vault-core';

/** Web: the browser's WebCrypto (requires a secure context). */
export function getPlatformCrypto(): CryptoLike | null {
  const c = globalThis.crypto;
  return c?.subtle ? (c as unknown as CryptoLike) : null;
}
