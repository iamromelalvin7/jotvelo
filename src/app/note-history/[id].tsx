import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { confirmAction, toast } from '@/components/overlays';
import { Sheet } from '@/components/sheet';
import { Row } from '@/components/forms';
import { Empty, Separator, Surface, T } from '@/components/ui';
import { restoreVersion } from '@/domain/notes';
import { plain } from '@/domain/text';
import { useWorkspace } from '@/storage/store';

/** Up to 15 earlier versions, newest first; restoring keeps the current text as a version too. */
export default function NoteHistory() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const note = useWorkspace((w) => w.notes.find((n) => n.id === id));
  const versions = (note?.versions ?? []).map((v, i) => ({ v, i })).reverse();
  return (
    <Sheet title="Version history" scroll>
      <T kind="footnote" color="muted">
        A version is kept each time you start editing. The last 15 are saved.
      </T>
      <Surface>
        {versions.length === 0 && <Empty>No earlier versions yet.</Empty>}
        {versions.map(({ v, i }, k) => (
          <View key={i}>
            <Row
              icon="history"
              title={v.title || 'Untitled'}
              subtitle={`${new Date(v.date).toString() === 'Invalid Date' ? v.date : new Date(v.date).toLocaleString()} · ${plain(v.body).slice(0, 80) || 'Empty'}`}
              onPress={() =>
                confirmAction('Restore this version?', 'The current text will be kept in history.', 'Restore', async () => {
                  await restoreVersion(id, i);
                  toast('Version restored');
                  router.dismissAll();
                  router.push({ pathname: '/note/[id]', params: { id } });
                }, false)
              }
            />
            {k < versions.length - 1 && <Separator />}
          </View>
        ))}
      </Surface>
    </Sheet>
  );
}
