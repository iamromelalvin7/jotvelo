import { useState } from 'react';
import { View } from 'react-native';

import { Button, Field, IconButton, Row } from '@/components/forms';
import { confirmAction, notify, promptText } from '@/components/overlays';
import { Sheet } from '@/components/sheet';
import { Separator, Surface, T } from '@/components/ui';
import { addFolder, deleteFolder, PROTECTED_FOLDERS, renameFolder } from '@/domain/notes';
import { useWorkspace } from '@/storage/store';

/** Add, rename and remove folders. Removing a folder moves its notes to Personal. */
export default function Folders() {
  const folders = useWorkspace((w) => w.folders);
  const notes = useWorkspace((w) => w.notes);
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const add = () => {
    const err = addFolder(name);
    setError(err);
    if (!err) setName('');
  };
  return (
    <Sheet title="Folders" scroll>
      <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
        <View style={{ flex: 1 }}>
          <Field placeholder="New folder" value={name} onChangeText={(v) => (setName(v), setError(null))} onSubmitEditing={add} error={error} returnKeyType="done" />
        </View>
        <Button label="Add" onPress={add} disabled={!name.trim()} style={{ minHeight: 48 }} />
      </View>
      <Surface>
        {folders.map((f, i) => {
          const locked = PROTECTED_FOLDERS.includes(f);
          const count = notes.filter((x) => x.folder === f).length;
          return (
            <View key={f}>
              <Row
                icon="folder"
                title={f}
                subtitle={locked ? `Default folder · ${count} notes` : `${count} notes · tap to rename`}
                chevron={false}
                onPress={locked ? undefined : () => promptText('Rename folder', f, (v) => {
                  const err = renameFolder(f, v);
                  if (err) notify(err);
                })}
                right={
                  locked ? undefined : (
                    <IconButton
                      icon="trash"
                      label={`Remove ${f}`}
                      onPress={() => confirmAction(`Remove “${f}”?`, `${count} notes will move to Personal. No notes are deleted.`, 'Remove', () => deleteFolder(f))}
                    />
                  )
                }
              />
              {i < folders.length - 1 && <Separator />}
            </View>
          );
        })}
      </Surface>
      <T kind="footnote" color="muted">
        Inbox and Personal are always available. Folder names must be unique.
      </T>
    </Sheet>
  );
}
