import { Router } from "express";
import { db } from "../db.js";

export const statsRouter = Router();


statsRouter.get("/week", (req, res) => {
    const { start, end } = req.query;
    if (typeof start !== "string" || typeof end !== "string" || Number.isNaN(Date.parse(start)) || Number.isNaN(Date.parse(end))) {
        res.status(400).json({ error: "start and end are required, as ISO times like 2026-11-30T00:00:00.000Z" });
        return;
    }

    // The database compares times as text, so both have to be in its format: 2026-11-30T00:00:00.000Z
    const from = new Date(start).toISOString();
    const to = new Date(end).toISOString();

    const now = new Date().toISOString();
    const entries = db.prepare(`
        SELECT e.id, e.task_id, e.started_at, COALESCE(e.ended_at, ?) AS ended_at,
                t.title, t.goal_id
        FROM time_entries e
        JOIN tasks t ON t.id = e.task_id
        WHERE e.started_at < ? AND COALESCE(e.ended_at, ?) > ?
        `).all(now, to, now, from);

    res.json(entries);
});

// GET /api/stats/totals → all-time focused seconds per goal (goal_id null = tasks without a goal)
statsRouter.get("/totals", (req, res) => {
    const totals = db.prepare(`
        SELECT t.goal_id,
            ROUND(SUM(julianday(COALESCE(e.ended_at, ?)) - julianday(e.started_at)) * 86400) AS seconds
        FROM time_entries e
        JOIN tasks t ON t.id = e.task_id
        GROUP BY t.goal_id
        `).all(new Date().toISOString());

    res.json(totals);
});
