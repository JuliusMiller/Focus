import type {
    CurrentFocus, FocusSession, Goal, GoalTotal, Placement, Recurrence, RepeatRule, Task, TaskStatus, TimeEntry, WeekEntry,
} from "./types";

async function request<T>(path: string, options?: RequestInit): Promise<T> {
    const res = await fetch(`/api${path}`, {
    headers: { "Content-Type": "application/json" },
    ...options,
    });
    if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error ?? `Request failed (${res.status})`);
    }
    if (res.status === 204) return undefined as T;

    return res.json();
}

// Options for a request with a JSON body
function send(method: string, body: unknown): RequestInit {
    return { method, body: JSON.stringify(body) };
}

// ?a=1&b=2 from the values that are set
function query(params: Record<string, string | number | undefined>): string {
    const pairs = Object.entries(params)
        .filter(([, value]) => value !== undefined)
        .map(([name, value]) => [name, String(value)]);
    return pairs.length > 0 ? `?${new URLSearchParams(pairs)}` : "";
}

export interface NewGoal {
    name: string;
    color: string;
    icon: string;
    description: string | null;
    weekly_target_minutes: number | null;
}

export interface NewTask {
    title: string;
    notes?: string;
    goal_id: number | null;
    planned_date: string;
    placement: Placement;
}

export const api = {
    // Goals
    getGoals: () => request<Goal[]>("/goals"),
    createGoal: (goal: NewGoal) => request<Goal>("/goals", send("POST", goal)),
    updateGoal: (id: number, changes: Partial<Goal>) =>
        request<Goal>(`/goals/${id}`, send("PATCH", changes)),
    deleteGoal: (id: number) => request<void>(`/goals/${id}`, { method: "DELETE" }),

    // Tasks
    getTasks: (filter: { status?: TaskStatus; from?: string; to?: string } = {}) =>
        request<Task[]>(`/tasks${query(filter)}`),
    createTask: (task: NewTask) => request<Task>("/tasks", send("POST", task)),
    updateTask: (id: number, changes: Partial<Task>) =>
        request<Task>(`/tasks/${id}`, send("PATCH", changes)),
    deleteTask: (id: number) => request<void>(`/tasks/${id}`, { method: "DELETE"}),
    getTaskEntries: (id: number) => request<TimeEntry[]>(`/tasks/${id}/entries`),
    // Moves unfinished tasks to today and creates repeating copies up to `until`
    syncTasks: (today: string, until: string) =>
        request<{ moved: number; created: number }>("/tasks/sync", send("POST", { today, until })),

    // Repeating tasks
    getRecurrences: () => request<Recurrence[]>("/recurrences"),
    getRecurrence: (id: number) => request<Recurrence>(`/recurrences/${id}`),
    createRecurrence: (taskId: number, rule: RepeatRule) =>
        request<Recurrence>("/recurrences", send("POST", { ...rule, task_id: taskId })),
    updateRecurrence: (id: number, rule: RepeatRule, today: string, keepTaskId?: number) =>
        request<Recurrence>(`/recurrences/${id}`, send("PATCH", { ...rule, today, keep_task_id: keepTaskId })),
    deleteRecurrence: (id: number, today: string, keepTaskId?: number) =>
        request<void>(`/recurrences/${id}${query({ today, keep_task_id: keepTaskId })}`, { method: "DELETE" }),

    // Focus timer
    getCurrent: () => request<CurrentFocus | null>("/focus/current"),
    getSession: (task_id: number) => request<FocusSession>(`/focus/session/${task_id}`),
    startFocus: (task_id: number) => request<TimeEntry>(`/focus/start`, send("POST", { task_id })),
    pauseFocus: () => request<void>(`/focus/pause`, { method: "POST", }),
    completeTask: (task_id: number) => request<Task>(`/focus/complete`, send("POST", { task_id })),

    // Stats
    getWeekEntries: (start: Date, end: Date) =>
        request<WeekEntry[]>(`/stats/week${query({ start: start.toISOString(), end: end.toISOString() })}`),
    getGoalTotals: () => request<GoalTotal[]>("/stats/totals"),
}
