import { AppState } from 'react-native';
import { useSyncExternalStore } from 'react';

import { getWorkspace, update } from '@/storage/store';

import { getPlatformCrypto } from './platform-crypto';
import { makeVault, VaultError, type VaultRecord } from './vault-core';

/**
 * In-memory unlocked state for Locked notes/journal. Nothing here is ever persisted:
 * only the ciphertext in workspace.vaultConfig is. Mirrors the prototype's lifecycle:
 * auto-lock after 5 minutes idle, on app background, on leaving the Locked tab, on Lock now.
 * `epoch` invalidates in-flight unlocks/saves when the user navigates away (stale-unlock guard).
 */
export const IDLE_MS = 5 * 60 * 1000;

type Session = { key: CryptoKey | null; records: VaultRecord[] };
let session: Session = { key: null, records: [] };
let epoch = 0;
let idleTimer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function vault() {
  const c = getPlatformCrypto();
  if (!c) throw new VaultError('unavailable', 'Locked entries need secure encryption, which is unavailable in this build.');
  return makeVault(c);
}

export const isVaultSupported = () => !!getPlatformCrypto();

export function lockVault() {
  epoch++;
  clearTimeout(idleTimer);
  session = { key: null, records: [] };
  emit();
}

/** Call on any interaction inside the Locked area. */
export function touchVault() {
  if (!session.key) return;
  clearTimeout(idleTimer);
  idleTimer = setTimeout(lockVault, IDLE_MS);
}

/** Create (first time, with confirmation) or unlock. Resolves false if superseded by a lock/navigation. */
export async function openVault(password: string, confirm?: string): Promise<boolean> {
  const started = ++epoch;
  const v = vault();
  const existing = getWorkspace().vaultConfig;
  if (existing) {
    const { key, records } = await v.unlock(password, existing);
    if (started !== epoch) return false;
    session = { key, records };
  } else {
    const { key, config } = await v.create(password, confirm ?? '');
    if (started !== epoch) return false;
    await update((w) => {
      w.vaultConfig = config;
    });
    session = { key, records: [] };
  }
  touchVault();
  emit();
  return true;
}

/** Encrypt and persist the full list; refuses if the vault was locked meanwhile. */
export async function saveVaultRecords(records: VaultRecord[]) {
  const key = session.key;
  const config = getWorkspace().vaultConfig;
  if (!key || !config) throw new VaultError('locked', 'The vault is locked.');
  const started = epoch;
  const sealed = await vault().seal(key, config.salt, records);
  if (started !== epoch || key !== session.key) throw new VaultError('locked', 'The vault was locked before saving.');
  await update((w) => {
    w.vaultConfig = sealed;
  });
  session = { key, records };
  touchVault();
  emit();
}

AppState.addEventListener('change', (s) => {
  if (s !== 'active' && session.key) lockVault();
});

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useVault() {
  return useSyncExternalStore(subscribe, () => session, () => session);
}
