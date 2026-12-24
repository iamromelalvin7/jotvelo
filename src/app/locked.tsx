import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { DateField } from '@/components/date-field';
import { Button, Field, Segmented } from '@/components/forms';
import { Icon } from '@/components/icon';
import { confirmAction, toast } from '@/components/overlays';
import { Press } from '@/components/press';
import { Screen } from '@/components/screen';
import { Empty, Separator, Surface, T } from '@/components/ui';
import { formatDate, todayLocal } from '@/domain/dates';
import { uid } from '@/domain/normalize';
import { VaultError, MIN_PASSWORD_LENGTH, type VaultRecord } from '@/security/vault-core';
import { isVaultSupported, lockVault, openVault, saveVaultRecords, touchVault, useVault } from '@/security/vault-session';
import { useWorkspace } from '@/storage/store';
import { useTheme } from '@/theme/theme';

type Kind = 'note' | 'journal';

/**
 * Locked notes and journal entries. Content is encrypted on the device with a password only the
 * user knows (PBKDF2-SHA256 310,000 → AES-GCM-256). The vault locks after 5 minutes idle, when the
 * app goes to the background, on Lock now, and when leaving this screen.
 */
export default function Locked() {
  const t = useTheme();
  const params = useLocalSearchParams<{ kind?: Kind }>();
  const [kind, setKind] = useState<Kind>(params.kind === 'journal' ? 'journal' : 'note');
  const hasVault = useWorkspace((w) => !!w.vaultConfig);
  const session = useVault();
  const [editing, setEditing] = useState<VaultRecord | null>(null);

  useEffect(() => () => lockVault(), []); // leaving the section always locks

  if (!isVaultSupported()) {
    return (
      <Screen title="Locked" back tabBar={false}>
        <Surface style={{ padding: 18, gap: 8 }}>
          <T kind="headline">Secure encryption isn’t available</T>
          <T kind="callout" color="muted">
            Locked entries need the device’s secure encryption, which this build can’t access. Your other notes are unaffected.
          </T>
        </Surface>
      </Screen>
    );
  }

  const unlocked = !!session.key;
  const records = session.records.filter((r) => (r.kind ?? 'note') === kind);

  return (
    <Screen title="Locked" back tabBar={false} onTouchStart={touchVault}>
      <Segmented value={kind} options={['note', 'journal'] as const} labels={{ note: 'Notes', journal: 'Journal' }} onChange={(k) => (setKind(k), setEditing(null))} />
      {!unlocked ? (
        <UnlockForm setup={!hasVault} kind={kind} />
      ) : editing ? (
        <RecordEditor
          record={editing}
          onCancel={() => setEditing(null)}
          onSave={async (r) => {
            const exists = session.records.some((x) => x.id === r.id);
            await saveVaultRecords(exists ? session.records.map((x) => (x.id === r.id ? r : x)) : [r, ...session.records]);
            setEditing(null);
            toast('Encrypted and saved');
          }}
          onDelete={async (id) => {
            await saveVaultRecords(session.records.filter((x) => x.id !== id));
            setEditing(null);
            toast('Deleted');
          }}
        />
      ) : (
        <>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Button style={{ flex: 1 }} icon="plus" label={kind === 'note' ? 'New locked note' : 'New locked entry'} onPress={() => setEditing({ id: uid(), kind, title: '', body: '', date: kind === 'journal' ? todayLocal() : undefined })} />
            <Button kind="secondary" icon="lock" label="Lock now" onPress={() => (lockVault(), toast('Locked'))} />
          </View>
          <Surface>
            {records.length === 0 && <Empty>{kind === 'note' ? 'No locked notes yet.' : 'No locked journal entries yet.'}</Empty>}
            {records.map((r, i) => (
              <View key={r.id}>
                <Press role="button" aria-label={r.title || 'Untitled'} pressedScale={0.99} onPress={() => setEditing(r)}>
                  <View style={{ flexDirection: 'row', gap: 12, padding: 16, alignItems: 'center' }}>
                    <Icon name="lock" size={18} color={t.accent} />
                    <View style={{ flex: 1, gap: 2 }}>
                      <T kind="headline" numberOfLines={1}>
                        {r.title || 'Untitled'}
                      </T>
                      <T kind="caption" color="muted" numberOfLines={1}>
                        {r.date ? formatDate(r.date, { month: 'short', day: 'numeric', year: 'numeric' }) + ' · ' : ''}
                        {r.body.slice(0, 60) || 'Empty'}
                      </T>
                    </View>
                  </View>
                </Press>
                {i < records.length - 1 && <Separator inset={46} />}
              </View>
            ))}
          </Surface>
        </>
      )}
      <T kind="footnote" color="muted">
        Locked entries are encrypted on this device with your password. There is no way to recover them if you forget it. Unlocked content stays in memory only and locks after 5 minutes of inactivity or when you leave.
      </T>
    </Screen>
  );
}

function UnlockForm({ setup, kind }: { setup: boolean; kind: Kind }) {
  const [pw, setPw] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const submit = async () => {
    setBusy(true);
    setStatus(setup ? 'Creating your locked space…' : 'Unlocking…');
    try {
      const ok = await openVault(pw, setup ? confirm : undefined);
      setStatus(ok ? null : 'Locked again before unlocking finished.');
      setPw('');
      setConfirm('');
    } catch (e) {
      setStatus(e instanceof VaultError ? (e.code === 'wrong-password' ? 'Unable to unlock. Check your password.' : e.message) : 'Unable to unlock.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <Surface style={{ padding: 18, gap: 14 }}>
      <T kind="title2">{setup ? 'Set a private password' : kind === 'note' ? 'Unlock notes' : 'Unlock journal entries'}</T>
      <T kind="callout" color="muted">
        {setup ? `Use at least ${MIN_PASSWORD_LENGTH} characters. A passphrase of a few words works well.` : 'Enter your private password.'}
      </T>
      <Field label="Password" value={pw} onChangeText={setPw} secureTextEntry autoCapitalize="none" autoCorrect={false} textContentType={setup ? 'newPassword' : 'password'} onSubmitEditing={setup ? undefined : submit} />
      {setup && <Field label="Confirm password" value={confirm} onChangeText={setConfirm} secureTextEntry autoCapitalize="none" autoCorrect={false} textContentType="newPassword" onSubmitEditing={submit} />}
      {status && (
        <T kind="footnote" color="muted" aria-live="polite">
          {status}
        </T>
      )}
      <Button label={busy ? 'Please wait…' : setup ? 'Create locked space' : 'Unlock'} icon="unlock" disabled={busy || !pw || (setup && !confirm)} onPress={submit} />
    </Surface>
  );
}

function RecordEditor({ record, onSave, onCancel, onDelete }: { record: VaultRecord; onSave: (r: VaultRecord) => Promise<void>; onCancel: () => void; onDelete: (id: string) => Promise<void> }) {
  const [r, setR] = useState(record);
  const [error, setError] = useState<string | null>(null);
  const run = async (f: () => Promise<void>) => {
    try {
      await f();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save.');
    }
  };
  return (
    <Surface style={{ padding: 16, gap: 14 }}>
      <Field label="Title" value={r.title} onChangeText={(title) => setR({ ...r, title })} />
      {r.kind === 'journal' && <DateField label="Date" value={r.date ?? todayLocal()} onChange={(d) => d && setR({ ...r, date: d })} />}
      <Field label="Private content" value={r.body} onChangeText={(body) => setR({ ...r, body })} multiline style={{ minHeight: 200 }} autoCorrect={false} />
      {error && (
        <T kind="footnote" color="#C2413B">
          {error}
        </T>
      )}
      <Button label="Encrypt & save" icon="lock" disabled={!r.title.trim() && !r.body.trim()} onPress={() => run(() => onSave({ ...r, title: r.title.trim() || 'Untitled' }))} />
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Button style={{ flex: 1 }} kind="secondary" label="Cancel" onPress={onCancel} />
        <Button style={{ flex: 1 }} kind="destructive" label="Delete" onPress={() => confirmAction('Delete this locked item?', 'This cannot be undone.', 'Delete', () => run(() => onDelete(r.id)))} />
      </View>
    </Surface>
  );
}
