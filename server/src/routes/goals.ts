import { Router } from "express";
import { db } from "../db.js";

export const goalsRouter = Router();

const DEFAULT_COLOR = "#338ced";
const DEFAULT_ICON = "target";

interface GoalRow {
    id: number;
    name: string;
    color: string;
    icon: string;
    description: string | null;
    weekly_target_minutes: number | null;
    status: "active" | "completed";
    completed_at: string | null;
}

// A colour like "#338ced"
function isColor(value: unknown): value is string {
    return typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value);
}

// The icons a goal can have (the same list as client/src/goalIcons.ts). No emoji.
const ICONS = [
    "target", "briefcase", "code", "book", "languages", "dumbbell", "run", "heart",
    "music", "palette", "video", "leaf", "rocket", "flame", "trophy", "sparkles",
];

function isIcon(value: unknown): value is string {
    return typeof value === "string" && ICONS.includes(value);
}

// A weekly target is null (no target) or a whole number of minutes above 0
function isTarget(value: unknown): value is number | null {
    return value === null || (typeof value === "number" && Number.isInteger(value) && value > 0);
}

// Empty text → null, so "no description" is always stored the same way
function textOrNull(value: unknown): string | null {
    return typeof value === "string" && value.trim() !== "" ? value : null;
}

// GET /api/goals -> list all goals
goalsRouter.get("/", (req, res) => {
    const goals = db.prepare("SELECT * FROM goals ORDER BY created_at").all();
    res.json(goals);
});

// POST /api/goals body: { "name": "Get a job", "color": "#338ced", "icon": "rocket", "description": "...", "weekly_target_minutes": 300 }
goalsRouter.post("/", (req, res) => {
    const { name, color, icon, description, weekly_target_minutes } = req.body;

    // Validate: never trust what the client sends
    if (typeof name !== "string" || name.trim() === "") {
        res.status(400).json({ error: "name is required"});
        return;
    }
    if (color !== undefined && !isColor(color)) {
        res.status(400).json({ error: "color must look like #338ced" });
        return;
    }
    if (icon !== undefined && !isIcon(icon)) {
        res.status(400).json({ error: `icon must be one of: ${ICONS.join(", ")}` });
        return;
    }
    if (weekly_target_minutes !== undefined && !isTarget(weekly_target_minutes)) {
        res.status(400).json({ error: "weekly_target_minutes must be a whole number above 0, or null" });
        return;
    }

    // RETURNING * gives back new row
    const goal = db
        .prepare(`
            INSERT INTO goals (name, color, icon, description, weekly_target_minutes)
            VALUES (?, ?, ?, ?, ?) RETURNING *`)
        .get(name.trim(), color ?? DEFAULT_COLOR, icon ?? DEFAULT_ICON, textOrNull(description), weekly_target_minutes ?? null);
    // 201 = created
    res.status(201).json(goal);
});

// PATCH /api/goals/2 body: any of { name, color, icon, description, weekly_target_minutes, status }
goalsRouter.patch("/:id", (req, res) => {
    const existing = db.prepare("SELECT * FROM goals WHERE id = ?").get(req.params.id) as GoalRow | undefined;

    if (!existing) {
        res.status(404).json({ error: "Goal does not exist"});
        return;
    }

    const body = req.body;
    const name = body.name ?? existing.name;
    const color = body.color ?? existing.color;
    const icon = body.icon ?? existing.icon;
    const description = body.description !== undefined ? textOrNull(body.description) : existing.description;
    const weekly_target_minutes = body.weekly_target_minutes !== undefined ? body.weekly_target_minutes : existing.weekly_target_minutes;
    const status = body.status ?? existing.status;

    if (typeof name !== "string" || name.trim() === "") {
        res.status(400).json({ error: "name can't be empty" });
        return;
    }
    if (!isColor(color)) {
        res.status(400).json({ error: "color must look like #338ced" });
        return;
    }
    if (!isIcon(icon)) {
        res.status(400).json({ error: `icon must be one of: ${ICONS.join(", ")}` });
        return;
    }
    if (!isTarget(weekly_target_minutes)) {
        res.status(400).json({ error: "weekly_target_minutes must be a whole number above 0, or null" });
        return;
    }
    if (status !== "active" && status !== "completed") {
        res.status(400).json({ error: "status must be 'active' or 'completed'" });
        return;
    }

    // completed_at follows the status: set when the goal gets completed, cleared when it's reopened
    const completed_at = status === "completed" ? (existing.completed_at ?? new Date().toISOString()) : null;

    const goal = db
        .prepare(`
            UPDATE goals SET name = ?, color = ?, icon = ?, description = ?, weekly_target_minutes = ?, status = ?, completed_at = ?
            WHERE id = ? RETURNING *`)
        .get(name.trim(), color, icon, description, weekly_target_minutes, status, completed_at, existing.id);

    res.json(goal);
})

// DELETE /api/goals/2 → the goal's tasks stay, they just lose their goal (ON DELETE SET NULL)
goalsRouter.delete("/:id", (req, res) => {
    const result = db.prepare("DELETE FROM goals WHERE id = ?").run(req.params.id);

    if (result.changes === 0) {
        res.status(404).json({ error: "Goal does not exist" });
        return;
    }
    res.status(204).end();
});
