import { useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, TextInput, View } from 'react-native';

import { DateField } from '@/components/date-field';
import { IconButton } from '@/components/forms';
import { MoodPicker } from '@/components/mood';
import { confirmAction, promptText, showActions, toast } from '@/components/overlays';
import { Press } from '@/components/press';
import { TopBar, goBack } from '@/components/top-bar';
import { T } from '@/components/ui';
import { blankEntry, deleteEntry, journalGroups, saveEntry } from '@/domain/journal';
import { journalTemplates, promptFor } from '@/domain/templates';
import type { Entry } from '@/domain/types';
import type { EditorHandle, EditorState } from '@/features/editor/bridge';
import { RichEditor } from '@/features/editor/rich-editor';
import { EditorToolbar } from '@/features/editor/toolbar';
import { getWorkspace, useWorkspace } from '@/storage/store';
import { useTheme } from '@/theme/theme';
import { radius } from '@/theme/tokens';

export default function EntryEditor() {
  const t = useTheme();
  const params = useLocalSearchParams<{ id: string; template?: string; date?: string }>();
  const journal = useWorkspace((w) => w.journal);
  const groups = useMemo(() => journalGroups({ journal }), [journal]);
  const [draft, setDraft] = useState<Entry>(() => {
    const found = getWorkspace().journal.find((e) => e.id === params.id);
    if (found) return found;
    const tpl = params.template === 'prompt' ? `<h2>${promptFor()}</h2><p><br></p>` : journalTemplates[params.template as keyof typeof journalTemplates];
    return blankEntry({ date: /^\d{4}-\d{2}-\d{2}$/.test(params.date ?? '') ? params.date : undefined, body: tpl, title: params.template && params.template !== 'prompt' ? `${params.template === 'Future' ? 'Future self' : params.template} reflection` : undefined });
  });
  const ref = useRef(draft);
  const dirty = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const editor = useRef<EditorHandle>(null);
  const [fmt, setFmt] = useState<EditorState | null>(null);
  const [saved, setSaved] = useState(false);

  const save = () => {
    clearTimeout(timer.current);
    if (!dirty.current) return;
    dirty.current = false;
    if (saveEntry(ref.current)) setSaved(true);
  };
  const edit = (patch: Partial<Entry>) => {
    dirty.current = true;
    ref.current = { ...ref.current, ...patch };
    setDraft(ref.current);
    clearTimeout(timer.current);
    timer.current = setTimeout(save, 600);
  };
  useEffect(() => () => save(), []);

  const colors = useMemo(() => ({ bg: t.bg, text: t.text, muted: t.textMuted, accent: t.accent, line: t.line, fill: t.fill, soft: t.soft }), [t]);

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: t.bg }}>
      <TopBar
        backLabel="Journal"
        onBack={() => (save(), goBack())}
        center={
          <T kind="caption" color="muted">
            {saved ? 'Saved locally' : 'Autosave on'}
          </T>
        }
        right={
          <IconButton
            icon="ellipsis"
            label="Entry actions"
            onPress={() =>
              showActions(draft.title || 'Entry', [
                {
                  label: 'Delete entry',
                  destructive: true,
                  onPress: () =>
                    confirmAction('Delete this entry?', 'This cannot be undone.', 'Delete', () => {
                      dirty.current = false;
                      deleteEntry(draft.id);
                      toast('Entry deleted');
                      goBack();
                    }),
                },
              ])
            }
          />
        }
      />
      <ScrollView style={{ flexGrow: 0, maxHeight: '48%' }} contentContainerStyle={{ paddingHorizontal: 18, gap: 12, paddingBottom: 8 }} keyboardShouldPersistTaps="handled">
        <TextInput
          aria-label="Entry title"
          value={draft.title}
          onChangeText={(title) => edit({ title })}
          placeholder="Title"
          placeholderTextColor={t.textMuted}
          style={{ fontFamily: 'Georgia', fontSize: 28, lineHeight: 34, color: t.text, paddingVertical: 2 }}
        />
        <DateField label="Date" value={draft.date} onChange={(d) => d && edit({ date: d })} />
        <MoodPicker compact value={draft.mood} onChange={(mood) => edit({ mood })} />
        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <T kind="footnote" color="muted">
            Group
          </T>
          {[...new Set([...groups, ...(draft.group ? [draft.group] : [])])].map((g) => (
            <Press key={g} onPress={() => edit({ group: draft.group === g ? undefined : g })} style={{ paddingHorizontal: 12, minHeight: 30, justifyContent: 'center', borderRadius: radius.pill, backgroundColor: draft.group === g ? t.primary : t.fill }}>
              <T kind="footnote" color={draft.group === g ? t.onPrimary : 'text'} style={{ fontWeight: '600' }}>
                {g}
              </T>
            </Press>
          ))}
          <Press aria-label="New group" onPress={() => promptText('New journal group', '', (v) => v.trim() && edit({ group: v.trim() }))} style={{ paddingHorizontal: 12, minHeight: 30, justifyContent: 'center', borderRadius: radius.pill, backgroundColor: t.fill }}>
            <T kind="footnote" color="accent" style={{ fontWeight: '600' }}>
              + Group
            </T>
          </Press>
        </View>
      </ScrollView>
      <View style={{ flex: 1 }}>
        <RichEditor ref={editor} initialHtml={draft.body} colors={colors} placeholder="Write freely…" onChange={(body) => edit({ body })} onState={setFmt} />
      </View>
      <EditorToolbar editor={editor} state={fmt} onDone={() => editor.current?.blur()} />
    </KeyboardAvoidingView>
  );
}
