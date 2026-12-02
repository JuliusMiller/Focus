import { db, transaction } from "./db.js";
import { addDays } from "./dates.js";
import { occurrences, toApi, type RecurrenceRow } from "./recurrence.js";

export type Placement = "top" | "bottom";

export interface TaskRow {
    id: number;
    title: string;
    notes: string | null;
    goal_id: number | null;
    status: "open" | "done";
    planned_date: string;
    position: number;
    recurrence_id: number | null;
    created_at: string;
    completed_at: string | null;
}

// Every task the API sends: the row + the pin of its repeat rule + the seconds logged on it
// (a running timer counts up to now, which is the first `?`)
export const TASK_SELECT = `
    SELECT t.*, r.pin AS pin,
        ROUND(COALESCE(SUM(
            julianday(COALESCE(e.ended_at, ?)) - julianday(e.started_at)
        ), 0) * 86400) AS total_seconds
    FROM tasks t
    LEFT JOIN time_entries e ON e.task_id = t.id
    LEFT JOIN recurrences r ON r.id = t.recurrence_id`;

export function getTask(id: number | string) {
    return db.prepare(`${TASK_SELECT} WHERE t.id = ? GROUP BY t.id`).get(new Date().toISOString(), id);
}

// Position for a task at the top or the bottom of a day (smaller = higher up)
export function positionFor(day: string, placement: Placement): number {
    const row = db.prepare("SELECT MIN(position) AS low, MAX(position) AS high FROM tasks WHERE planned_date = ?")
        .get(day) as { low: number | null; high: number | null };
    if (placement === "top") return row.low === null ? 0 : row.low - 1;
    return row.high === null ? 0 : row.high + 1;
}

export interface NewTask {
    title: string;
    notes: string | null;
    goal_id: number | null;
    planned_date: string;
    placement: Placement;
    recurrence_id: number | null;
}

export function insertTask(task: NewTask): number {
    const row = db.prepare(`
        INSERT INTO tasks (title, notes, goal_id, planned_date, position, recurrence_id)
        VALUES (?, ?, ?, ?, ?, ?) RETURNING id`)
        .get(task.title, task.notes, task.goal_id, task.planned_date,
            positionFor(task.planned_date, task.placement), task.recurrence_id) as { id: number };
    return row.id;
}

// Runs when Home or Plan opens:
// 1. unfinished one-off tasks from earlier days move to the top of today
// 2. repeating tasks get their copies, from today up to `until`
export function syncTasks(today: string, until: string) {
    return transaction(() => ({
        moved: moveLateTasks(today),
        created: createRepeats(today, until),
    }));
}

function moveLateTasks(today: string): number {
    // Copies of repeating tasks stay on their day: otherwise a missed daily task would pile up
    const late = db.prepare(`
        SELECT id FROM tasks
        WHERE status = 'open' AND recurrence_id IS NULL AND planned_date < ?
        ORDER BY planned_date, position, id`).all(today) as { id: number }[];
    if (late.length === 0) return 0;

    // Above everything already planned for today, keeping their old order
    const { low } = db.prepare("SELECT MIN(position) AS low FROM tasks WHERE planned_date = ?")
        .get(today) as { low: number | null };
    const first = (low ?? 0) - late.length;
    const move = db.prepare("UPDATE tasks SET planned_date = ?, position = ? WHERE id = ?");
    late.forEach((task, i) => move.run(today, first + i, task.id));
    return late.length;
}

function createRepeats(today: string, until: string): number {
    const rules = db.prepare("SELECT * FROM recurrences").all() as unknown as RecurrenceRow[];
    const exists = db.prepare("SELECT 1 FROM tasks WHERE recurrence_id = ? AND planned_date = ?");
    const markDone = db.prepare("UPDATE recurrences SET generated_until = ? WHERE id = ?");
    let created = 0;

    for (const row of rules) {
        // Copies are only made from today on, and never twice for the same day: days up to
        // `generated_until` were handled already (a copy deleted there stays deleted)
        const from = row.generated_until !== null && row.generated_until >= today
            ? addDays(row.generated_until, 1)
            : today;
        if (from > until) continue;

        for (const day of occurrences(toApi(row), until)) {
            if (day < from || exists.get(row.id, day)) continue;
            insertTask({
                title: row.title,
                notes: row.notes,
                goal_id: row.goal_id,
                planned_date: day,
                placement: row.pin === "top" ? "top" : "bottom",
                recurrence_id: row.id,
            });
            created++;
        }
        markDone.run(until, row.id);
    }
    return created;
}

// Removes copies of a repeating task that are still open and have no logged time.
// `onlyAfter` = only copies after that day; otherwise all copies except today's.
export function deleteUntouchedCopies(recurrenceId: number, today: string, keepTaskId: number, onlyAfter: boolean) {
    db.prepare(`
        DELETE FROM tasks
        WHERE recurrence_id = ? AND status = 'open' AND id != ?
          AND ${onlyAfter ? "planned_date > ?" : "planned_date != ?"}
          AND NOT EXISTS (SELECT 1 FROM time_entries e WHERE e.task_id = tasks.id)`)
        .run(recurrenceId, keepTaskId, today);
}
