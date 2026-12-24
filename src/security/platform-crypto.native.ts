import type { CryptoLike } from './vault-core';

/**
 * iOS: native WebCrypto from react-native-quick-crypto (needs a development build, not Expo Go).
 * Loaded lazily so a missing native module reports "unavailable" instead of crashing the app.
 */
export function getPlatformCrypto(): CryptoLike | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const qc = require('react-native-quick-crypto');
    if (!qc?.subtle || !qc?.getRandomValues) return null;
    return { subtle: qc.subtle, getRandomValues: (a) => qc.getRandomValues(a) } as CryptoLike;
  } catch {
    return null;
  }
}
