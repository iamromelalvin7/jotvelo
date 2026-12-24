import type { RefObject } from 'react';
import { Platform, ScrollView, View } from 'react-native';

import { IconButton } from '@/components/forms';
import { Glass } from '@/components/glass';
import type { IconName } from '@/components/icon';
import { showActions, promptText, notify } from '@/components/overlays';
import { MAX_IMAGE_BYTES } from '@/domain/notes';
import { pickImage } from '@/lib/files';
import { useTheme } from '@/theme/theme';

import type { EditorCommand, EditorHandle, EditorState } from './bridge';

type Item = { icon: IconName; label: string; run: () => void; active?: boolean } | 'sep';

/** Floating Liquid Glass formatting bar. Every action is a single tap; headings open a menu. */
export function EditorToolbar({ editor, state, onFind, onDone }: { editor: RefObject<EditorHandle | null>; state: EditorState | null; onFind?: () => void; onDone?: () => void }) {
  const t = useTheme();
  const exec = (c: EditorCommand, a?: unknown) => () => editor.current?.exec(c, a);
  const addImage = async (source: 'library' | 'camera') => {
    try {
      const url = await pickImage(source);
      if (!url) return;
      if (url.length * 0.75 > MAX_IMAGE_BYTES) return notify('Image too large', 'Images can be up to 1.5 MB.');
      editor.current?.exec('image', url);
    } catch (e) {
      notify('Could not add image', e instanceof Error ? e.message : undefined);
    }
  };
  const imageMenu = () =>
    Platform.OS === 'web'
      ? addImage('library')
      : showActions('Add image', [
          { label: 'Photo library', onPress: () => addImage('library') },
          { label: 'Take photo', onPress: () => addImage('camera') },
        ]);
  const blockMenu = () =>
    showActions('Add block', [
      { label: 'Text', onPress: exec('paragraph') },
      { label: 'Heading', onPress: exec('h2') },
      { label: 'Bulleted list', onPress: exec('ul') },
      { label: 'Numbered list', onPress: exec('ol') },
      { label: 'Checklist', onPress: exec('checkbox') },
      { label: 'Quote', onPress: exec('quote') },
      { label: 'Table', onPress: exec('table') },
      { label: 'Collapsible section', onPress: exec('toggle') },
      { label: 'Code block', onPress: exec('code') },
      { label: 'Divider', onPress: exec('hr') },
      { label: 'Image', onPress: imageMenu },
      { label: 'Drawing', onPress: exec('draw') },
    ]);
  const items: Item[] = [
    { icon: 'plus', label: 'Add block', run: blockMenu },
    { icon: 'undo', label: 'Undo', run: exec('undo') },
    { icon: 'redo', label: 'Redo', run: exec('redo') },
    'sep',
    { icon: 'bold', label: 'Bold', run: exec('bold'), active: state?.bold },
    { icon: 'italic', label: 'Italic', run: exec('italic'), active: state?.italic },
    { icon: 'underline', label: 'Underline', run: exec('underline'), active: state?.underline },
    {
      icon: 'heading',
      label: 'Heading',
      active: /^H[1-3]$/.test(state?.block || ''),
      run: () =>
        showActions('Text style', [
          { label: 'Title', onPress: exec('h1') },
          { label: 'Heading', onPress: exec('h2') },
          { label: 'Subheading', onPress: exec('h3') },
        ]),
    },
    'sep',
    { icon: 'bullets', label: 'Bulleted list', run: exec('ul'), active: state?.list === 'UL' },
    { icon: 'numbers', label: 'Numbered list', run: exec('ol'), active: state?.list === 'OL' },
    { icon: 'checkbox', label: 'Checklist', run: exec('checkbox') },
    { icon: 'quote', label: 'Quote', run: exec('quote'), active: state?.block === 'BLOCKQUOTE' },
    { icon: 'code', label: 'Code block', run: exec('code'), active: state?.block === 'PRE' },
    'sep',
    { icon: 'table', label: 'Table', run: exec('table') },
    { icon: 'toggle', label: 'Toggle', run: exec('toggle') },
    { icon: 'divider', label: 'Divider', run: exec('hr') },
    { icon: 'image', label: 'Image', run: imageMenu },
    { icon: 'pencil', label: 'Draw', run: exec('draw') },
    {
      icon: 'link',
      label: 'Link',
      run: () =>
        promptText('Link address', 'https://', (url) => {
          if (!/^https?:\/\/\S+$/i.test(url.trim())) return notify('Enter an http or https link.');
          editor.current?.exec('link', { url: url.trim() });
        }),
    },
    'sep',
    { icon: 'arrowUp', label: 'Move block up', run: exec('moveUp') },
    { icon: 'arrowDown', label: 'Move block down', run: exec('moveDown') },
    ...(onFind ? [{ icon: 'search' as const, label: 'Find and replace', run: onFind }] : []),
  ];
  return (
    <View style={{ paddingHorizontal: 10, paddingBottom: 8 }}>
      <Glass style={{ borderRadius: 26, flexDirection: 'row', alignItems: 'center', overflow: 'hidden' }}>
        <ScrollView horizontal keyboardShouldPersistTaps="always" showsHorizontalScrollIndicator={false} contentContainerStyle={{ alignItems: 'center', paddingHorizontal: 6, paddingVertical: 5, gap: 2 }}>
          {items.map((it, i) =>
            it === 'sep' ? (
              <View key={'s' + i} style={{ width: 0.5, height: 22, backgroundColor: t.line, marginHorizontal: 4 }} />
            ) : (
              <IconButton key={it.label} icon={it.icon} label={it.label} active={it.active} onPress={it.run} size={40} />
            ),
          )}
        </ScrollView>
        {onDone && (
          <View style={{ borderLeftWidth: 0.5, borderColor: t.line, paddingHorizontal: 4 }}>
            <IconButton icon="keyboardDown" label="Hide keyboard" onPress={onDone} size={40} />
          </View>
        )}
      </Glass>
    </View>
  );
}
