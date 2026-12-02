import { Router } from "express";
import { db, isId, transaction } from "../db.js";
import { addDays, isDateKey, localToday } from "../dates.js";
import { TASK_SELECT, getTask, insertTask, positionFor, syncTasks, type TaskRow } from "../planning.js";

export const tasksRouter = Router()

function goalExists(id: unknown): boolean {
    return isId(id) && db.prepare("SELECT 1 FROM goals WHERE id = ?").get(id) !== undefined;
}

// GET /api/tasks?status=open&from=2026-11-30&to=2026-12-06   (every filter is optional)
tasksRouter.get("/", (req, res) => {
    const { status, from, to } = req.query;

    if (status !== undefined && status !== "open" && status !== "done") {
        res.status(400).json({ error: "status must be 'open' or 'done'"});
        return;
    }
    if ((from !== undefined && !isDateKey(from)) || (to !== undefined && !isDateKey(to))) {
        res.status(400).json({ error: "from and to must be dates like 2026-11-30" });
        return;
    }

    // Build the WHERE part from the filters that were given
    const conditions: string[] = [];
    const params: string[] = [new Date().toISOString()];
    if (status !== undefined) { conditions.push("t.status = ?"); params.push(status); }
    if (from !== undefined) { conditions.push("t.planned_date >= ?"); params.push(from); }
    if (to !== undefined) { conditions.push("t.planned_date <= ?"); params.push(to); }
    const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

    const tasks = db.prepare(`${TASK_SELECT} ${where}
        GROUP BY t.id
        ORDER BY t.planned_date, t.position, t.id`).all(...params);

    res.json(tasks);
});

// Body: { title, notes?, goal_id?, planned_date?, placement? }   placement: "top" | "bottom" of that day
tasksRouter.post("/", (req, res) => {
    const { title, notes, goal_id, planned_date, placement } = req.body;

    if (typeof title !== "string" || title.trim() === "") {
        res.status(400).json( {error: "title is required"});
        return;
    }
    if (goal_id != null && !goalExists(goal_id)) {
        res.status(400).json({ error: "goal does not exist" });
        return;
    }
    if (planned_date != null && !isDateKey(planned_date)) {
        res.status(400).json({ error: "planned_date must be a date like 2026-11-30" });
        return;
    }
    if (placement !== undefined && placement !== "top" && placement !== "bottom") {
        res.status(400).json({ error: "placement must be 'top' or 'bottom'" });
        return;
    }

    const id = insertTask({
        title: title.trim(),
        notes: typeof notes === "string" && notes.trim() !== "" ? notes : null,
        goal_id: goal_id ?? null,
        planned_date: planned_date ?? localToday(),
        placement: placement ?? "bottom",
        recurrence_id: null,
    });
    res.status(201).json(getTask(id));
});

// Body: { today, until } → moves unfinished tasks from earlier days to today and
// creates the copies of repeating tasks up to `until`. Home and Plan call this when they open.
tasksRouter.post("/sync", (req, res) => {
    const { today, until } = req.body;
    if (!isDateKey(today) || !isDateKey(until)) {
        res.status(400).json({ error: "today and until must be dates like 2026-11-30" });
        return;
    }
    // At most about a year ahead
    const last = until < today ? today : until > addDays(today, 400) ? addDays(today, 400) : until;
    res.json(syncTasks(today, last));
});

// GET /api/tasks/5/entries → the timer runs logged on a task, newest first
tasksRouter.get("/:id/entries", (req, res) => {
    const entries = db.prepare(`
        SELECT id, task_id, started_at, ended_at FROM time_entries
        WHERE task_id = ? ORDER BY started_at DESC`).all(req.params.id);
    res.json(entries);
});

tasksRouter.patch("/:id", (req, res) => {
    const existing = db.prepare("SELECT * FROM tasks WHERE id = ?").get(req.params.id) as TaskRow | undefined;

    if (!existing) {
        res.status(404).json({error: "Task not found"});
        return;
    }

    const body = req.body;
    const title = body.title ?? existing.title;
    const notes = body.notes !== undefined ? body.notes : existing.notes;
    const status = body.status ?? existing.status;
    const goal_id = body.goal_id !== undefined ? body.goal_id : existing.goal_id;
    const planned_date = body.planned_date ?? existing.planned_date;

    if (typeof title !== "string" || title.trim() === "") {
        res.status(400).json({ error: "title can't be empty" });
        return;
    }
    if (notes !== null && typeof notes !== "string") {
        res.status(400).json({ error: "notes must be text or null" });
        return;
    }
    if (status !== "open" && status !== "done") {
        res.status(400).json({ error: "status must be 'open' or 'done'" });
        return;
    }
    if (goal_id != null && !goalExists(goal_id)) {
        res.status(400).json({ error: "goal does not exist" });
        return;
    }
    if (!isDateKey(planned_date)) {
        res.status(400).json({ error: "planned_date must be a date like 2026-11-30" });
        return;
    }
    if (body.position !== undefined && !(typeof body.position === "number" && Number.isFinite(body.position))) {
        res.status(400).json({ error: "position must be a number" });
        return;
    }

    // Moved to another day without a position → bottom of that day
    const movedDay = planned_date !== existing.planned_date;
    const position = body.position ?? (movedDay ? positionFor(planned_date, "bottom") : existing.position);

    const now = new Date().toISOString();
    const finishing = status === "done" && existing.status !== "done";
    const completed_at = status === "open" ? null : finishing ? now : existing.completed_at;

    transaction(() => {
        // A finished task can't keep a running timer
        if (finishing) {
            db.prepare("UPDATE time_entries SET ended_at = ? WHERE ended_at IS NULL AND task_id = ?").run(now, existing.id);
        }

        db.prepare(`
            UPDATE tasks SET title = ?, notes = ?, status = ?, goal_id = ?, planned_date = ?, position = ?, completed_at = ?
            WHERE id = ?`)
            .run(title.trim(), notes, status, goal_id, planned_date, position, completed_at, existing.id);

        // Renaming a repeating task (or changing its goal) also changes its later copies
        if (existing.recurrence_id !== null && (title.trim() !== existing.title || goal_id !== existing.goal_id)) {
            db.prepare("UPDATE recurrences SET title = ?, goal_id = ? WHERE id = ?")
                .run(title.trim(), goal_id, existing.recurrence_id);
            db.prepare(`
                UPDATE tasks SET title = ?, goal_id = ?
                WHERE recurrence_id = ? AND status = 'open' AND planned_date > ? AND id != ?`)
                .run(title.trim(), goal_id, existing.recurrence_id, existing.planned_date, existing.id);
        }
    });

    res.json(getTask(existing.id)); // Send by default 200
});

tasksRouter.delete("/:id", (req, res) => {
    const id = req.params.id

    const result = db
        .prepare("DELETE FROM tasks WHERE id = ?")
        .run(id)

    if (result.changes === 0) {
        res.status(404).json({ error: "Task not found"});
        return;
    }

    // 204 = Successfully deleted
    res.status(204).end();
})
