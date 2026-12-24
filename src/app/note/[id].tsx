import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Field, IconButton } from '@/components/forms';
import { Icon } from '@/components/icon';
import { confirmAction, notify, promptText, showActions, toast } from '@/components/overlays';
import { Press } from '@/components/press';
import { TopBar, goBack } from '@/components/top-bar';
import { T } from '@/components/ui';
import { formatDate } from '@/domain/dates';
import { archiveNote, attachmentError, blankNote, markOpened, markdownToHtml, NOTE_COLORS, noteToMarkdown, safeFilename, saveNote, tagList, textToTask, trashNote, wordCount, backlinks, notePrintHtml } from '@/domain/notes';
import { addCustomTemplate, builtInTemplates } from '@/domain/templates';
import type { Note } from '@/domain/types';
import { EditorToolbar } from '@/features/editor/toolbar';
import type { EditorHandle, EditorState } from '@/features/editor/bridge';
import { RichEditor } from '@/features/editor/rich-editor';
import { exportDataUrl, exportFile, pickFile } from '@/lib/files';
import { VoiceRecorder } from '@/features/notes/voice-recorder';
import { printHtml } from '@/lib/print';
import { getWorkspace, useStorageStatus, useWorkspace } from '@/storage/store';
import { useTheme } from '@/theme/theme';
import { radius } from '@/theme/tokens';

const colorLabel: Record<string, string> = {
  plain: 'Plain',
  sage: 'Sage',
  sand: 'Sand',
  rose: 'Rose',
  blue: 'Blue',
};

export default function NoteEditor() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{
    id: string;
    folder?: string;
    template?: string;
    custom?: string;
  }>();
  const { saveError } = useStorageStatus();
  const folders = useWorkspace((w) => w.folders);
  const allNotes = useWorkspace((w) => w.notes);

  const [draft, setDraft] = useState<Note>(() => {
    const w = getWorkspace();
    const found = w.notes.find((n) => n.id === params.id);
    if (found) return found;
    const tpl = params.custom != null ? w.customTemplates[Number(params.custom)] : builtInTemplates.find((x) => x.name === params.template);
    return blankNote(w, {
      folder: params.folder && w.folders.includes(params.folder) ? params.folder : undefined,
      title: tpl && params.template ? tpl.name : '',
      body: tpl?.body ?? '',
    });
  });
  const draftRef = useRef(draft);
  const versioned = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const editor = useRef<EditorHandle>(null);
  const [fmt, setFmt] = useState<EditorState | null>(null);
  const [selection, setSelection] = useState('');
  const [status, setStatus] = useState<'idle' | 'saved'>('idle');
  const [recording, setRecording] = useState(false);
  const [find, setFind] = useState<{
    q: string;
    r: string;
    count: number;
  } | null>(null);

  const dirty = useRef(!!params.template || params.custom != null);
  const save = () => {
    clearTimeout(timer.current);
    if (!dirty.current) return; // nothing typed since the last save: never overwrite newer data
    dirty.current = false;
    const r = saveNote(draftRef.current, {
      sessionVersioned: versioned.current,
      explicit: !!params.template || params.custom != null,
    });
    if (r.versioned) versioned.current = true;
    if (r.saved) setStatus('saved');
  };
  const edit = (patch: Partial<Note>) => {
    dirty.current = true;
    draftRef.current = { ...draftRef.current, ...patch };
    setDraft(draftRef.current);
    clearTimeout(timer.current);
    timer.current = setTimeout(save, 600);
  };

  useEffect(() => {
    if (allNotes.some((n) => n.id === draft.id)) markOpened(draft.id);
    return () => save(); // never lose the last keystrokes when leaving
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const colors = useMemo(
    () => ({
      bg: t.bg,
      text: t.text,
      muted: t.textMuted,
      accent: t.accent,
      line: t.line,
      fill: t.fill,
      soft: t.soft,
    }),
    [t],
  );
  const counts = wordCount(draft.body);
  const linked = draft.links.map((id) => allNotes.find((n) => n.id === id)).filter((n): n is Note => !!n);
  const linkedHere = backlinks(allNotes, draft.id).filter((n) => !draft.links.includes(n.id));
  const projects = useWorkspace((w) => w.projects);
  const project = projects.find((p) => p.id === draft.project);

  const attach = async () => {
    try {
      const f = await pickFile(['*/*']);
      if (!f) return;
      const err = attachmentError(draft.files, f.name, f.size);
      if (err) return notify('Could not attach', err);
      edit({
        files: [
          ...draft.files,
          {
            name: f.name,
            type: f.mimeType,
            size: f.size,
            data: await f.dataUrl(),
          },
        ],
      });
    } catch (e) {
      notify('Could not attach', e instanceof Error ? e.message : undefined);
    }
  };

  const menu = () =>
    showActions(draft.title || 'Note', [
      {
        label: draft.pinned ? 'Unpin' : 'Pin',
        onPress: () => edit({ pinned: !draft.pinned }),
      },
      {
        label: 'Find and replace',
        onPress: () => setFind({ q: '', r: '', count: 0 }),
      },
      {
        label: 'Move to folder',
        onPress: () =>
          showActions(
            'Move to',
            folders.map((f) => ({
              label: f === draft.folder ? `${f} ✓` : f,
              onPress: () => edit({ folder: f }),
            })),
          ),
      },
      {
        label: 'Tags',
        onPress: () => promptText('Tags (comma separated)', draft.tags, (v) => edit({ tags: tagList({ tags: v }).join(', ') })),
      },
      {
        label: 'Colour',
        onPress: () =>
          showActions(
            'Card colour',
            NOTE_COLORS.map((c) => ({
              label: colorLabel[c],
              onPress: () => edit({ color: c }),
            })),
          ),
      },
      { label: 'Attach file', onPress: attach },
      { label: 'Record voice clip', onPress: () => setRecording(true) },
      {
        label: 'Link a note',
        onPress: () =>
          showActions(
            'Link to',
            allNotes
              .filter((n) => n.id !== draft.id && !draft.links.includes(n.id) && !n.archived)
              .slice(0, 12)
              .map((n) => ({
                label: n.title || 'Untitled',
                onPress: () => edit({ links: [...draft.links, n.id] }),
              })),
          ),
      },
      ...(selection
        ? [
            {
              label: 'Create task from selection',
              onPress: () => {
                save();
                textToTask(selection, draft.id);
                toast('Task added to Planner');
              },
            },
          ]
        : []),
      {
        label: 'Insert Markdown',
        onPress: () => promptText('Paste Markdown', '', (v) => v.trim() && editor.current?.exec('insertHtml', markdownToHtml(v))),
      },
      {
        label: 'Project',
        onPress: () =>
          showActions('Link to project', [
            ...projects.map((p) => ({
              label: p.id === draft.project ? `${p.title} ✓` : p.title,
              onPress: () => edit({ project: p.id }),
            })),
            ...(draft.project
              ? [
                  {
                    label: 'No project',
                    destructive: true,
                    onPress: () => edit({ project: undefined }),
                  },
                ]
              : []),
          ]),
      },
      {
        label: 'Print or save as PDF',
        onPress: () => printHtml(notePrintHtml(draft)).catch((e) => notify('Print failed', String(e?.message ?? e))),
      },
      {
        label: 'Export Markdown',
        onPress: () => exportFile(safeFilename(draft.title) + '.md', noteToMarkdown(draft), 'text/markdown').catch((e) => notify('Export failed', String(e?.message ?? e))),
      },
      {
        label: 'Share as page',
        onPress: () =>
          exportFile(
            safeFilename(draft.title) + '.html',
            `<!DOCTYPE html><meta charset="utf-8"><title>${draft.title.replace(/</g, '&lt;')}</title><body style="font:17px/1.6 -apple-system,system-ui;max-width:720px;margin:40px auto;padding:0 20px"><h1 style="font-family:Georgia">${draft.title.replace(/</g, '&lt;')}</h1>${draft.body}</body>`,
            'text/html',
          ).catch((e) => notify('Share failed', String(e?.message ?? e))),
      },
      {
        label: 'Version history',
        onPress: () => {
          save();
          router.push({
            pathname: '/note-history/[id]',
            params: { id: draft.id },
          });
        },
      },
      {
        label: 'Save as template',
        onPress: () =>
          promptText('Template name', draft.title, (v) => {
            const err = addCustomTemplate(v, draft.body);
            if (err) notify(err);
            else toast('Template saved');
          }),
      },
      {
        label: draft.archived ? 'Unarchive' : 'Archive',
        onPress: () => {
          save();
          archiveNote(draft.id);
          goBack();
        },
      },
      {
        label: 'Move to Trash',
        destructive: true,
        onPress: () =>
          confirmAction('Move to Trash?', 'You can restore it from Notes › Trash.', 'Move to Trash', () => {
            save();
            trashNote(draft.id);
            goBack();
          }),
      },
    ]);

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: t.bg }}>
      <TopBar
        backLabel="Notes"
        onBack={() => {
          save();
          goBack();
        }}
        center={
          <T kind="caption" color={saveError ? t.danger : 'muted'} numberOfLines={1}>
            {saveError ? 'Not saved — export a backup' : status === 'saved' ? 'Saved locally' : 'Autosave on'}
          </T>
        }
        right={
          <>
            <IconButton icon="pin" label={draft.pinned ? 'Unpin' : 'Pin'} active={draft.pinned} onPress={() => edit({ pinned: !draft.pinned })} />
            <IconButton icon="ellipsis" label="Note actions" onPress={menu} />
          </>
        }
      />
      <View style={{ paddingHorizontal: 18, gap: 6 }}>
        <TextInput
          aria-label="Note title"
          value={draft.title}
          onChangeText={(title) => edit({ title })}
          placeholder="Title"
          placeholderTextColor={t.textMuted}
          returnKeyType="next"
          onSubmitEditing={() => editor.current?.focus()}
          style={{
            fontFamily: 'Georgia',
            fontSize: 30,
            lineHeight: 36,
            letterSpacing: -0.6,
            color: t.text,
            paddingVertical: 4,
          }}
        />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, alignItems: 'center' }}>
          <Press
            aria-label={`Folder ${draft.folder}`}
            onPress={() =>
              showActions(
                'Move to',
                folders.map((f) => ({
                  label: f,
                  onPress: () => edit({ folder: f }),
                })),
              )
            }
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 5,
              backgroundColor: t.soft,
              paddingHorizontal: 10,
              minHeight: 30,
              borderRadius: radius.pill,
            }}>
            <Icon name="folder" size={14} color={t.accent} />
            <T kind="footnote" color="accent" style={{ fontWeight: '600' }}>
              {draft.folder}
            </T>
          </Press>
          {tagList(draft).map((tag) => (
            <T key={tag} kind="footnote" color="muted">
              #{tag}
            </T>
          ))}
          <T kind="footnote" color="muted">
            {formatDate(draft.date, {
              month: 'short',
              day: 'numeric',
              year: 'numeric',
            })}{' '}
            · {counts.words} words · {counts.chars} characters
          </T>
        </ScrollView>
        {(linked.length > 0 || linkedHere.length > 0 || draft.files.length > 0 || project) && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 4 }}>
            {linked.map((n) => (
              <Chip
                key={n.id}
                icon="link"
                label={n.title || 'Untitled'}
                onPress={() =>
                  showActions(n.title, [
                    {
                      label: 'Open note',
                      onPress: () => (
                        save(),
                        router.push({
                          pathname: '/note/[id]',
                          params: { id: n.id },
                        })
                      ),
                    },
                    {
                      label: 'Remove link',
                      destructive: true,
                      onPress: () => edit({ links: draft.links.filter((x) => x !== n.id) }),
                    },
                  ])
                }
              />
            ))}
            {linkedHere.map((n) => (
              <Chip key={'b' + n.id} icon="link" label={`← ${n.title || 'Untitled'}`} onPress={() => (save(), router.push({ pathname: '/note/[id]', params: { id: n.id } }))} />
            ))}
            {project && (
              <Chip
                icon="board"
                label={project.title}
                onPress={() => (
                  save(),
                  router.push({
                    pathname: '/project/[id]',
                    params: { id: project.id },
                  })
                )}
              />
            )}
            {draft.files.map((f, i) => (
              <Chip
                key={f.name + i}
                icon={f.type?.startsWith('audio') ? 'mic' : f.type?.startsWith('image') ? 'image' : 'paperclip'}
                label={f.name}
                onPress={() =>
                  showActions(f.name, [
                    {
                      label: 'Save a copy',
                      onPress: () => exportDataUrl(f.name, f.data).catch((e) => notify('Could not open', String(e?.message ?? e))),
                    },
                    ...(f.annotations?.length
                      ? [
                          {
                            label: `View ${f.annotations.length} page notes`,
                            onPress: () => notify(f.name, f.annotations!.map((a) => `p.${a.page}: ${a.text}`).join('\n')),
                          },
                        ]
                      : []),
                    {
                      label: 'Remove',
                      destructive: true,
                      onPress: () => edit({ files: draft.files.filter((_, j) => j !== i) }),
                    },
                  ])
                }
              />
            ))}
          </ScrollView>
        )}
        {recording && (
          <VoiceRecorder
            onDone={(a) => {
              setRecording(false);
              const err = attachmentError(draft.files, a.name, a.size ?? 0);
              if (err) return notify('Could not attach', err);
              edit({ files: [...draft.files, a] });
              toast('Voice clip attached');
            }}
            onCancel={() => setRecording(false)}
          />
        )}
        {find && (
          <View style={{ gap: 8, paddingVertical: 6 }}>
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
              <View style={{ flex: 1 }}>
                <Field placeholder="Find" value={find.q} autoFocus onChangeText={(q) => (setFind({ ...find, q }), editor.current?.find(q))} />
              </View>
              <T kind="footnote" color="muted">
                {find.q ? `${find.count} found` : ''}
              </T>
              <IconButton icon="close" label="Close find" onPress={() => (editor.current?.clearFind(), setFind(null))} />
            </View>
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
              <View style={{ flex: 1 }}>
                <Field placeholder="Replace with" value={find.r} onChangeText={(r) => setFind({ ...find, r })} />
              </View>
              <Press
                disabled={!find.q}
                onPress={() => editor.current?.find(find.q, find.r, false)}
                style={{
                  paddingHorizontal: 8,
                  minHeight: 44,
                  justifyContent: 'center',
                }}>
                <T kind="callout" color="accent" style={{ fontWeight: '600' }}>
                  Replace
                </T>
              </Press>
              <Press
                disabled={!find.q}
                onPress={() => editor.current?.find(find.q, find.r, true)}
                style={{
                  paddingHorizontal: 8,
                  minHeight: 44,
                  justifyContent: 'center',
                }}>
                <T kind="callout" color="accent" style={{ fontWeight: '600' }}>
                  All
                </T>
              </Press>
            </View>
          </View>
        )}
      </View>
      <View style={{ flex: 1 }}>
        <RichEditor
          ref={editor}
          initialHtml={draft.body}
          colors={colors}
          placeholder="Start writing…"
          onChange={(body) => edit({ body })}
          onState={setFmt}
          onSelection={setSelection}
          onFound={(count) => setFind((f) => (f ? { ...f, count } : f))}
        />
      </View>
      <View style={{ paddingBottom: Platform.OS === 'ios' ? 0 : insets.bottom }}>
        <EditorToolbar editor={editor} state={fmt} onFind={() => setFind({ q: '', r: '', count: 0 })} onDone={() => editor.current?.blur()} />
      </View>
    </KeyboardAvoidingView>
  );
}

function Chip({ icon, label, onPress }: { icon: 'link' | 'mic' | 'image' | 'paperclip' | 'board'; label: string; onPress: () => void }) {
  const t = useTheme();
  return (
    <Press
      onPress={onPress}
      aria-label={label}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        backgroundColor: t.surface,
        borderWidth: 0.5,
        borderColor: t.line,
        borderRadius: radius.pill,
        paddingHorizontal: 12,
        minHeight: 32,
        maxWidth: 220,
      }}>
      <Icon name={icon} size={14} color={t.accent} />
      <T kind="footnote" numberOfLines={1}>
        {label}
      </T>
    </Press>
  );
}
