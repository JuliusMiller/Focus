import { DatabaseSync } from "node:sqlite"
import { fileURLToPath } from "node:url";

// The database is the file server/focus.db, wherever the server is started from.
// FOCUS_DB=other.db uses a different file (handy for trying things out).
const file = process.env.FOCUS_DB ?? fileURLToPath(new URL("../focus.db", import.meta.url));

export const db = new DatabaseSync(file);

export function transaction<T>(fn:() => T): T {
    db.exec("BEGIN");
    try {
        const result = fn()
        db.exec("COMMIT");
        return result;
    } catch (err) {
        db.exec("ROLLBACK");
        throw err;
    }
}

// A row id: a whole number above 0. Checking the type, not only whether the row exists,
// keeps values like true, "1" or [1] away from the database.
export function isId(value: unknown): value is number {
    return typeof value === "number" && Number.isInteger(value) && value > 0;
}

db.exec("PRAGMA foreign_keys = ON;");

db.exec(`
    CREATE TABLE IF NOT EXISTS goals(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    color TEXT NOT NULL DEFAULT '#338ced',
    icon TEXT NOT NULL DEFAULT 'target',            -- an icon name, see client/src/goalIcons.ts
    description TEXT,
    weekly_target_minutes INTEGER,
    status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'completed')),
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    completed_at TEXT
    );
`);

// A repeating task: the rule + what every copy looks like.
// Each day the rule falls on gets its own copy in `tasks` (tasks.recurrence_id points back here).
db.exec(`
    CREATE TABLE IF NOT EXISTS recurrences(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    notes TEXT,
    goal_id INTEGER,
    every INTEGER NOT NULL DEFAULT 1,
    unit TEXT NOT NULL DEFAULT 'week' CHECK(unit IN ('day', 'week', 'month', 'year')),
    weekdays TEXT,                                  -- for 'week': "1,3" = Monday and Wednesday
    start_date TEXT NOT NULL,
    end_type TEXT NOT NULL DEFAULT 'never' CHECK(end_type IN ('never', 'on', 'after')),
    end_date TEXT,
    end_count INTEGER,
    pin TEXT NOT NULL DEFAULT 'none' CHECK(pin IN ('none', 'top', 'bottom')),
    generated_until TEXT,                           -- copies exist up to this day
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),

    FOREIGN KEY (goal_id) REFERENCES goals(id)
        ON DELETE SET NULL
    );
`);

db.exec(`
    CREATE TABLE IF NOT EXISTS tasks(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    notes TEXT,
    goal_id INTEGER,
    status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open', 'done')),
    planned_date TEXT NOT NULL,                     -- 'YYYY-MM-DD': the day it's planned for
    position REAL NOT NULL DEFAULT 0,               -- order within that day, smaller = higher up
    recurrence_id INTEGER,                          -- set when it's a copy of a repeating task
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    completed_at TEXT,

    FOREIGN KEY (goal_id) REFERENCES goals(id)
        ON DELETE SET NULL,
    FOREIGN KEY (recurrence_id) REFERENCES recurrences(id)
        ON DELETE SET NULL
    );
`);

db.exec(`
    CREATE TABLE IF NOT EXISTS time_entries(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    task_id INTEGER NOT NULL,
    started_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    ended_at TEXT,

    FOREIGN KEY (task_id) REFERENCES tasks(id)
        ON DELETE CASCADE

    );
`);

db.exec("CREATE INDEX IF NOT EXISTS tasks_by_day ON tasks(planned_date, position)");
