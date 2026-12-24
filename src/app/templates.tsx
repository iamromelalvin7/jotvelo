import { router } from 'expo-router';
import { View } from 'react-native';

import { IconButton } from '@/components/forms';
import { Icon } from '@/components/icon';
import { confirmAction } from '@/components/overlays';
import { Press } from '@/components/press';
import { Sheet } from '@/components/sheet';
import { T } from '@/components/ui';
import { builtInTemplates, deleteCustomTemplate } from '@/domain/templates';
import { plain } from '@/domain/text';
import { useWorkspace } from '@/storage/store';
import { useTheme } from '@/theme/theme';
import { radius } from '@/theme/tokens';

/** Pick a template; the editor opens with its contents. Your own templates come first. */
export default function Templates() {
  const t = useTheme();
  const custom = useWorkspace((w) => w.customTemplates);
  const open = (params: { template?: string; custom?: string }) => router.replace({ pathname: '/note/[id]', params: { id: 'new', ...params } });
  const Tile = ({ name, body, onPress, onDelete }: { name: string; body: string; onPress: () => void; onDelete?: () => void }) => (
    <Press aria-label={`Template ${name}`} onPress={onPress} style={{ width: '48.5%', backgroundColor: t.bg, borderRadius: radius.lg, borderCurve: 'continuous', padding: 14, gap: 6, minHeight: 104 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Icon name="grid" size={18} color={t.accent} />
        {onDelete && <IconButton icon="trash" label={`Delete template ${name}`} onPress={onDelete} size={30} />}
      </View>
      <T kind="headline" numberOfLines={1}>
        {name}
      </T>
      <T kind="caption" color="muted" numberOfLines={2}>
        {plain(body).slice(0, 90)}
      </T>
    </Press>
  );
  return (
    <Sheet title="Templates" scroll>
      {custom.length > 0 && (
        <>
          <T kind="footnote" color="muted" style={{ fontWeight: '600' }}>
            YOUR TEMPLATES
          </T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'space-between' }}>
            {custom.map((c, i) => (
              <Tile key={c.name + i} name={c.name} body={c.body} onPress={() => open({ custom: String(i) })} onDelete={() => confirmAction('Delete template?', c.name, 'Delete', () => deleteCustomTemplate(i))} />
            ))}
          </View>
        </>
      )}
      <T kind="footnote" color="muted" style={{ fontWeight: '600' }}>
        BUILT IN
      </T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'space-between' }}>
        {builtInTemplates.map((b) => (
          <Tile key={b.name} name={b.name} body={b.body} onPress={() => open({ template: b.name })} />
        ))}
      </View>
    </Sheet>
  );
}
