import { useCallback, useEffect, useState } from "react";
import { api } from "../api";
import { dayLabel, todayKey } from "../dates";
import { LAST_TASK_KEY, sessionSeconds, useFocus, useNow } from "../focusContext";
import type { FocusSession, Goal, Task } from "../types";
import { errorMessage, formatClock, formatShort } from "../utils";
import GoalChip from "../components/GoalChip";
import { CheckIcon, PauseIcon, PlayIcon } from "../components/Icons";
import "./focus.css";

const APP_TITLE = "Focus";

export default function FocusPage() {
    const { current, start, pause, refresh } = useFocus();
    const [openTasks, setOpenTasks] = useState<Task[]>([]);
    const [goals, setGoals] = useState<Goal[]>([]);
    const [selectedId, setSelectedId] = useState<number | null>(() => {
        const saved = localStorage.getItem(LAST_TASK_KEY);
        return saved === null ? null : Number(saved);
    });
    // The shown task's session while its timer doesn't run
    const [session, setSession] = useState<(FocusSession & { taskId: number }) | null>(null);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const now = useNow(current !== null);

    const load = useCallback(async () => {
        const today = todayKey();
        await api.syncTasks(today, today);
        const [t, g] = await Promise.all([api.getTasks({ status: "open", from: today }), api.getGoals()]);
        setOpenTasks(t);
        setGoals(g);
    }, []);

    // Load once when page opens
    useEffect(() => {
        // oxlint-disable-next-line react/set-state-in-effect -- load() only sets state after its request
        load().catch((err) => setError(errorMessage(err)));
    }, [load]);

    // Run api action with busy flag
    async function run(action: () => Promise<unknown>) {
        setBusy(true);
        setError(null);
        try {
            await action();
            await load();
        } catch (err) {
            setError(errorMessage(err));
        } finally {
            setBusy(false);
        }
    }

    // The running task wins; otherwise the task picked (or started) last; otherwise the first open task
    const task: Task | null = current ?? openTasks.find((t) => t.id === selectedId) ?? openTasks[0] ?? null;
    const isRunning = current !== null;
    const taskId = task?.id ?? null;

    // Load the paused task's session, and again when it runs out (break over 30 min) so the clock drops to zero
    useEffect(() => {
        if (taskId === null || isRunning) return;
        let cancelled = false;
        let timer: number | undefined;
        const fetchSession = () => {
            api.getSession(taskId).then((s) => {
                if (cancelled) return;
                setSession({ ...s, taskId });
                if (s.expires_at) timer = window.setTimeout(fetchSession, Date.parse(s.expires_at) - Date.now() + 1000);
            }).catch((err) => { if (!cancelled) setError(errorMessage(err)); });
        };
        fetchSession();
        return () => { cancelled = true; clearTimeout(timer); };
    }, [taskId, isRunning]);

    // The clock shows only the current session; time from earlier sessions is listed under the title
    const paused = session && session.taskId === taskId ? session : null;
    const seconds = current ? sessionSeconds(current, now) : paused?.session_seconds ?? 0;
    const earlier = current
        ? current.total_seconds - current.session_seconds
        : paused ? paused.total_seconds - paused.session_seconds : 0;
    const goal = goals.find((g) => g.id === task?.goal_id);
    const state = isRunning ? "Focusing" : seconds >= 1 ? "Paused" : "Ready";

    // The tab shows the timer while it runs
    useEffect(() => {
        document.title = current ? `${formatClock(seconds)} · ${current.title}` : APP_TITLE;
    });
    // ...and goes back to normal when you leave the page
    useEffect(() => () => { document.title = APP_TITLE; }, []);

    // Remember the task, so it stays on screen while no timer runs
    function remember(id: number) {
        setSelectedId(id);
        localStorage.setItem(LAST_TASK_KEY, String(id));
    }

    // Switching only selects the task; a running timer is paused, nothing new starts
    function choose(id: number) {
        run(async () => {
            if (isRunning) await pause();
            remember(id);
        });
    }

    function startOrPause(id: number) {
        run(async () => {
            if (current) {
                // Keep the clock where it stopped until the server's numbers arrive
                const ran = sessionSeconds(current, Date.now()) - current.session_seconds;
                setSession({
                    taskId: current.id,
                    total_seconds: current.total_seconds + ran,
                    session_seconds: current.session_seconds + ran,
                    expires_at: null,
                });
                await pause();
            } else await start(id);
            remember(id);
        });
    }

    // The picker lists open tasks by day; the running task is added if it's from an earlier day
    const choices = task && !openTasks.some((t) => t.id === task.id) ? [task, ...openTasks] : openTasks;
    const today = todayKey();
    const groups = new Map<string, Task[]>();
    for (const t of choices) {
        const label = dayLabel(t.planned_date, today);
        groups.set(label, [...(groups.get(label) ?? []), t]);
    }

    return (
        <main className="focus-page">
            {error && <p className="error">{error}</p>}

            {task ? (
                <>
                    <GoalChip goal={goal} outlined />
                    <h2 className="focus-title">{task.title}</h2>
                    {earlier >= 1 && <p className="muted focus-earlier">Already spent: {formatShort(earlier)}</p>}
                    <div className={seconds >= 3600 ? "focus-clock long" : "focus-clock"}>{formatClock(seconds)}</div>
                    <div className="label focus-state">{state}</div>
                    <div className="focus-controls">
                        <button type="button" className="btn btn-primary btn-large" disabled={busy}
                            onClick={() => startOrPause(task.id)}>
                            {isRunning ? <PauseIcon size={14} /> : <PlayIcon size={14} />}
                            {isRunning ? "Pause" : seconds >= 1 ? "Resume" : "Start"}
                        </button>
                        <button type="button" className="btn btn-ghost btn-large" disabled={busy}
                            onClick={() => run(async () => {
                                // The next open task fills in after reload, but its timer stays stopped
                                await api.completeTask(task.id);
                                await refresh();
                                setSelectedId(null);
                                localStorage.removeItem(LAST_TASK_KEY);
                            })}>
                            <CheckIcon size={15} /> Complete
                        </button>
                    </div>
                </>
            ) : (
                <>
                    <div className="focus-clock idle">0:00</div>
                    <p className="muted">Pick a task to start focusing.</p>
                </>
            )}

            {choices.length === 0 ? (
                <p className="empty focus-picker">No open tasks. Add some on Home or Plan.</p>
            ) : (
                <label className="focus-picker">
                    <span className="label">{task ? "Switch task" : "Task"}</span>
                    <select className="input" disabled={busy} value={task?.id ?? ""}
                        onChange={(e) => { if (e.target.value !== "") choose(Number(e.target.value)); }}>
                        <option value="" disabled>Choose a task…</option>
                        {[...groups].map(([label, list]) => (
                            <optgroup key={label} label={label}>
                                {list.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
                            </optgroup>
                        ))}
                    </select>
                </label>
            )}
        </main>
    );
}
