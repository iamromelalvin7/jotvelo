import { useState } from 'react';
import { Platform, Share, View } from 'react-native';

import { Field, Row } from '@/components/forms';
import { confirmAction, notify, toast } from '@/components/overlays';
import { Press } from '@/components/press';
import { SectionHeader, Separator, Surface, T } from '@/components/ui';
import { inviteCode, joinSpace, startNewSpace, stopSync, syncNow, useSync } from '@/sync/controller';
import { useTheme } from '@/theme/theme';
import { radius } from '@/theme/tokens';

const ROLE = { owner: 'Owner', editor: 'Can edit', viewer: 'View only' } as const;

function ago(iso?: string) {
  if (!iso) return 'Not synced yet';
  const s = Math.round((Date.now() - Date.parse(iso)) / 1000);
  return s < 10 ? 'Synced just now' : s < 3600 ? `Synced ${Math.max(1, Math.round(s / 60))} min ago` : `Synced ${new Date(iso).toLocaleString()}`;
}

function Button({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) {
  const t = useTheme();
  return (
    <Press accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={onPress} style={{ backgroundColor: disabled ? t.fill : t.primary, borderRadius: radius.md, paddingVertical: 12, alignItems: 'center' }}>
      <T kind="callout" color={disabled ? t.textMuted : t.onPrimary} style={{ fontWeight: '700' }}>
        {label}
      </T>
    </Press>
  );
}

/** Settings › Sync and sharing: connect to a sync server, invite others, see the offline queue. */
export function SyncSection() {
  const t = useTheme();
  const s = useSync();
  const [url, setUrl] = useState('');
  const [code, setCode] = useState('');
  const [invite, setInvite] = useState('');
  const [working, setWorking] = useState(false);

  const run = async (f: () => Promise<unknown>) => {
    setWorking(true);
    try {
      await f();
    } catch (e) {
      notify('Sync', (e as Error).message);
    } finally {
      setWorking(false);
    }
  };

  const makeInvite = (role: 'editor' | 'viewer') =>
    run(async () => {
      const c = await inviteCode(role);
      setInvite(c);
      if (Platform.OS !== 'web') await Share.share({ message: `Join my Jotvelo workspace (${ROLE[role].toLowerCase()}): ${c}` });
    });

  if (!s.enabled)
    return (
      <View>
        <SectionHeader title="Sync and sharing" />
        <Surface style={{ padding: 16, gap: 14 }}>
          <T kind="footnote" color="muted">
            Off. Everything stays on this device. To sync, run the Jotvelo sync server (server/sync-server.mjs) somewhere you trust and enter its address, or join with an invite code.
          </T>
          <Field label="Server address" placeholder="https://sync.example.com" value={url} onChangeText={setUrl} autoCapitalize="none" autoCorrect={false} keyboardType="url" />
          <Button label="Start syncing" disabled={!url.trim() || working} onPress={() => run(async () => (await startNewSpace(url), toast('Sync is on')))} />
          <Separator />
          <Field label="Invite code" placeholder="jv1.…" value={code} onChangeText={setCode} autoCapitalize="none" autoCorrect={false} />
          <Button
            label="Join workspace"
            disabled={!code.trim() || working}
            onPress={() =>
              confirmAction('Join this workspace?', 'Notes, journal, tasks and habits on this device are replaced by the shared workspace. Export a backup first if you want to keep them.', 'Join', () =>
                run(async () => (await joinSpace(code), toast('Joined workspace'))),
              )
            }
          />
        </Surface>
      </View>
    );

  return (
    <View>
      <SectionHeader title="Sync and sharing" />
      <Surface>
        <Row
          icon="repeat"
          title={s.busy ? 'Syncing…' : s.error ? 'Not synced' : ago(s.lastSync)}
          subtitle={s.error ?? `${s.url} · ${s.role ? ROLE[s.role] : 'Connecting'}${s.waiting ? ` · ${s.waiting} change${s.waiting === 1 ? '' : 's'} waiting` : ''}`}
          onPress={() => void syncNow()}
          chevron={false}
        />
        {s.role === 'viewer' && (
          <T kind="footnote" color="muted" style={{ paddingHorizontal: 16, paddingBottom: 12 }}>
            View only: changes you make here stay on this device and are replaced by the owner&apos;s versions.
          </T>
        )}
        {s.role === 'owner' && (
          <>
            <Separator inset={16} />
            <Row icon="person" title="Invite someone who can edit" onPress={() => makeInvite('editor')} />
            <Separator inset={16} />
            <Row icon="eye" title="Invite someone to view" onPress={() => makeInvite('viewer')} />
          </>
        )}
        {!!invite && (
          <View style={{ paddingHorizontal: 16, paddingBottom: 14 }}>
            <Field label="Invite code to send" value={invite} editable={false} selectTextOnFocus />
          </View>
        )}
        <Separator inset={16} />
        <Row icon="close" title="Stop syncing on this device" destructive onPress={() => confirmAction('Stop syncing?', 'Your workspace stays on this device. Other devices keep their copies.', 'Stop', () => run(stopSync))} />
      </Surface>
      {s.waiting > 0 && !s.busy && !!s.error && (
        <T kind="footnote" color={t.textMuted} style={{ marginTop: 8, marginLeft: 4 }}>
          {s.waiting} change{s.waiting === 1 ? ' is' : 's are'} queued on this device.
        </T>
      )}
    </View>
  );
}
