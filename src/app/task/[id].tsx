import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Check } from '@/components/check';
import { DateField } from '@/components/date-field';
import { Button, ChipStrip, Field, IconButton, Segmented, Toggle } from '@/components/forms';
import { confirmAction, toast } from '@/components/overlays';
import { closeSheet, Sheet } from '@/components/sheet';
import { T } from '@/components/ui';
import { blankTask, deleteTask, PRIORITIES, REPEATS, saveTask, STATUSES } from '@/domain/planner';
import type { Task } from '@/domain/types';
import { getWorkspace, useWorkspace } from '@/storage/store';

/** Task editor: every field from the prototype's task form. */
export default function TaskEditor() {
  const params = useLocalSearchParams<{ id: string; date?: string; project?: string; goal?: string }>();
  const projects = useWorkspace((w) => w.projects);
  const goals = useWorkspace((w) => w.goals);
  const existing = getWorkspace().tasks.find((x) => x.id === params.id);
  const [t, setT] = useState<Task>(() => existing ?? blankTask({ date: params.date === '' ? '' : params.date, project: params.project, goal: params.goal }));
  const [error, setError] = useState<string | null>(null);
  const [newSub, setNewSub] = useState('');
  const set = (patch: Partial<Task>) => (setT((x) => ({ ...x, ...patch })), setError(null));

  const save = () => {
    const subs = newSub.trim() ? [...t.subtasks, ...newSub.split('\n').map((s) => ({ title: s.trim(), done: false }))] : t.subtasks;
    const err = saveTask({ ...t, subtasks: subs });
    if (err) return setError(err);
    toast(existing ? 'Task updated' : 'Task added');
    closeSheet();
  };

  const projectOptions = ['None', ...projects.map((p) => p.id)];
  const goalOptions = ['None', ...goals.map((g) => g.id)];

  return (
    <Sheet title={existing ? 'Edit task' : 'New task'} scroll>
      <Field label="Title" placeholder="What needs doing?" value={t.title} onChangeText={(title) => set({ title })} autoFocus={!existing} error={error} />
      <Field label="Details" placeholder="Notes for this task" value={t.desc ?? ''} onChangeText={(desc) => set({ desc })} multiline style={{ minHeight: 72 }} />
      <DateField label="Date" value={t.date} optional onChange={(date) => set({ date })} />
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <View style={{ flex: 1 }}>
          <Field label="Start time" placeholder="09:30" value={t.time ?? ''} onChangeText={(time) => set({ time: time.replace(/[^\d:]/g, '').slice(0, 5) })} keyboardType="numbers-and-punctuation" maxLength={5} />
        </View>
        <View style={{ flex: 1 }}>
          <Field label="Duration (min)" value={String(t.duration ?? 30)} onChangeText={(v) => set({ duration: Number(v.replace(/\D/g, '')) || 0 })} keyboardType="number-pad" maxLength={4} />
        </View>
      </View>
      <Label>Repeat</Label>
      <Segmented value={t.repeat ?? 'Never'} options={REPEATS} onChange={(repeat) => set({ repeat })} />
      <Label>Priority</Label>
      <Segmented value={t.priority} options={PRIORITIES} onChange={(priority) => set({ priority })} />
      <Label>Status</Label>
      <Segmented value={t.status ?? 'To do'} options={STATUSES} onChange={(status) => set({ status, done: status === 'Done' })} />
      {projects.length > 0 && (
        <>
          <Label>Project</Label>
          <ChipStrip value={t.project ?? 'None'} options={projectOptions} labels={(id) => projects.find((p) => p.id === id)?.title ?? 'None'} onChange={(id) => set({ project: id === 'None' ? undefined : id })} />
        </>
      )}
      {goals.length > 0 && (
        <>
          <Label>Goal</Label>
          <ChipStrip value={t.goal ?? 'None'} options={goalOptions} labels={(id) => goals.find((g) => g.id === id)?.title ?? 'None'} onChange={(id) => set({ goal: id === 'None' ? undefined : id })} />
        </>
      )}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44 }}>
        <View style={{ flex: 1 }}>
          <T kind="body">Remind me</T>
          <T kind="footnote" color="muted">
            {t.time && t.date ? `At ${t.time} on the day` : 'Set a date and start time first'}
          </T>
        </View>
        <Toggle label="Remind me" value={!!t.reminder} onChange={(reminder) => set({ reminder })} />
      </View>
      <Label>Subtasks</Label>
      {t.subtasks.map((s, i) => (
        <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Check done={s.done} label={`${s.done ? 'Reopen' : 'Complete'} ${s.title}`} onToggle={() => set({ subtasks: t.subtasks.map((x, j) => (j === i ? { ...x, done: !x.done } : x)) })} />
          <T kind="body" style={{ flex: 1 }} color={s.done ? 'muted' : 'text'}>
            {s.title}
          </T>
          <IconButton icon="close" label={`Remove ${s.title}`} onPress={() => set({ subtasks: t.subtasks.filter((_, j) => j !== i) })} />
        </View>
      ))}
      <Field placeholder="Add subtasks, one per line" value={newSub} onChangeText={setNewSub} multiline style={{ minHeight: 60 }} />
      <Button label={existing ? 'Save' : 'Add task'} onPress={save} />
      {existing && (
        <Button
          kind="destructive"
          label="Delete task"
          onPress={() =>
            confirmAction('Delete this task?', t.title, 'Delete', () => {
              deleteTask(t.id);
              toast('Task deleted');
              closeSheet();
            })
          }
        />
      )}
    </Sheet>
  );
}

const Label = ({ children }: { children: string }) => (
  <T kind="footnote" color="muted" style={{ fontWeight: '600', marginLeft: 4, marginBottom: -6 }}>
    {children}
  </T>
);
