import { useCallback, useEffect, useState } from "react";
import { api } from "../api";
import { addDays, formatLongDay, fromDateKey, splitIntoDays, startOfWeek, todayKey, weekdayIndex } from "../dates";
import { useFocus, useNow } from "../focusContext";
import { byOrder, targetProgress } from "../order";
import type { Task, WeekEntry } from "../types";
import { usePlannedTasks } from "../usePlannedTasks";
import { errorMessage, formatShort } from "../utils";
import { passesFilter, useViewSettings } from "../viewSettings";
import FilterButton from "../components/FilterButton";
import { EyeIcon, EyeOffIcon } from "../components/Icons";
import QuickAdd from "../components/QuickAdd";
import TaskCard from "../components/TaskCard";
import TaskList from "../components/TaskList";
import TaskPanel from "../components/TaskPanel";

// Today: hours so far, goal work and other tasks
export default function HomePage() {
    const today = todayKey();
    const todayDate = fromDateKey(today);
    const board = usePlannedTasks(today, today);
    const { tasks, goals, dragged, setDragged } = board;
    const { current, start, pause } = useFocus();
    const [view, updateView] = useViewSettings();
    const [weekEntries, setWeekEntries] = useState<WeekEntry[]>([]);
    const [loadedAt, setLoadedAt] = useState(() => Date.now());

    // This week's time entries, for "today" and "this week" in the header
    const loadWeek = useCallback(async () => {
        const weekStart = startOfWeek(fromDateKey(todayKey()));
        try {
            setWeekEntries(await api.getWeekEntries(weekStart, addDays(weekStart, 7)));
            setLoadedAt(Date.now());
        } catch {
            // The task list already shows the error
        }
    }, []);

    useEffect(() => {
        // oxlint-disable-next-line react/set-state-in-effect -- loadWeek() only sets state after its request
        loadWeek();
    }, [loadWeek]);

    // While a timer runs, the header counts up too
    const now = useNow(current !== null);
    const sinceLoad = current ? Math.max(0, now - loadedAt) / 1000 : 0;

    const weekStart = startOfWeek(todayDate);
    const perDay = [0, 0, 0, 0, 0, 0, 0];
    const secondsByGoal = new Map<number, number>();
    for (const entry of weekEntries) {
        const days = splitIntoDays(new Date(entry.started_at), new Date(entry.ended_at), weekStart);
        days.forEach((secs, i) => { perDay[i] += secs; });
        if (entry.goal_id !== null) {
            const total = days.reduce((sum, secs) => sum + secs, 0);
            secondsByGoal.set(entry.goal_id, (secondsByGoal.get(entry.goal_id) ?? 0) + total);
        }
    }
    const todaySeconds = perDay[weekdayIndex(todayDate)] + sinceLoad;
    const weekSeconds = perDay.reduce((sum, secs) => sum + secs, 0) + sinceLoad;
    const progress = targetProgress(goals, secondsByGoal);

    const activeGoals = goals.filter((g) => g.status === "active");
    const goalById = new Map(goals.map((g) => [g.id, g]));
    const visible = tasks.filter((t) => t.planned_date === today && passesFilter(t, view)).sort(byOrder);
    const goalWork = visible.filter((t) => t.goal_id !== null);
    const other = visible.filter((t) => t.goal_id === null);

    async function play(task: Task) {
        try {
            await (current?.id === task.id ? pause() : start(task.id));
        } catch (err) {
            board.setError(errorMessage(err));
        }
        await Promise.all([board.load(), loadWeek()]);
    }

    const renderCard = (task: Task) => (
        <TaskCard key={task.id} task={task} goal={goalById.get(task.goal_id ?? -1)} showTimer
            dragging={dragged?.id === task.id}
            onToggleDone={() => board.toggleDone(task).then(loadWeek)}
            onOpen={() => board.setOpenId(task.id)}
            onPlay={() => play(task)}
            onDragStart={() => setDragged(task)}
            onDragEnd={() => setDragged(null)} />
    );

    const addToday = (title: string, goalId: number | null, placement: "top" | "bottom") =>
        board.addTask(today, title, goalId, placement);

    return (
        <main className="page">
            <header className="page-head home-head">
                <h1 className="page-title">{formatLongDay(todayDate)}</h1>
                <div className="today-stats">
                    <div className="today-hours">
                        <span className="today-number">{formatShort(todaySeconds)}</span> today
                    </div>
                    <div className="week-meter">
                        {progress.target > 0 && (
                            <div className="meter" role="img" aria-label={`${Math.round(progress.ratio * 100)}% of this week's targets`}>
                                <div className="meter-fill" style={{ width: `${Math.min(progress.ratio, 1) * 100}%` }} />
                            </div>
                        )}
                        <span className="meter-caption">
                            {formatShort(weekSeconds)} this week
                            {progress.target > 0 && ` · ${Math.round(progress.ratio * 100)}% of targets`}
                        </span>
                    </div>
                </div>
            </header>

            {board.error && <p className="error">{board.error}</p>}

            <section className="section">
                <div className="section-head">
                    <span className="label">For your goals</span>
                    <span className="spacer" />
                    <FilterButton goals={activeGoals} view={view} onChange={updateView} />
                </div>
                <QuickAdd placeholder="New task for a goal…" goals={activeGoals} askForGoal onAdd={addToday} />
                {activeGoals.length === 0 && (
                    <p className="hint">Create a goal on the Goals page first; then add tasks here and pick their goal.</p>
                )}
                <TaskList tasks={goalWork} dragged={dragged} accepts={dragged !== null && dragged.goal_id !== null}
                    onDrop={(task, before, after) => board.moveTask(task, today, before, after)} renderTask={renderCard} />
            </section>

            <section className="section">
                <div className="section-head">
                    <span className="label">Other tasks</span>
                    <span className="rule" />
                    <button type="button" className={view.hideOther ? "icon-btn on" : "icon-btn"}
                        title={view.hideOther ? "Show other tasks" : "Hide other tasks"}
                        aria-label={view.hideOther ? "Show other tasks" : "Hide other tasks"}
                        onClick={() => updateView({ hideOther: !view.hideOther })}>
                        {view.hideOther ? <EyeOffIcon size={15} /> : <EyeIcon size={15} />}
                    </button>
                </div>
                <QuickAdd placeholder="New task…" goals={activeGoals} goalButton={false} onAdd={addToday} />
                {view.hideOther ? (
                    other.length > 0 && <p className="hint">{other.length} hidden</p>
                ) : (
                    <TaskList tasks={other} dragged={dragged} accepts={dragged !== null && dragged.goal_id === null}
                        onDrop={(task, before, after) => board.moveTask(task, today, before, after)} renderTask={renderCard} />
                )}
            </section>

            {board.openTask && (
                <TaskPanel task={board.openTask} goals={goals} onClose={() => board.setOpenId(null)}
                    onChanged={() => { board.load(); loadWeek(); }} />
            )}
        </main>
    );
}
