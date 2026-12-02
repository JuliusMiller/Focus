import { Router } from "express";
import { db, isId, transaction } from "../db.js";
import { isDateKey } from "../dates.js";
import { deleteUntouchedCopies, type TaskRow } from "../planning.js";
import { parseRule, toApi, type RecurrenceRow } from "../recurrence.js";

export const recurrencesRouter = Router();

function findRule(id: number | string): RecurrenceRow | undefined {
    return db.prepare("SELECT * FROM recurrences WHERE id = ?").get(id) as RecurrenceRow | undefined;
}

// GET /api/recurrences → every repeating task (the "Recurring tasks" list)
recurrencesRouter.get("/", (req, res) => {
    const rows = db.prepare("SELECT * FROM recurrences ORDER BY title COLLATE NOCASE").all() as unknown as RecurrenceRow[];
    res.json(rows.map(toApi));
});

recurrencesRouter.get("/:id", (req, res) => {
    const row = findRule(req.params.id);
    if (!row) {
        res.status(404).json({ error: "Repeat rule not found" });
        return;
    }
    res.json(toApi(row));
});

// POST /api/recurrences
// Body: { task_id, every, unit, weekdays, start_date, end_type, end_date, end_count, pin }
// Makes an existing task repeat. The task itself stays and counts as the copy for its own day.
recurrencesRouter.post("/", (req, res) => {
    const taskId = req.body.task_id;
    const task = isId(taskId)
        ? db.prepare("SELECT * FROM tasks WHERE id = ?").get(taskId) as TaskRow | undefined
        : undefined;
    if (!task) {
        res.status(400).json({ error: "task does not exist" });
        return;
    }
    if (task.recurrence_id !== null) {
        res.status(400).json({ error: "task already repeats" });
        return;
    }
    const rule = parseRule(req.body);
    if (typeof rule === "string") {
        res.status(400).json({ error: rule });
        return;
    }

    const created = transaction(() => {
        const row = db.prepare(`
            INSERT INTO recurrences (title, notes, goal_id, every, unit, weekdays, start_date, end_type, end_date, end_count, pin)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING *`)
            .get(task.title, task.notes, task.goal_id, rule.every, rule.unit, rule.weekdays.join(",") || null,
                rule.start_date, rule.end_type, rule.end_date, rule.end_count, rule.pin) as unknown as RecurrenceRow;
        db.prepare("UPDATE tasks SET recurrence_id = ? WHERE id = ?").run(row.id, task.id);
        return row;
    });

    // The copies are created by the next sync (Home / Plan)
    res.status(201).json(toApi(created));
});

// PATCH /api/recurrences/5   Body: the rule fields + { today, keep_task_id? }
// Copies after today that nobody touched are removed; the next sync makes them again by the new rule.
recurrencesRouter.patch("/:id", (req, res) => {
    const existing = findRule(req.params.id);
    if (!existing) {
        res.status(404).json({ error: "Repeat rule not found" });
        return;
    }
    const { today, keep_task_id } = req.body;
    if (!isDateKey(today)) {
        res.status(400).json({ error: "today must be a date like 2026-11-30" });
        return;
    }
    const rule = parseRule({ ...toApi(existing), ...req.body });
    if (typeof rule === "string") {
        res.status(400).json({ error: rule });
        return;
    }

    transaction(() => {
        db.prepare(`
            UPDATE recurrences
            SET every = ?, unit = ?, weekdays = ?, start_date = ?, end_type = ?, end_date = ?, end_count = ?, pin = ?,
                generated_until = NULL
            WHERE id = ?`)
            .run(rule.every, rule.unit, rule.weekdays.join(",") || null, rule.start_date, rule.end_type,
                rule.end_date, rule.end_count, rule.pin, existing.id);
        deleteUntouchedCopies(existing.id, today, Number(keep_task_id) || 0, true);
    });

    res.json(toApi(findRule(existing.id)!));
});

// DELETE /api/recurrences/5?today=2026-11-30&keep_task_id=12 → the task stops repeating.
// Copies nobody touched go away (today's copy and keep_task_id stay); the rest become normal tasks.
recurrencesRouter.delete("/:id", (req, res) => {
    const existing = findRule(req.params.id);
    if (!existing) {
        res.status(404).json({ error: "Repeat rule not found" });
        return;
    }
    const today = req.query.today;
    if (!isDateKey(today)) {
        res.status(400).json({ error: "today must be a date like 2026-11-30" });
        return;
    }

    transaction(() => {
        deleteUntouchedCopies(existing.id, today, Number(req.query.keep_task_id) || 0, false);
        db.prepare("UPDATE tasks SET recurrence_id = NULL WHERE recurrence_id = ?").run(existing.id);
        db.prepare("DELETE FROM recurrences WHERE id = ?").run(existing.id);
    });

    res.status(204).end();
});
