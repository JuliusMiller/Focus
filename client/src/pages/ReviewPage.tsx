import { useEffect, useState } from "react";
import { api } from "../api";
import { addDays, formatWeekRange, fromDateKey, splitIntoDays, splitIntoPeriods, startOfWeek, todayKey, weekdayIndex } from "../dates";
import { NO_GOAL_COLOR } from "../colors";
import { targetProgress } from "../order";
import type { Goal, Series, WeekEntry } from "../types";
import { errorMessage, formatShort } from "../utils";
import DailyChart from "../components/DailyChart";
import GoalBars from "../components/GoalBars";
import { CalendarIcon, ChevronLeftIcon, ChevronRightIcon } from "../components/Icons";
import ProgressRing from "../components/ProgressRing";
import WeeksChart from "../components/WeeksChart";
import "./review.css";

const WEEKS = 8;    // weeks in the "Recent weeks" chart

interface GoalStats {
    goalId: number | null;
    perDay: number[];
    total: number;
}

export default function ReviewPage() {
    const today = fromDateKey(todayKey());
    const thisWeek = startOfWeek(today);
    const [weekStart, setWeekStart] = useState(thisWeek);
    const [entries, setEntries] = useState<WeekEntry[]>([]);    // the chosen week and the 7 before it
    const [goals, setGoals] = useState<Goal[]>([]);
    const [error, setError] = useState<string | null>(null);
    const firstWeek = addDays(weekStart, -7 * (WEEKS - 1));

    // Reload when week changes
    useEffect(() => {
        const from = addDays(weekStart, -7 * (WEEKS - 1));
        Promise.all([api.getWeekEntries(from, addDays(weekStart, 7)), api.getGoals()])
            .then(([e, g]) => { setEntries(e); setGoals(g); setError(null); })
            .catch((err) => setError(errorMessage(err)));
    }, [weekStart]);

    // --- The chosen week ---
    const byGoal = new Map<number | null, GoalStats>();
    const byTask = new Map<number, { taskId: number; title: string; goalId: number | null; seconds: number }>();
    for (const entry of entries) {
        const days = splitIntoDays(new Date(entry.started_at), new Date(entry.ended_at), weekStart);
        const secondsThisWeek = days.reduce((sum, secs) => sum + secs, 0);
        if (secondsThisWeek === 0) continue;    // an entry from one of the earlier weeks

        if (!byGoal.has(entry.goal_id)) {
            byGoal.set(entry.goal_id, { goalId: entry.goal_id, perDay: [0, 0, 0, 0, 0, 0, 0], total: 0 });
        }
        const stats = byGoal.get(entry.goal_id)!;
        days.forEach((secs, i) => {
            stats.perDay[i] += secs;
            stats.total += secs;
        });

        if (!byTask.has(entry.task_id)) {
            byTask.set(entry.task_id, { taskId: entry.task_id, title: entry.title, goalId: entry.goal_id, seconds: 0 });
        }
        byTask.get(entry.task_id)!.seconds += secondsThisWeek;
    }
    const goalStats = [...byGoal.values()].sort((a, b) => b.total - a.total);
    const longestTasks = [...byTask.values()].sort((a, b) => b.seconds - a.seconds).slice(0, 5);

    const goalById = new Map(goals.map((g) => [g.id, g]));
    const goalName = (id: number | null) => (id === null ? undefined : goalById.get(id)?.name) ?? "No goal";
    const goalColor = (id: number | null) => (id === null ? undefined : goalById.get(id)?.color) ?? NO_GOAL_COLOR;

    const series: Series[] = goalStats.map((s) => ({
        key: String(s.goalId ?? "none"),
        label: goalName(s.goalId),
        color: goalColor(s.goalId),
        perDay: s.perDay,
        total: s.total,
    }));
    const weekTotal = series.reduce((sum, s) => sum + s.total, 0);

    const secondsByGoal = new Map<number, number>();
    for (const s of goalStats) {
        if (s.goalId !== null) secondsByGoal.set(s.goalId, s.total);
    }
    const progress = targetProgress(goals, secondsByGoal);
    const withTarget = goals.filter((g) => g.status === "active" && g.weekly_target_minutes);

    // Daily average over the days so far (the whole week once it's over)
    const isThisWeek = weekStart.getTime() === thisWeek.getTime();
    const daysSoFar = isThisWeek ? weekdayIndex(today) + 1 : weekStart > thisWeek ? 0 : 7;
    const dailyAverage = daysSoFar > 0 ? weekTotal / daysSoFar : 0;

    // --- The 8 weeks up to the chosen one ---
    const weekSeconds = new Array<number>(WEEKS).fill(0);
    for (const entry of entries) {
        splitIntoPeriods(new Date(entry.started_at), new Date(entry.ended_at), firstWeek, WEEKS, 7)
            .forEach((secs, i) => { weekSeconds[i] += secs; });
    }
    const weeks = weekSeconds.map((seconds, i) => ({ start: addDays(firstWeek, i * 7), seconds }));

    const noTime = <p className="empty">No tracked time this week</p>;

    return (
        <main className="page wide">
            <header className="page-head">
                <div>
                    <h1 className="page-title">Weekly review</h1>
                    <p className="page-sub">Where your focus time went this week.</p>
                </div>
                <div className="week-nav">
                    <button type="button" className="icon-btn plain" aria-label="Previous week"
                        onClick={() => setWeekStart(addDays(weekStart, -7))}><ChevronLeftIcon /></button>
                    <span className="week-range">{formatWeekRange(weekStart)}</span>
                    <button type="button" className="icon-btn plain" aria-label="Next week"
                        onClick={() => setWeekStart(addDays(weekStart, 7))}><ChevronRightIcon /></button>
                    <button type="button" className="btn" disabled={isThisWeek} onClick={() => setWeekStart(thisWeek)}>
                        <CalendarIcon size={14} /> This week
                    </button>
                </div>
            </header>

            {error && <p className="error">{error}</p>}

            <div className="review-grid">
                <div className="stat-row span-all">
                    <div className="card stat-card">
                        <span className="label">Focused</span>
                        <span className="stat-value hero">{formatShort(weekTotal)}</span>
                        <span className="stat-note">
                            {progress.target > 0 ? `${Math.round(progress.ratio * 100)}% of weekly targets` : "No weekly targets set"}
                        </span>
                    </div>
                    <div className="card stat-card">
                        <span className="label">Daily average</span>
                        <span className="stat-value">{daysSoFar > 0 ? formatShort(dailyAverage) : "–"}</span>
                        <span className="stat-note">
                            {daysSoFar === 0 ? "This week hasn't started" : daysSoFar === 7 ? "Over 7 days" : `Over ${daysSoFar} ${daysSoFar === 1 ? "day" : "days"} so far`}
                        </span>
                    </div>
                </div>

                <section className="card chart-card span-all">
                    <h2 className="label">Weekly targets</h2>
                    {withTarget.length === 0 ? (
                        <p className="empty">Give a goal a weekly target on the Goals page to see it here.</p>
                    ) : (
                        <div className="rings">
                            {withTarget.map((g) => (
                                <ProgressRing key={g.id} goal={g} seconds={secondsByGoal.get(g.id) ?? 0}
                                    targetSeconds={(g.weekly_target_minutes ?? 0) * 60} />
                            ))}
                        </div>
                    )}
                </section>

                <section className="card chart-card">
                    <h2 className="label">Time per day</h2>
                    {series.length === 0 ? noTime : (
                        <DailyChart series={series} todayIndex={isThisWeek ? weekdayIndex(today) : -1} />
                    )}
                </section>

                <section className="card chart-card">
                    <h2 className="label">Time per goal</h2>
                    {series.length === 0 ? noTime : <GoalBars series={series} />}
                </section>

                <section className="card chart-card">
                    <h2 className="label">Recent weeks</h2>
                    <WeeksChart weeks={weeks} ongoing={isThisWeek} />
                </section>

                <section className="card chart-card">
                    <h2 className="label">Longest tasks</h2>
                    {longestTasks.length === 0 ? noTime : (
                        <table className="task-table">
                            <thead>
                                <tr>
                                    <th>Task</th>
                                    <th>Goal</th>
                                    <th>Time</th>
                                </tr>
                            </thead>
                            <tbody>
                                {longestTasks.map((t) => (
                                    <tr key={t.taskId}>
                                        <td>{t.title}</td>
                                        <td><span className="dot" style={{ background: goalColor(t.goalId) }} /> {goalName(t.goalId)}</td>
                                        <td className="duration">{formatShort(t.seconds)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                </section>
            </div>
        </main>
    );
}
