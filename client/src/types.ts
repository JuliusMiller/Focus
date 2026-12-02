export type GoalStatus = "active" | "completed";

export interface Goal {
    id: number;
    name: string;
    color: string;
    icon: string;                   // an icon key from goalIcons.ts
    description: string | null;
    weekly_target_minutes: number | null;
    status: GoalStatus;
    created_at: string;
    completed_at: string | null;
}

export type TaskStatus = "open" | "done";

// Where a repeating task's copies sit in their day
export type Pin = "none" | "top" | "bottom";

// Where a new task goes in its day
export type Placement = "top" | "bottom";

export interface Task {
    id: number;
    title: string;
    notes: string | null;
    goal_id: number | null;
    status: TaskStatus;
    planned_date: string;           // 'YYYY-MM-DD'
    position: number;               // order within the day, smaller = higher up
    recurrence_id: number | null;   // set when this is a copy of a repeating task
    pin: Pin | null;                // from the repeat rule
    created_at: string;
    completed_at: string | null;
    total_seconds: number;
}

// GET /api/focus/current returns: a Task plus the running entry's info
export interface CurrentFocus extends Task {
    entry_id: number;
    started_at: string;
    session_seconds: number;        // finished part of the current session (see FocusSession)
}

// GET /api/focus/session/:id. A session is the run of work on one task the focus clock shows:
// switching tasks or a break over 30 minutes starts the next one at zero.
export interface FocusSession {
    total_seconds: number;          // all finished time on the task
    session_seconds: number;        // the finished part of its current session
    expires_at: string | null;      // when a paused session runs out
}

export interface TimeEntry {
  id: number;
  task_id: number;
  started_at: string;
  ended_at: string | null;
}

export interface WeekEntry {
    id: number;
    task_id: number;
    started_at: string;
    ended_at: string;
    title: string;
    goal_id: number | null;
}

// All-time seconds per goal (goal_id null = tasks without a goal)
export interface GoalTotal {
    goal_id: number | null;
    seconds: number;
}

export type RepeatUnit = "day" | "week" | "month" | "year";
export type RepeatEnd = "never" | "on" | "after";

export interface RepeatRule {
    every: number;                  // every N units
    unit: RepeatUnit;
    weekdays: number[];             // only for "week": 1 = Monday … 7 = Sunday
    start_date: string;
    end_type: RepeatEnd;
    end_date: string | null;        // end_type "on"
    end_count: number | null;       // end_type "after"
    pin: Pin;
}

export interface Recurrence extends RepeatRule {
    id: number;
    title: string;
    goal_id: number | null;
}

// One goal's data, ready for a chart
export interface Series {
  key: string;
  label: string;        // goal name
  color: string;
  perDay: number[];     // seconds Mon…Sun
  total: number;        // seconds in the week
}
