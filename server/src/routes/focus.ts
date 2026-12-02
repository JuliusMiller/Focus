import { Router } from "express";
import { db, isId, transaction } from "../db.js";

export const focusRouter = Router()

// A break longer than this ends a focus session: going back to the task starts the clock at zero
const BREAK_LIMIT_MS = 30 * 60 * 1000;

interface Session {
    session_seconds: number;    // finished work in the task's current session (not the running entry)
    expires_at: string | null;  // when the session runs out if nobody resumes it (paused sessions only)
}

// The task's current session: its newest entries with no other task in between and no break
// over 30 minutes. Switching tasks or a long break starts a new session; midnight doesn't.
function sessionOf(taskId: number, now = new Date()): Session {
    const entries = db.prepare(`
        SELECT task_id, started_at, ended_at FROM time_entries ORDER BY started_at DESC
    `).iterate() as Iterable<{ task_id: number; started_at: string; ended_at: string | null }>;

    let edge = now.getTime();   // start of the newer entry (or now)
    let seconds = 0;
    let lastEnd: number | null = null;
    let running = false;
    for (const e of entries) {  // newest first; stops reading at the session's start
        if (e.task_id !== taskId) break;
        const end = e.ended_at ? Date.parse(e.ended_at) : edge;
        if (edge - end > BREAK_LIMIT_MS) break;
        if (e.ended_at) {
            seconds += (end - Date.parse(e.started_at)) / 1000;
            lastEnd ??= end;
        } else running = true;
        edge = Date.parse(e.started_at);
    }

    const session_seconds = Math.round(seconds);
    if (running || lastEnd === null) return { session_seconds, expires_at: null };
    return { session_seconds, expires_at: new Date(lastEnd + BREAK_LIMIT_MS).toISOString() };
}

// Finished seconds on a task, all time
function finishedSeconds(taskId: number): number {
    const row = db.prepare(`
        SELECT COALESCE(SUM(julianday(ended_at) - julianday(started_at)), 0) * 86400 AS secs
        FROM time_entries
        WHERE task_id = ? AND ended_at IS NOT NULL
        `).get(taskId) as { secs: number };
    return Math.round(row.secs);
}

focusRouter.get("/current", (req, res)=> {
    // Find running entry with task (only one with ended_at IS NULL)
    const current = db.prepare(`
        SELECT e.id AS entry_id, e.started_at, t.* 
        FROM time_entries e
        JOIN tasks t ON t.id = e.task_id
        WHERE e.ended_at IS NULL
    `).get() as { id: number; entry_id: number; started_at: string } | undefined;

    // Nothing running
    if (!current) {
        res.json(null);
        return;
    }
    // Send the task + entry info + finished total + finished part of the current session
    res.json({
        ...current,
        total_seconds: finishedSeconds(current.id),
        session_seconds: sessionOf(current.id).session_seconds,
    });
});

// GET /api/focus/session/12 → { total_seconds, session_seconds, expires_at } for a task
focusRouter.get("/session/:taskId", (req, res) => {
    const taskId = Number(req.params.taskId);
    res.json({ total_seconds: finishedSeconds(taskId), ...sessionOf(taskId) });
});

focusRouter.post("/start", (req, res) => {
    const { task_id } = req.body;

    //Validate
    const task = isId(task_id)
        ? db.prepare("SELECT * FROM tasks WHERE id = ?").get(task_id) as { status: string } | undefined
        : undefined;
    if (!task) {
        res.status(400).json({ error: "task does not exist" });
        return;
    }

    if (task.status === "done") { res.status(400).json({ error: "task is already done" }); return; }

    const now = new Date().toISOString();

    const running = db.prepare("SELECT * FROM time_entries WHERE ended_at IS NULL").get() as
        { task_id: number } | undefined;

    if (running && running.task_id === task_id) {
        res.json(running);
        return;
    }

    const entry = transaction(() => {
        db.prepare("UPDATE time_entries SET ended_at = ? WHERE ended_at IS NULL").run(now);
        return db
            .prepare("INSERT INTO time_entries (task_id, started_at) VALUES (?, ?) RETURNING *")
            .get(task_id, now);
    });

    res.status(201).json(entry);
});

focusRouter.post("/pause", (req, res) => {
    const now = new Date().toISOString();

    const result = db.prepare("UPDATE time_entries SET ended_at = ? WHERE ended_at IS NULL").run(now);

    if (result.changes === 0) {
        res.status(409).json({ error: "No timer is running" });
        return;
    }
    res.json({ ok: true});
})

focusRouter.post("/complete", (req, res) => {
    const { task_id } = req.body;

    const task = isId(task_id)
        ? db.prepare("SELECT * FROM tasks WHERE id = ?").get(task_id) as { status: string } | undefined
        : undefined;
    if (!task) {
        res.status(400).json({ error: "Task not found"});
        return;
    }

    if (task.status === "done") { res.status(400).json({ error: "task is already done" }); return; }

    const now = new Date().toISOString();

    const updated = transaction(() => {
        db.prepare("UPDATE time_entries SET ended_at = ? WHERE ended_at IS NULL AND task_id = ?")
        .run(now, task_id)
        return db.prepare("UPDATE tasks SET status = 'done', completed_at = ? WHERE id = ? RETURNING *")
        .get(now, task_id);
    })
    res.json(updated);
});