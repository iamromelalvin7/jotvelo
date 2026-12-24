import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { DateField } from '@/components/date-field';
import { Button, ChipStrip, Field, IconButton } from '@/components/forms';
import { confirmAction, toast } from '@/components/overlays';
import { Press } from '@/components/press';
import { Screen } from '@/components/screen';
import { Empty, SectionHeader, Separator, Surface, T } from '@/components/ui';
import { formatDate } from '@/domain/dates';
import { blankProject, deleteProject, PROJECT_STATUSES, projectProgress, saveProject } from '@/domain/planner';
import { plain } from '@/domain/text';
import type { Project } from '@/domain/types';
import { TaskRow, openTask } from '@/features/planner/task-row';
import { getWorkspace, update, useWorkspace } from '@/storage/store';
import { blankNote } from '@/domain/notes';
import { useTheme } from '@/theme/theme';

/** Project detail: description, deadline, progress, linked tasks and notes; edit in place. */
export default function ProjectPage() {
  const t = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const w = useWorkspace((x) => x);
  const project = w.projects.find((p) => p.id === id);
  const [editing, setEditing] = useState<Project | null>(() => (project ? null : blankProject()));
  const [error, setError] = useState<string | null>(null);

  if (editing) {
    const isNew = !getWorkspace().projects.some((p) => p.id === editing.id);
    return (
      <Screen title={isNew ? 'New project' : 'Edit project'} back tabBar={false}>
        <Surface style={{ padding: 16, gap: 14 }}>
          <Field label="Name" value={editing.title} onChangeText={(title) => (setEditing({ ...editing, title }), setError(null))} autoFocus={isNew} error={error} />
          <Field label="Description" value={editing.desc} onChangeText={(desc) => setEditing({ ...editing, desc })} multiline />
          <DateField label="Deadline" value={editing.deadline} optional onChange={(deadline) => setEditing({ ...editing, deadline })} />
          <T kind="footnote" color="muted" style={{ fontWeight: '600', marginLeft: 4, marginBottom: -6 }}>
            Status
          </T>
          <ChipStrip value={editing.status} options={PROJECT_STATUSES} onChange={(status) => setEditing({ ...editing, status })} />
          <Button
            label="Save project"
            onPress={() => {
              const err = saveProject(editing);
              if (err) return setError(err);
              setEditing(null);
              if (isNew) router.setParams({ id: editing.id });
            }}
          />
          <Button kind="secondary" label="Cancel" onPress={() => (project ? setEditing(null) : router.back())} />
        </Surface>
      </Screen>
    );
  }
  if (!project) return null;
  const pr = projectProgress(w, project.id);
  return (
    <Screen
      title={project.title}
      back
      tabBar={false}
      right={<IconButton icon="pencil" label="Edit project" onPress={() => setEditing(project)} />}>
      <Surface style={{ padding: 16, gap: 10 }}>
        <T kind="eyebrow" color="accent">
          {project.status}
        </T>
        {project.desc ? <T kind="body">{project.desc}</T> : null}
        <View style={{ height: 8, backgroundColor: t.fill, borderRadius: 4, overflow: 'hidden' }}>
          <View style={{ width: `${pr.percent}%`, height: 8, backgroundColor: t.accent }} />
        </View>
        <T kind="footnote" color="muted">
          {pr.percent}% complete · {pr.done}/{pr.tasks.length} tasks{project.deadline ? ` · due ${formatDate(project.deadline, { month: 'long', day: 'numeric', year: 'numeric' })}` : ''}
        </T>
      </Surface>
      <View>
        <SectionHeader title="Tasks" action="New task" onAction={() => openTask('new', { project: project.id, date: '' })} />
        <Surface>
          {pr.tasks.length === 0 && <Empty>No tasks in this project yet.</Empty>}
          {pr.tasks.map((x, i) => (
            <View key={x.id}>
              <TaskRow task={x} showDate />
              {i < pr.tasks.length - 1 && <Separator />}
            </View>
          ))}
        </Surface>
      </View>
      <View>
        <SectionHeader
          title="Notes"
          action="New note"
          onAction={async () => {
            const n = blankNote(getWorkspace(), { title: `${project.title} notes`, project: project.id });
            await update((x) => void x.notes.unshift(n));
            router.push({ pathname: '/note/[id]', params: { id: n.id } });
          }}
        />
        <Surface>
          {pr.notes.length === 0 && <Empty>No notes linked yet.</Empty>}
          {pr.notes.map((n, i) => (
            <View key={n.id}>
              <Press role="button" aria-label={n.title} onPress={() => router.push({ pathname: '/note/[id]', params: { id: n.id } })} style={{ padding: 16, gap: 2 }}>
                <T kind="headline">{n.title || 'Untitled'}</T>
                <T kind="callout" color="muted" numberOfLines={1}>
                  {plain(n.body) || 'No text'}
                </T>
              </Press>
              {i < pr.notes.length - 1 && <Separator inset={16} />}
            </View>
          ))}
        </Surface>
      </View>
      <Button
        kind="destructive"
        label="Delete project"
        onPress={() =>
          confirmAction('Delete this project?', 'Its tasks and notes are kept; they are just unlinked.', 'Delete', () => {
            deleteProject(project.id);
            toast('Project deleted');
            router.back();
          })
        }
      />
    </Screen>
  );
}
