import { webcrypto } from 'node:crypto';

import { fromBase64, makeVault, toBase64, VaultError, type CryptoLike } from '@/security/vault-core';

const c = webcrypto as unknown as CryptoLike;
const vault = makeVault(c);
const PASSWORD = 'correct horse battery';

describe('vault (prototype-compatible encryption)', () => {
  jest.setTimeout(30000);

  it('base64 matches the standard encoding', () => {
    const bytes = new Uint8Array([0, 1, 2, 250, 251, 252, 253]);
    expect(toBase64(bytes)).toBe(Buffer.from(bytes).toString('base64'));
    expect([...fromBase64(Buffer.from(bytes).toString('base64'))]).toEqual([...bytes]);
    expect(toBase64(new Uint8Array([104, 105]))).toBe('aGk=');
  });

  it('rejects short or mismatched passwords', async () => {
    await expect(vault.create('short', 'short')).rejects.toBeInstanceOf(VaultError);
    await expect(vault.create(PASSWORD, PASSWORD + 'x')).rejects.toMatchObject({ code: 'weak' });
  });

  it('creates, seals and unlocks; stores only salt/iv/ciphertext', async () => {
    const { key, config } = await vault.create(PASSWORD, PASSWORD);
    expect(Object.keys(config).sort()).toEqual(['data', 'iv', 'salt']);
    expect(fromBase64(config.salt)).toHaveLength(16);
    expect(fromBase64(config.iv)).toHaveLength(12);
    const sealed = await vault.seal(key, config.salt, [{ id: 'p1', kind: 'note', title: 'Secret', body: 'my private text' }]);
    expect(JSON.stringify(sealed)).not.toContain('Secret');
    expect(JSON.stringify(sealed)).not.toContain('private');
    expect(sealed.iv).not.toBe(config.iv); // fresh IV per save
    const { records } = await vault.unlock(PASSWORD, sealed);
    expect(records[0].body).toBe('my private text');
  });

  it('reports a wrong password', async () => {
    const { config } = await vault.create(PASSWORD, PASSWORD);
    await expect(vault.unlock('wrong password here', config)).rejects.toMatchObject({ code: 'wrong-password' });
  });

  it('decrypts a vault written exactly the way the HTML prototype writes it', async () => {
    // Re-implementation of the prototype's vaultDerive/encryptVault using btoa-style base64.
    const salt = c.getRandomValues(new Uint8Array(16));
    const base = await webcrypto.subtle.importKey('raw', new TextEncoder().encode(PASSWORD), 'PBKDF2', false, ['deriveKey']);
    const key = await webcrypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 310000 }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt']);
    const iv = c.getRandomValues(new Uint8Array(12));
    const records = [{ id: 'old', title: 'From the prototype', body: 'still readable', kind: 'journal', date: '2026-01-02' }];
    const cipher = await webcrypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify(records)));
    const legacy = {
      salt: Buffer.from(salt).toString('base64'),
      iv: Buffer.from(iv).toString('base64'),
      data: Buffer.from(new Uint8Array(cipher)).toString('base64'),
    };
    const out = await vault.unlock(PASSWORD, legacy);
    expect(out.records).toEqual(records);
  });
});
