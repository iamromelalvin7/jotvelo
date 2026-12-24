import { router } from "expo-router";
import { useMemo, useState } from "react";
import { View } from "react-native";

import { MonthCalendar } from "@/components/calendar";
import { ChipStrip, IconButton, Segmented } from "@/components/forms";
import { notify } from "@/components/overlays";
import { Press } from "@/components/press";
import { Screen } from "@/components/screen";
import { Empty, SectionHeader, Separator, Surface, T } from "@/components/ui";
import { weekDays, WEEKDAY_LETTERS } from "@/domain/calendar";
import {
  addDays,
  addMonthClamped,
  formatDate,
  todayLocal,
} from "@/domain/dates";
import {
  goalProgress,
  projectProgress,
  taskBuckets,
  tasksOn,
  tasksToIcs,
  weekSummary,
  yearCounts,
} from "@/domain/planner";
import type { Task, Workspace } from "@/domain/types";
import { exportFile } from "@/lib/files";
import { useWorkspace } from "@/storage/store";
import { useTheme } from "@/theme/theme";
import { radius } from "@/theme/tokens";

import { openTask, TaskRow } from "./task-row";

type Tab = "schedule" | "projects" | "goals";
type View_ = "Day" | "Week" | "Month" | "Year";

export function PlannerScreen() {
  const w = useWorkspace((x) => x);
  const [tab, setTab] = useState<Tab>("schedule");
  const today = todayLocal();
  const [date, setDate] = useState(today);
  const [view, setView] = useState<View_>("Day");

  const add = () =>
    tab === "schedule"
      ? openTask("new", { date })
      : tab === "projects"
        ? router.push({ pathname: "/project/[id]", params: { id: "new" } })
        : router.push({ pathname: "/goal/[id]", params: { id: "new" } });

  return (
    <Screen
      title="Planner"
      right={
        <View style={{ flexDirection: "row" }}>
          {tab === "schedule" && (
            <IconButton
              icon="share"
              label="Export calendar"
              onPress={() => {
                const dated = w.tasks.filter((t) => t.date);
                if (!dated.length)
                  return notify(
                    "Nothing to export",
                    "Add a task with a date first.",
                  );
                exportFile(
                  "jotvelo-tasks.ics",
                  tasksToIcs(dated),
                  "text/calendar",
                ).catch((e) =>
                  notify("Export failed", String(e?.message ?? e)),
                );
              }}
            />
          )}
          <IconButton
            icon="plus"
            label={
              tab === "schedule"
                ? "New task"
                : tab === "projects"
                  ? "New project"
                  : "New goal"
            }
            onPress={add}
          />
        </View>
      }
    >
      <Segmented
        value={tab}
        options={["schedule", "projects", "goals"] as const}
        labels={{ schedule: "Schedule", projects: "Projects", goals: "Goals" }}
        onChange={setTab}
      />
      {tab === "schedule" && (
        <Schedule
          w={w}
          date={date}
          setDate={setDate}
          view={view}
          setView={setView}
          today={today}
        />
      )}
      {tab === "projects" && <Projects w={w} />}
      {tab === "goals" && <Goals w={w} />}
    </Screen>
  );
}

function Summary({ w, today }: { w: Workspace; today: string }) {
  const t = useTheme();
  const days = weekSummary(w, today);
  const total = days.reduce((a, d) => a + d.total, 0);
  const done = days.reduce((a, d) => a + d.done, 0);
  return (
    <Surface style={{ padding: 16, gap: 12 }}>
      <View
        style={{
          flexDirection: "row",
          justifyContent: "space-between",
          alignItems: "baseline",
        }}
      >
        <T kind="headline">Last 7 days</T>
        <T kind="footnote" color="muted">
          {done} of {total} done
        </T>
      </View>
      <View
        style={{
          flexDirection: "row",
          alignItems: "flex-end",
          gap: 8,
          height: 56,
        }}
        aria-label={`Completed ${done} of ${total} tasks in the last 7 days`}
      >
        {days.map((d) => {
          const h = d.total ? Math.max(6, (d.done / d.total) * 44) : 4;
          return (
            <View
              key={d.date}
              style={{ flex: 1, alignItems: "center", gap: 4 }}
            >
              <View
                style={{
                  width: "100%",
                  height: 44,
                  justifyContent: "flex-end",
                  backgroundColor: t.fill,
                  borderRadius: 6,
                  overflow: "hidden",
                }}
              >
                <View
                  style={{
                    height: h,
                    backgroundColor: d.total ? t.accent : "transparent",
                    borderRadius: 6,
                  }}
                />
              </View>
              <T
                kind="caption"
                color={d.date === today ? "accent" : "muted"}
                style={{ fontWeight: d.date === today ? "700" : "400" }}
              >
                {
                  WEEKDAY_LETTERS[
                    (new Date(d.date + "T12:00").getDay() + 6) % 7
                  ]
                }
              </T>
            </View>
          );
        })}
      </View>
    </Surface>
  );
}

function TaskList({
  tasks,
  empty,
  showDate,
  w,
}: {
  tasks: Task[];
  empty?: string;
  showDate?: boolean;
  w: Workspace;
}) {
  return (
    <Surface>
      {tasks.length === 0 && empty && <Empty>{empty}</Empty>}
      {tasks.map((x, i) => (
        <View key={x.id}>
          <TaskRow
            task={x}
            showDate={showDate}
            project={w.projects.find((p) => p.id === x.project)?.title}
          />
          {i < tasks.length - 1 && <Separator inset={54} />}
        </View>
      ))}
    </Surface>
  );
}

function Schedule({
  w,
  date,
  setDate,
  view,
  setView,
  today,
}: {
  w: Workspace;
  date: string;
  setDate: (d: string) => void;
  view: View_;
  setView: (v: View_) => void;
  today: string;
}) {
  const t = useTheme();
  const buckets = useMemo(() => taskBuckets(w, today), [w, today]);
  const step = (dir: number) =>
    setDate(
      view === "Day"
        ? addDays(date, dir)
        : view === "Week"
          ? addDays(date, dir * 7)
          : view === "Month"
            ? dir > 0
              ? addMonthClamped(date)
              : shiftBack(date)
            : `${Number(date.slice(0, 4)) + dir}${date.slice(4)}`,
    );
  const label =
    view === "Day"
      ? formatDate(date, { weekday: "long", month: "long", day: "numeric" })
      : view === "Week"
        ? `Week of ${formatDate(weekDays(date)[0], { month: "short", day: "numeric" })}`
        : view === "Month"
          ? formatDate(date, { month: "long", year: "numeric" })
          : date.slice(0, 4);
  const counts = useMemo(() => {
    const m = new Map<string, number>();
    for (const x of w.tasks)
      if (x.date && !x.done) m.set(x.date, (m.get(x.date) ?? 0) + 1);
    return m;
  }, [w.tasks]);

  return (
    <>
      <Summary w={w} today={today} />
      <ChipStrip
        value={view}
        options={["Day", "Week", "Month", "Year"] as const}
        onChange={setView}
      />
      {view !== "Month" && (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
          <IconButton
            icon="chevronLeft"
            label={`Previous ${view.toLowerCase()}`}
            onPress={() => step(-1)}
          />
          <T
            kind="headline"
            style={{ flex: 1, textAlign: "center" }}
            numberOfLines={1}
          >
            {label}
          </T>
          <IconButton
            icon="chevronRight"
            label={`Next ${view.toLowerCase()}`}
            onPress={() => step(1)}
          />
          <Press
            onPress={() => setDate(today)}
            style={{
              paddingHorizontal: 10,
              minHeight: 36,
              justifyContent: "center",
              borderRadius: radius.pill,
              backgroundColor: t.soft,
            }}
          >
            <T kind="footnote" color="accent" style={{ fontWeight: "700" }}>
              Today
            </T>
          </Press>
        </View>
      )}

      {view === "Day" && (
        <>
          <View style={{ flexDirection: "row", gap: 6 }}>
            {weekDays(date).map((d, i) => {
              const on = d === date;
              return (
                <Press
                  key={d}
                  role="button"
                  aria-label={formatDate(d, {
                    weekday: "long",
                    month: "long",
                    day: "numeric",
                  })}
                  aria-selected={on}
                  haptic="selection"
                  onPress={() => setDate(d)}
                  style={{
                    flex: 1,
                    alignItems: "center",
                    paddingVertical: 8,
                    borderRadius: radius.md,
                    backgroundColor: on ? t.primary : t.surface,
                    gap: 2,
                  }}
                >
                  <T kind="caption" color={on ? t.onPrimary : "muted"}>
                    {WEEKDAY_LETTERS[i]}
                  </T>
                  <T
                    kind="headline"
                    color={on ? t.onPrimary : d === today ? "accent" : "text"}
                  >
                    {String(Number(d.slice(8)))}
                  </T>
                  <View
                    style={{
                      width: 5,
                      height: 5,
                      borderRadius: 3,
                      backgroundColor: counts.get(d)
                        ? on
                          ? t.onPrimary
                          : t.accent
                        : "transparent",
                    }}
                  />
                </Press>
              );
            })}
          </View>
          <TaskList
            w={w}
            tasks={tasksOn(w, date)}
            empty="Nothing planned. Tap + to add a task."
          />
          {date === today && buckets.overdue.length > 0 && (
            <View>
              <SectionHeader title="Overdue" />
              <TaskList w={w} tasks={buckets.overdue} showDate />
            </View>
          )}
          <View>
            <SectionHeader title="Unscheduled" />
            <TaskList
              w={w}
              tasks={buckets.unscheduled}
              empty="Tasks without a date appear here."
            />
          </View>
          {buckets.upcoming.length > 0 && (
            <View>
              <SectionHeader title="Upcoming" />
              <TaskList w={w} tasks={buckets.upcoming} showDate />
            </View>
          )}
        </>
      )}

      {view === "Week" &&
        weekDays(date).map((d) => {
          const ts = tasksOn(w, d);
          return (
            <View key={d} style={{ gap: 8 }}>
              <T
                kind="footnote"
                color={d === today ? "accent" : "muted"}
                style={{ fontWeight: "700", marginLeft: 4 }}
              >
                {formatDate(d, {
                  weekday: "long",
                  month: "short",
                  day: "numeric",
                }).toUpperCase()}
              </T>
              {ts.length ? <TaskList w={w} tasks={ts} /> : null}
            </View>
          );
        })}

      {view === "Month" && (
        <>
          <Surface style={{ padding: 12 }}>
            <MonthCalendar
              key={date.slice(0, 7)}
              selected={date}
              initial={date}
              onSelect={setDate}
              marks={(d) => counts.get(d) ?? 0}
            />
          </Surface>
          <TaskList
            w={w}
            tasks={tasksOn(w, date)}
            empty={`Nothing on ${formatDate(date, { month: "short", day: "numeric" })}.`}
          />
        </>
      )}

      {view === "Year" && (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
          {yearCounts(w, Number(date.slice(0, 4))).map((n, m) => {
            const first = `${date.slice(0, 4)}-${String(m + 1).padStart(2, "0")}-01`;
            return (
              <Press
                key={m}
                aria-label={`${formatDate(first, { month: "long" })}: ${n} tasks`}
                onPress={() => (setDate(first), setView("Month"))}
                style={{
                  width: "31.5%",
                  backgroundColor: t.surface,
                  borderRadius: radius.lg,
                  padding: 14,
                  gap: 4,
                }}
              >
                <T kind="headline">{formatDate(first, { month: "short" })}</T>
                <T kind="caption" color="muted">
                  {n} {n === 1 ? "task" : "tasks"}
                </T>
              </Press>
            );
          })}
        </View>
      )}
    </>
  );
}

function shiftBack(date: string) {
  const y = Number(date.slice(0, 4));
  const m = Number(date.slice(5, 7)) - 1;
  const prev = new Date(y, m - 1, 1, 12);
  const last = new Date(prev.getFullYear(), prev.getMonth() + 1, 0).getDate();
  const day = Math.min(Number(date.slice(8)), last);
  return `${prev.getFullYear()}-${String(prev.getMonth() + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function Bar({ percent }: { percent: number }) {
  const t = useTheme();
  return (
    <View
      style={{
        height: 6,
        backgroundColor: t.fill,
        borderRadius: 3,
        overflow: "hidden",
      }}
      aria-label={`${percent}% complete`}
    >
      <View
        style={{
          width: `${percent}%`,
          height: 6,
          backgroundColor: t.accent,
          borderRadius: 3,
        }}
      />
    </View>
  );
}

function Projects({ w }: { w: Workspace }) {
  return (
    <View style={{ gap: 12 }}>
      {w.projects.length === 0 && (
        <Surface>
          <Empty>No projects yet. Tap + to start one.</Empty>
        </Surface>
      )}
      {w.projects.map((p) => {
        const pr = projectProgress(w, p.id);
        return (
          <Press
            key={p.id}
            role="button"
            aria-label={p.title}
            onPress={() =>
              router.push({ pathname: "/project/[id]", params: { id: p.id } })
            }
          >
            <Surface style={{ padding: 16, gap: 8 }}>
              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                  gap: 8,
                }}
              >
                <T kind="headline" numberOfLines={1} style={{ flex: 1 }}>
                  {p.title}
                </T>
                <T kind="caption" color="accent" style={{ fontWeight: "700" }}>
                  {p.status.toUpperCase()}
                </T>
              </View>
              {p.desc ? (
                <T kind="callout" color="muted" numberOfLines={2}>
                  {p.desc}
                </T>
              ) : null}
              <Bar percent={pr.percent} />
              <T kind="caption" color="muted">
                {pr.percent}% · {pr.done}/{pr.tasks.length} tasks ·{" "}
                {pr.notes.length} notes
                {p.deadline
                  ? ` · due ${formatDate(p.deadline, { month: "short", day: "numeric" })}`
                  : ""}
              </T>
            </Surface>
          </Press>
        );
      })}
    </View>
  );
}

function Goals({ w }: { w: Workspace }) {
  return (
    <View style={{ gap: 12 }}>
      {w.goals.length === 0 && (
        <Surface>
          <Empty>No goals yet. Tap + to set one.</Empty>
        </Surface>
      )}
      {w.goals.map((g) => {
        const gp = goalProgress(w, g);
        return (
          <Press
            key={g.id}
            role="button"
            aria-label={g.title}
            onPress={() =>
              router.push({ pathname: "/goal/[id]", params: { id: g.id } })
            }
          >
            <Surface style={{ padding: 16, gap: 8 }}>
              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                  gap: 8,
                }}
              >
                <T kind="headline" numberOfLines={1} style={{ flex: 1 }}>
                  {g.title}
                </T>
                <T kind="headline" color="accent">
                  {gp.percent}%
                </T>
              </View>
              {g.desc ? (
                <T kind="callout" color="muted" numberOfLines={2}>
                  {g.desc}
                </T>
              ) : null}
              <Bar percent={gp.percent} />
              <T kind="caption" color="muted">
                {[
                  g.category,
                  g.milestones.length
                    ? `${g.milestones.filter((m) => m.done).length}/${g.milestones.length} milestones`
                    : null,
                  gp.linked.length ? `${gp.linked.length} tasks` : null,
                  g.deadline
                    ? `target ${formatDate(g.deadline, { month: "short", day: "numeric", year: "numeric" })}`
                    : null,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </T>
            </Surface>
          </Press>
        );
      })}
    </View>
  );
}
