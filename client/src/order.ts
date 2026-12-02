import type { Goal, Pin, Task } from "./types";

const PIN_RANK: Record<Pin, number> = { top: 0, none: 1, bottom: 2 };

// Order inside a day: tasks pinned to the top first, pinned to the bottom last, the rest by position
export function byOrder(a: Task, b: Task): number {
    return PIN_RANK[a.pin ?? "none"] - PIN_RANK[b.pin ?? "none"]
        || a.position - b.position
        || a.id - b.id;
}

// Position for a task dropped between two others (either one is missing at the ends of a list)
export function positionBetween(before: Task | undefined, after: Task | undefined): number {
    if (before && after) return (before.position + after.position) / 2;
    if (before) return before.position + 1;
    if (after) return after.position - 1;
    return 0;
}

// Weekly targets of all active goals together. Time above one goal's target doesn't
// make up for another goal that is behind.
export function targetProgress(goals: Goal[], secondsByGoal: Map<number, number>) {
    let target = 0;
    let done = 0;
    for (const goal of goals) {
        if (goal.status !== "active" || !goal.weekly_target_minutes) continue;
        const goalTarget = goal.weekly_target_minutes * 60;
        target += goalTarget;
        done += Math.min(secondsByGoal.get(goal.id) ?? 0, goalTarget);
    }
    return { target, done, ratio: target > 0 ? done / target : 0 };
}
