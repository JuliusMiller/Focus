import { useCallback, useEffect, useState } from "react";
import { api } from "../api";
import { addDays, fromDateKey, splitIntoPeriods, startOfWeek, todayKey } from "../dates";
import type { Goal, GoalStatus, GoalTotal, WeekEntry } from "../types";
import { errorMessage, formatShort } from "../utils";
import GoalCard from "../components/GoalCard";
import GoalPanel from "../components/GoalPanel";
import { PlusIcon, TrophyIcon } from "../components/Icons";
import "./goals.css";

const WEEKS = 8;    // weeks in each card's trend line

export default function GoalsPage() {
    const [goals, setGoals] = useState<Goal[]>([]);
    const [totals, setTotals] = useState<GoalTotal[]>([]);
    const [entries, setEntries] = useState<WeekEntry[]>([]);
    const [tab, setTab] = useState<GoalStatus>("active");
    const [editing, setEditing] = useState<Goal | "new" | null>(null);
    const [error, setError] = useState<string | null>(null);

    const thisWeek = startOfWeek(fromDateKey(todayKey()));
    const firstWeek = addDays(thisWeek, -7 * (WEEKS - 1));

    const load = useCallback(async () => {
        try {
            const weekStart = startOfWeek(fromDateKey(todayKey()));
            const [g, t, e] = await Promise.all([
                api.getGoals(),
                api.getGoalTotals(),
                api.getWeekEntries(addDays(weekStart, -7 * (WEEKS - 1)), addDays(weekStart, 7)),
            ]);
            setGoals(g);
            setTotals(t);
            setEntries(e);
            setError(null);
        } catch (err) {
            setError(errorMessage(err));
        }
    }, []);

    useEffect(() => {
        // oxlint-disable-next-line react/set-state-in-effect -- load() only sets state after its request
        load();
    }, [load]);

    // Seconds per goal per week, oldest week first
    const weeksByGoal = new Map<number, number[]>();
    for (const entry of entries) {
        if (entry.goal_id === null) continue;
        const split = splitIntoPeriods(new Date(entry.started_at), new Date(entry.ended_at), firstWeek, WEEKS, 7);
        const sums = weeksByGoal.get(entry.goal_id) ?? new Array<number>(WEEKS).fill(0);
        weeksByGoal.set(entry.goal_id, sums.map((s, i) => s + split[i]));
    }

    const totalByGoal = new Map(totals.map((t) => [t.goal_id, t.seconds]));
    const goalHours = totals.reduce((sum, t) => (t.goal_id === null ? sum : sum + t.seconds), 0);
    const active = goals.filter((g) => g.status === "active");
    const completed = goals.filter((g) => g.status === "completed");
    const shown = tab === "active" ? active : completed;
    const twoDigits = (n: number) => String(n).padStart(2, "0");

    return (
        <main className="page wide">
            <header className="page-head">
                <div>
                    <h1 className="page-title">Goals</h1>
                    <p className="page-sub">What your focus time is for. One step at a time.</p>
                </div>
                <button type="button" className="btn btn-primary" onClick={() => setEditing("new")}>
                    <PlusIcon size={15} /> New goal
                </button>
            </header>

            {error && <p className="error">{error}</p>}

            <div className="card stat-strip">
                <div className="stat">
                    <span className="stat-label">Goal hours · all time</span>
                    <span className="stat-value">{formatShort(goalHours)}</span>
                </div>
                <div className="stat">
                    <span className="stat-label">In progress</span>
                    <span className="stat-value">{twoDigits(active.length)}</span>
                </div>
                <div className="stat">
                    <span className="stat-label"><TrophyIcon size={14} className="trophy" /> Achieved</span>
                    <span className="stat-value">{twoDigits(completed.length)}</span>
                </div>
            </div>

            <div className="goals-toolbar">
                <div className="segmented" role="tablist" aria-label="Goals">
                    <button type="button" role="tab" aria-selected={tab === "active"}
                        className={tab === "active" ? "on" : ""} onClick={() => setTab("active")}>
                        Active · {active.length}
                    </button>
                    <button type="button" role="tab" aria-selected={tab === "completed"}
                        className={tab === "completed" ? "on" : ""} onClick={() => setTab("completed")}>
                        Achieved · {completed.length}
                    </button>
                </div>
                <span className="muted small">Open a goal to change it or mark it done.</span>
            </div>

            <div className="goal-grid">
                {shown.map((goal) => (
                    <GoalCard key={goal.id} goal={goal} total={totalByGoal.get(goal.id) ?? 0}
                        weeks={weeksByGoal.get(goal.id) ?? new Array<number>(WEEKS).fill(0)}
                        onOpen={() => setEditing(goal)} />
                ))}
                {tab === "active" && (
                    <button type="button" className="goal-card new" onClick={() => setEditing("new")}>
                        <PlusIcon size={20} />
                        New goal
                    </button>
                )}
            </div>
            {tab === "completed" && completed.length === 0 && (
                <p className="empty">Nothing achieved yet. Open a goal and choose "Mark as achieved" when you get there.</p>
            )}

            {editing && (
                <GoalPanel goal={editing === "new" ? null : editing} usedColors={active.map((g) => g.color)}
                    onClose={() => setEditing(null)} onSaved={load} />
            )}
        </main>
    );
}
