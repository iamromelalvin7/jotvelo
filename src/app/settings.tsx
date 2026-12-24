import { router } from 'expo-router';
import { useState } from 'react';
import { Platform, View } from 'react-native';

import { Field, Row, Segmented, Toggle } from '@/components/forms';
import { Icon } from '@/components/icon';
import { confirmAction, notify, toast } from '@/components/overlays';
import { Press } from '@/components/press';
import { Screen } from '@/components/screen';
import { SectionHeader, Separator, Surface, T } from '@/components/ui';
import { clearSamples } from '@/domain/actions';
import { BackupError, backupFileName, exportWorkspace, MAX_BACKUP_BYTES, parseBackup } from '@/domain/backup';
import type { HomeSection, QuickAction } from '@/domain/types';
import { QUICK_ACTIONS } from '@/features/quick-actions';
import { SyncSection } from '@/features/sync/sync-section';
import { exportFile, pickFile } from '@/lib/files';
import { syncReminders } from '@/lib/reminders';
import { lockVault } from '@/security/vault-session';
import { getWorkspace, replaceWorkspace, update, useStorageStatus, useWorkspace } from '@/storage/store';
import { useTheme } from '@/theme/theme';
import { accentNames, accents, radius } from '@/theme/tokens';

const SECTION_LABELS: Record<HomeSection, string> = {
  recent: 'Recent notes',
  tasks: 'Today’s tasks',
  reflection: 'Daily reflection',
  habits: 'Daily habits',
};

export default function Settings() {
  const t = useTheme();
  const w = useWorkspace((x) => x);
  const { saveError } = useStorageStatus();
  const [name, setName] = useState(w.name);
  const prefs = w.mobilePrefs;
  const setPrefs = (p: Partial<typeof prefs>) => update((x) => void Object.assign(x.mobilePrefs, p, { onboarded: true }));

  const exportBackup = async () => {
    try {
      await exportFile(backupFileName(), exportWorkspace(getWorkspace()), 'application/json');
      toast('Backup exported');
    } catch (e) {
      notify('Export failed', e instanceof Error ? e.message : undefined);
    }
  };

  const importBackup = async () => {
    try {
      const f = await pickFile(['application/json', '.json']);
      if (!f) return;
      if (f.size > MAX_BACKUP_BYTES) return notify('Backup too large', 'Backups can be up to 50 MB.');
      const next = parseBackup(await f.text()); // validates fully before anything changes
      const counts = `${next.notes.length} notes, ${next.journal.length} journal entries, ${next.tasks.length} tasks, ${next.habits.length} habits`;
      confirmAction('Replace your workspace?', `This backup has ${counts}. Your current workspace is kept as a snapshot on this device before it is replaced.`, 'Replace', async () => {
        lockVault();
        await replaceWorkspace(next);
        toast('Backup restored');
      });
    } catch (e) {
      notify('Couldn’t import this file', e instanceof BackupError ? e.message : 'The file could not be read.');
    }
  };

  const toggleQuick = (q: QuickAction) => {
    const on = prefs.quick.includes(q);
    if (on && prefs.quick.length === 1) return notify('Keep at least one quick action.');
    if (!on && prefs.quick.length >= 4) return notify('Up to 4 quick actions fit on Today.');
    setPrefs({
      quick: on ? prefs.quick.filter((x) => x !== q) : [...prefs.quick, q],
    });
  };
  const moveSection = (s: HomeSection, dir: -1 | 1) => {
    const list = [...prefs.sections];
    const i = list.indexOf(s);
    const j = i + dir;
    if (j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]];
    setPrefs({ sections: list });
  };

  return (
    <Screen title="Settings" back tabBar={false}>
      <View>
        <SectionHeader title="Personal" />
        <Surface style={{ padding: 16, gap: 14 }}>
          <Field
            label="Your name"
            placeholder="Shown in the greeting"
            value={name}
            onChangeText={setName}
            onBlur={() => update((x) => void (x.name = name.trim()))}
            onSubmitEditing={() => update((x) => void (x.name = name.trim()))}
            returnKeyType="done"
            autoCapitalize="words"
          />
          <T kind="footnote" color="muted" style={{ fontWeight: '600', marginLeft: 4, marginBottom: -6 }}>
            Appearance
          </T>
          <Segmented value={w.theme} options={['system', 'light', 'dark'] as const} labels={{ system: 'System', light: 'Light', dark: 'Dark' }} onChange={(theme) => update((x) => void (x.theme = theme))} />
          <T kind="footnote" color="muted" style={{ fontWeight: '600', marginLeft: 4, marginBottom: -6 }}>
            Accent
          </T>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            {accentNames.map((a) => {
              const on = prefs.accent === a;
              return (
                <Press key={a} role="radio" aria-checked={on} aria-label={`${a} accent`} haptic="selection" onPress={() => setPrefs({ accent: a })} style={{ alignItems: 'center', gap: 6 }}>
                  <View
                    style={{
                      width: 44,
                      height: 44,
                      borderRadius: 22,
                      backgroundColor: accents[a][0],
                      borderWidth: on ? 3 : 0,
                      borderColor: t.accent,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}>
                    {on && <Icon name="check" size={18} color="#fff" weight="bold" />}
                  </View>
                  <T kind="caption" color={on ? 'accent' : 'muted'}>
                    {a}
                  </T>
                </Press>
              );
            })}
          </View>
        </Surface>
      </View>

      <View>
        <SectionHeader title="Today screen" />
        <Surface style={{ padding: 16, gap: 10 }}>
          <T kind="footnote" color="muted">
            Quick actions (up to 4)
          </T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {(Object.keys(QUICK_ACTIONS) as QuickAction[]).map((q) => {
              const on = prefs.quick.includes(q);
              return (
                <Press
                  key={q}
                  role="checkbox"
                  aria-checked={on}
                  aria-label={QUICK_ACTIONS[q].label}
                  onPress={() => toggleQuick(q)}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 6,
                    paddingHorizontal: 12,
                    minHeight: 36,
                    borderRadius: radius.pill,
                    backgroundColor: on ? t.primary : t.fill,
                  }}>
                  <Icon name={QUICK_ACTIONS[q].icon} size={15} color={on ? t.onPrimary : t.accent} />
                  <T kind="footnote" color={on ? t.onPrimary : 'text'} style={{ fontWeight: '600' }}>
                    {QUICK_ACTIONS[q].label}
                  </T>
                </Press>
              );
            })}
          </View>
        </Surface>
        <Surface style={{ marginTop: 12 }}>
          {prefs.sections.map((s, i) => (
            <View key={s}>
              <Row
                title={SECTION_LABELS[s]}
                right={
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 4,
                    }}>
                    <Press aria-label={`Move ${SECTION_LABELS[s]} up`} disabled={i === 0} onPress={() => moveSection(s, -1)} style={{ padding: 6, opacity: i === 0 ? 0.3 : 1 }}>
                      <Icon name="arrowUp" size={16} color={t.accent} />
                    </Press>
                    <Press
                      aria-label={`Move ${SECTION_LABELS[s]} down`}
                      disabled={i === prefs.sections.length - 1}
                      onPress={() => moveSection(s, 1)}
                      style={{
                        padding: 6,
                        opacity: i === prefs.sections.length - 1 ? 0.3 : 1,
                      }}>
                      <Icon name="arrowDown" size={16} color={t.accent} />
                    </Press>
                    <Toggle
                      label={`Show ${SECTION_LABELS[s]}`}
                      value={!prefs.hidden.includes(s)}
                      onChange={(v) =>
                        setPrefs({
                          hidden: v ? prefs.hidden.filter((x) => x !== s) : [...prefs.hidden, s],
                        })
                      }
                    />
                  </View>
                }
              />
              {i < prefs.sections.length - 1 && <Separator inset={16} />}
            </View>
          ))}
        </Surface>
        <Surface style={{ marginTop: 12 }}>
          <Row title="Compact note cards" subtitle="Shorter cards without previews on Today" right={<Toggle label="Compact note cards" value={prefs.compact} onChange={(compact) => setPrefs({ compact })} />} chevron={false} />
          <Separator inset={16} />
          <Row
            title="Side-by-side editor on iPad"
            subtitle="Saved now; the iPad layout ships with the iPad build"
            right={<Toggle label="Side-by-side editor on iPad" value={prefs.tabletSplit} onChange={(tabletSplit) => setPrefs({ tabletSplit })} />}
            chevron={false}
          />
          <Separator inset={16} />
          <Row icon="sparkle" title="Set up workspace again" onPress={() => router.push('/onboarding')} />
        </Surface>
      </View>

      <SyncSection />

      <View>
        <SectionHeader title="Data and privacy" />
        <Surface>
          <Row icon="download" title="Export backup" subtitle="A JSON file with everything, including encrypted locked entries" onPress={exportBackup} />
          <Separator />
          <Row icon="upload" title="Import backup" subtitle="Checked before anything changes" onPress={importBackup} />
          <Separator />
          <Row icon="lock" title="Locked entries" subtitle={w.vaultConfig ? 'Password set' : 'Not set up'} onPress={() => router.push('/locked')} />
          <Separator />
          <Row
            icon="bell"
            title="Reminders"
            subtitle={Platform.OS === 'web' ? 'In-app reminders while Jotvelo is open' : 'Task and habit reminders at their set times'}
            right={
              <Toggle
                label="Reminders"
                value={!!prefs.browserReminders}
                onChange={async (v) => {
                  await setPrefs({ browserReminders: v });
                  const r = await syncReminders();
                  if (v && r === 'denied') notify('Notifications are off', 'Allow notifications for Jotvelo in the Settings app to get reminders.');
                }}
              />
            }
            chevron={false}
          />
          <Separator />
          <Row
            icon="trash"
            title="Clear sample content"
            subtitle="Removes only the example notes, tasks and habits"
            destructive
            onPress={() => confirmAction('Clear sample content?', 'Only the built-in examples are removed. Anything you created stays.', 'Clear', async () => (await clearSamples(), toast('Sample content cleared')))}
          />
        </Surface>
        {saveError && (
          <T kind="footnote" color={t.danger} style={{ marginTop: 8, marginLeft: 4 }}>
            Saving is failing ({saveError}). Export a backup to keep a copy of your changes.
          </T>
        )}
      </View>

      <View>
        <SectionHeader title="About" />
        <Surface>
          <Row title="Jotvelo" value="Free for everyone" chevron={false} />
          <Separator inset={16} />
          <Row title="Offline editing on this device" value="Available" chevron={false} />
          <Separator inset={16} />
          <Row title="Locked entries encryption" value="AES-256" chevron={false} />
          <Separator inset={16} />
          <Row title="Cloud sync" value="Planned" chevron={false} />
        </Surface>
        <T kind="footnote" color="muted" style={{ marginTop: 8, marginLeft: 4 }}>
          Your workspace is stored only on this device. Ordinary notes are not encrypted; use Locked entries for private content, and export backups regularly.
        </T>
      </View>
    </Screen>
  );
}
