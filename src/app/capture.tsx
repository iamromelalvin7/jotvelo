import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { Button, Field, Segmented } from '@/components/forms';
import { toast } from '@/components/overlays';
import { closeSheet, Sheet } from '@/components/sheet';
import { T } from '@/components/ui';
import { quickCapture, saveWebLink } from '@/domain/notes';

type Mode = 'note' | 'task' | 'link';

/** Quick capture: a note into Inbox, an unscheduled task, or a web link. */
export default function Capture() {
  const params = useLocalSearchParams<{ mode?: Mode }>();
  const [mode, setMode] = useState<Mode>(params.mode === 'link' || params.mode === 'task' ? params.mode : 'note');
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const [details, setDetails] = useState('');
  const [error, setError] = useState<string | null>(null);

  const submit = () => {
    const err = mode === 'link' ? saveWebLink(url, title, details) : quickCapture(mode, title, details);
    if (err) return setError(err);
    toast(mode === 'task' ? 'Task added — no date yet' : mode === 'link' ? 'Link saved to Inbox' : 'Saved to Inbox');
    closeSheet();
  };

  return (
    <Sheet title="Quick capture">
      <Segmented value={mode} options={['note', 'task', 'link'] as const} labels={{ note: 'Note', task: 'Task', link: 'Web link' }} onChange={(m) => (setMode(m), setError(null))} />
      {mode === 'link' && <Field label="Link" placeholder="https://" value={url} onChangeText={(v) => (setUrl(v), setError(null))} autoCapitalize="none" autoCorrect={false} keyboardType="url" autoFocus error={error} />}
      <Field
        label={mode === 'link' ? 'Title (optional)' : 'Title'}
        placeholder={mode === 'task' ? 'What needs doing?' : 'What’s on your mind?'}
        value={title}
        onChangeText={(v) => (setTitle(v), setError(null))}
        autoFocus={mode !== 'link'}
        error={mode === 'link' ? null : error}
        returnKeyType="next"
      />
      <Field label={mode === 'link' ? 'Excerpt (optional)' : 'Details (optional)'} placeholder="Add more…" value={details} onChangeText={setDetails} multiline />
      <T kind="footnote" color="muted">
        {mode === 'task' ? 'Tasks without a date appear under Unscheduled in Planner.' : 'Saved to your Inbox folder.'}
      </T>
      <Button label="Save" onPress={submit} />
    </Sheet>
  );
}
