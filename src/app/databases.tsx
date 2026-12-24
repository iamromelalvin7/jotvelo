import { router } from 'expo-router';
import { View } from 'react-native';

import { Button } from '@/components/forms';
import { Icon } from '@/components/icon';
import { promptText } from '@/components/overlays';
import { Press } from '@/components/press';
import { Screen } from '@/components/screen';
import { Empty, Separator, Surface, T } from '@/components/ui';
import { createDatabase } from '@/domain/databases';
import { update, useWorkspace } from '@/storage/store';
import { useTheme } from '@/theme/theme';

/** Structured databases: tables with typed properties, saved views and relations. */
export default function Databases() {
  const t = useTheme();
  const dbs = useWorkspace((w) => w.databases);
  const create = () =>
    promptText('Name the database', '', async (title) => {
      let id = '';
      await update((w) => void (id = createDatabase(w, title)));
      router.push({ pathname: '/database/[id]', params: { id } });
    });
  return (
    <Screen title="Databases" back tabBar={false}>
      <T kind="callout" color="muted">
        Tables with typed columns, saved filtered views, and links to your notes, tasks and projects.
      </T>
      <Button label="New database" icon="plus" onPress={create} />
      {dbs.length ? (
        <Surface>
          {dbs.map((d, i) => (
            <View key={d.id}>
              {i > 0 && <Separator inset={16} />}
              <Press accessibilityRole="button" accessibilityLabel={d.title} onPress={() => router.push({ pathname: '/database/[id]', params: { id: d.id } })} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16 }}>
                <Icon name="table" size={22} color={t.accent} />
                <View style={{ flex: 1, gap: 2 }}>
                  <T kind="headline">{d.title}</T>
                  <T kind="footnote" color="muted">
                    {d.rows.length} row{d.rows.length === 1 ? '' : 's'} · {d.properties.length} properties · {d.views.length} view{d.views.length === 1 ? '' : 's'}
                  </T>
                </View>
                <Icon name="chevronRight" size={16} color={t.textMuted} />
              </Press>
            </View>
          ))}
        </Surface>
      ) : (
        <Empty>No databases yet. A reading list, a content calendar or a client tracker are good first ones.</Empty>
      )}
    </Screen>
  );
}
