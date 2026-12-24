import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Check } from '@/components/check';
import { DateField } from '@/components/date-field';
import { Button, ChipStrip, Field, IconButton } from '@/components/forms';
import { confirmAction, toast } from '@/components/overlays';
import { Screen } from '@/components/screen';
import { Empty, SectionHeader, Separator, Surface, T } from '@/components/ui';
import { blankNote } from '@/domain/notes';
import { blankGoal, deleteGoal, GOAL_CATEGORIES, goalProgress, saveGoal, toggleMilestone } from '@/domain/planner';
import type { Goal } from '@/domain/types';
import { TaskRow, openTask } from '@/features/planner/task-row';
import { getWorkspace, update, useWorkspace } from '@/storage/store';
import { useTheme } from '@/theme/theme';

/** Goal detail and editor: progress from milestones + linked tasks, or a manual value. */
export default function GoalPage() {
  const t = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const w = useWorkspace((x) => x);
  const goal = w.goals.find((g) => g.id === id);
  const [editing, setEditing] = useState<Goal | null>(() => (goal ? null : blankGoal()));
  const [milestone, setMilestone] = useState('');
  const [error, setError] = useState<string | null>(null);

  if (editing) {
    const isNew = !getWorkspace().goals.some((g) => g.id === editing.id);
    const computed = editing.milestones.length > 0 || w.tasks.some((x) => x.goal === editing.id);
    return (
      <Screen title={isNew ? 'New goal' : 'Edit goal'} back tabBar={false}>
        <Surface style={{ padding: 16, gap: 14 }}>
          <Field label="Goal" value={editing.title} onChangeText={(title) => (setEditing({ ...editing, title }), setError(null))} autoFocus={isNew} error={error} />
          <Field label="Why it matters" value={editing.desc} onChangeText={(desc) => setEditing({ ...editing, desc })} multiline />
          <T kind="footnote" color="muted" style={{ fontWeight: '600', marginLeft: 4, marginBottom: -6 }}>
            Category
          </T>
          <ChipStrip value={editing.category ?? 'Personal'} options={GOAL_CATEGORIES} onChange={(category) => setEditing({ ...editing, category })} />
          <DateField label="Target date" value={editing.deadline ?? ''} optional onChange={(deadline) => setEditing({ ...editing, deadline })} />
          {!computed && (
            <View style={{ gap: 6 }}>
              <T kind="footnote" color="muted" style={{ fontWeight: '600', marginLeft: 4 }}>
                Progress: {editing.progress}%
              </T>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                {[0, 25, 50, 75, 100].map((p) => (
                  <Button key={p} kind={editing.progress === p ? 'primary' : 'secondary'} label={`${p}`} style={{ flex: 1, minHeight: 40, paddingHorizontal: 4 }} onPress={() => setEditing({ ...editing, progress: p })} />
                ))}
              </View>
            </View>
          )}
          <T kind="footnote" color="muted" style={{ fontWeight: '600', marginLeft: 4, marginBottom: -6 }}>
            Milestones
          </T>
          {editing.milestones.map((m, i) => (
            <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <T kind="body" style={{ flex: 1 }}>
                {m.title}
              </T>
              <IconButton icon="close" label={`Remove ${m.title}`} onPress={() => setEditing({ ...editing, milestones: editing.milestones.filter((_, j) => j !== i) })} />
            </View>
          ))}
          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-start' }}>
            <View style={{ flex: 1 }}>
              <Field placeholder="Add a milestone" value={milestone} onChangeText={setMilestone} onSubmitEditing={() => milestone.trim() && (setEditing({ ...editing, milestones: [...editing.milestones, { title: milestone.trim(), done: false }] }), setMilestone(''))} />
            </View>
            <Button kind="secondary" label="Add" disabled={!milestone.trim()} onPress={() => (setEditing({ ...editing, milestones: [...editing.milestones, { title: milestone.trim(), done: false }] }), setMilestone(''))} style={{ minHeight: 48 }} />
          </View>
          <Button
            label="Save goal"
            onPress={() => {
              const err = saveGoal(editing);
              if (err) return setError(err);
              setEditing(null);
              if (isNew) router.setParams({ id: editing.id });
            }}
          />
          <Button kind="secondary" label="Cancel" onPress={() => (goal ? setEditing(null) : router.back())} />
        </Surface>
      </Screen>
    );
  }
  if (!goal) return null;
  const gp = goalProgress(w, goal);
  return (
    <Screen title={goal.title} back tabBar={false} right={<IconButton icon="pencil" label="Edit goal" onPress={() => setEditing(goal)} />}>
      <Surface style={{ padding: 16, gap: 10 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <T kind="eyebrow" color="accent">
            {goal.category ?? 'Personal'}
          </T>
          <T kind="title2" color="accent">
            {gp.percent}%
          </T>
        </View>
        {goal.desc ? <T kind="body">{goal.desc}</T> : null}
        <View style={{ height: 8, backgroundColor: t.fill, borderRadius: 4, overflow: 'hidden' }}>
          <View style={{ width: `${gp.percent}%`, height: 8, backgroundColor: t.accent }} />
        </View>
        <T kind="footnote" color="muted">
          {gp.computed ? 'Progress from milestones and linked tasks' : 'Progress set manually'}
        </T>
      </Surface>
      <View>
        <SectionHeader title="Milestones" />
        <Surface>
          {goal.milestones.length === 0 && <Empty>Break the goal into milestones in Edit.</Empty>}
          {goal.milestones.map((m, i) => (
            <View key={i}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, minHeight: 52 }}>
                <Check done={m.done} label={`${m.done ? 'Reopen' : 'Complete'} ${m.title}`} onToggle={() => toggleMilestone(goal.id, i)} />
                <T kind="body" color={m.done ? 'muted' : 'text'} style={m.done && { textDecorationLine: 'line-through' }}>
                  {m.title}
                </T>
              </View>
              {i < goal.milestones.length - 1 && <Separator />}
            </View>
          ))}
        </Surface>
      </View>
      <View>
        <SectionHeader title="Linked tasks" action="Add linked task" onAction={() => openTask('new', { goal: goal.id, date: '' })} />
        <Surface>
          {gp.linked.length === 0 && <Empty>No tasks linked yet.</Empty>}
          {gp.linked.map((x, i) => (
            <View key={x.id}>
              <TaskRow task={x} showDate />
              {i < gp.linked.length - 1 && <Separator />}
            </View>
          ))}
        </Surface>
      </View>
      <Button
        kind="secondary"
        icon="note"
        label="Add vision note"
        onPress={async () => {
          const n = blankNote(getWorkspace(), { title: `Vision: ${goal.title}`, body: `<h2>Why this matters</h2><p>${goal.desc.replace(/</g, '&lt;')}</p><h2>What success looks like</h2><p><br></p>`, tags: 'goal' });
          await update((x) => void x.notes.unshift(n));
          router.push({ pathname: '/note/[id]', params: { id: n.id } });
        }}
      />
      <Button kind="destructive" label="Delete goal" onPress={() => confirmAction('Delete this goal?', 'Linked tasks are kept.', 'Delete', () => (deleteGoal(goal.id), toast('Goal deleted'), router.back()))} />
    </Screen>
  );
}
