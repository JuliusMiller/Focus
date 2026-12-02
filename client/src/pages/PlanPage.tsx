import { useEffect, useLayoutEffect, useMemo, useRef, useState, type DragEvent } from "react";
import { addDays, addDaysToKey, formatMonth, fromDateKey, startOfWeek, toDateKey, todayKey, weekdayShort } from "../dates";
import { byOrder } from "../order";
import type { Task } from "../types";
import { usePlannedTasks } from "../usePlannedTasks";
import { passesFilter, useViewSettings } from "../viewSettings";
import FilterButton from "../components/FilterButton";
import { ChevronRightIcon, EyeIcon, EyeOffIcon, RepeatIcon } from "../components/Icons";
import QuickAdd from "../components/QuickAdd";
import RecurringPanel from "../components/RecurringPanel";
import TaskCard from "../components/TaskCard";
import TaskList from "../components/TaskList";
import TaskPanel from "../components/TaskPanel";
import "./plan.css";

const MORE_DAYS = 14;       // days added when you scroll close to either end

// One column per day, scrolling sideways. Cards can be dragged between and within days.
export default function PlanPage() {
    const today = todayKey();
    const [range, setRange] = useState(() => ({
        start: toDateKey(addDays(startOfWeek(new Date()), -7)),     // Monday of last week
        days: 7 * 7,
    }));
    const days = useMemo(
        () => Array.from({ length: range.days }, (_, i) => addDaysToKey(range.start, i)),
        [range],
    );
    const board = usePlannedTasks(range.start, days[days.length - 1]);
    const { tasks, goals, dragged, setDragged } = board;
    const [view, updateView] = useViewSettings();
    const [expandedOther, setExpandedOther] = useState<string[]>([]);   // days with "Other" opened
    const [showRecurring, setShowRecurring] = useState(false);
    const [month, setMonth] = useState(() => formatMonth(today));

    const boardRef = useRef<HTMLDivElement>(null);
    const addedOnLeft = useRef(0);      // days just added on the left: scroll right by that much to stay put
    const growing = useRef(false);      // more days are on their way, don't ask again

    function scrollToDay(day: string, behavior: ScrollBehavior) {
        const element = boardRef.current;
        const column = element?.querySelector<HTMLElement>(`[data-day="${day}"]`);
        // A sliver of the day before stays visible on the left
        if (element && column) element.scrollTo({ left: column.offsetLeft - 56, behavior });
    }

    // The month of the column in the middle of the screen
    function updateMonth() {
        const element = boardRef.current;
        if (!element) return;
        const middle = element.scrollLeft + element.clientWidth / 2;
        const column = Array.from(element.querySelectorAll<HTMLElement>(".day-column"))
            .find((c) => c.offsetLeft + c.offsetWidth >= middle);
        if (column?.dataset.day) setMonth(formatMonth(column.dataset.day));
    }

    // Open on today
    useLayoutEffect(() => {
        scrollToDay(todayKey(), "instant");
        updateMonth();
    }, []);

    // More days were added: on the left, move the scroll position so the view doesn't jump
    useLayoutEffect(() => {
        const element = boardRef.current;
        if (element && addedOnLeft.current > 0) {
            const columns = element.querySelectorAll<HTMLElement>(".day-column");
            const step = columns.length > 1 ? columns[1].offsetLeft - columns[0].offsetLeft : 0;
            element.scrollLeft += addedOnLeft.current * step;
            addedOnLeft.current = 0;
        }
        growing.current = false;
    }, [range]);

    function handleScroll() {
        const element = boardRef.current;
        if (!element) return;
        updateMonth();
        if (growing.current) return;
        if (element.scrollLeft < 400) {
            growing.current = true;
            addedOnLeft.current = MORE_DAYS;
            setRange((r) => ({ start: addDaysToKey(r.start, -MORE_DAYS), days: r.days + MORE_DAYS }));
        } else if (element.scrollLeft + element.clientWidth > element.scrollWidth - 400) {
            growing.current = true;
            setRange((r) => ({ ...r, days: r.days + MORE_DAYS }));
        }
    }

    // A normal mouse wheel scrolls the board sideways, unless the day under the pointer can scroll itself
    useEffect(() => {
        const element = boardRef.current;
        if (!element) return;
        function onWheel(e: WheelEvent) {
            if (!element || e.shiftKey || Math.abs(e.deltaX) >= Math.abs(e.deltaY)) return;
            const body = (e.target as HTMLElement).closest<HTMLElement>(".day-body");
            if (body && body.scrollHeight > body.clientHeight) {
                const atTop = body.scrollTop <= 0;
                const atBottom = body.scrollTop + body.clientHeight >= body.scrollHeight - 1;
                if ((e.deltaY < 0 && !atTop) || (e.deltaY > 0 && !atBottom)) return;
            }
            e.preventDefault();
            element.scrollLeft += e.deltaY;
        }
        element.addEventListener("wheel", onWheel, { passive: false });
        return () => element.removeEventListener("wheel", onWheel);
    }, []);

    // While dragging a card near the left or right edge, scroll that way
    function handleDragOverCapture(e: DragEvent) {
        const element = boardRef.current;
        if (!dragged || !element) return;
        const box = element.getBoundingClientRect();
        if (e.clientX < box.left + 80) element.scrollLeft -= 16;
        else if (e.clientX > box.right - 80) element.scrollLeft += 16;
    }

    function toggleOther(day: string) {
        setExpandedOther((open) => (open.includes(day) ? open.filter((d) => d !== day) : [...open, day]));
    }

    const activeGoals = goals.filter((g) => g.status === "active");
    const goalById = new Map(goals.map((g) => [g.id, g]));
    const tasksByDay = new Map<string, Task[]>();
    for (const task of tasks.filter((t) => passesFilter(t, view)).sort(byOrder)) {
        tasksByDay.set(task.planned_date, [...(tasksByDay.get(task.planned_date) ?? []), task]);
    }

    const renderCard = (task: Task) => (
        <TaskCard key={task.id} task={task} goal={goalById.get(task.goal_id ?? -1)}
            dragging={dragged?.id === task.id}
            onToggleDone={() => board.toggleDone(task)}
            onOpen={() => board.setOpenId(task.id)}
            onDragStart={() => setDragged(task)}
            onDragEnd={() => setDragged(null)} />
    );

    return (
        <main className="plan">
            <header className="plan-head">
                <h1 className="plan-title">Plan ahead</h1>
                <FilterButton goals={activeGoals} view={view} onChange={updateView} align="left" />
                <div className="plan-tools">
                    <span className="plan-month">{month}</span>
                    <button type="button" className="btn" onClick={() => scrollToDay(todayKey(), "smooth")}>Today</button>
                    <button type="button" className="btn btn-ghost" title="Recurring tasks" onClick={() => setShowRecurring(true)}>
                        <RepeatIcon size={16} /> <span className="btn-label">Recurring tasks</span>
                    </button>
                    <button type="button" className={view.hideOther ? "icon-btn on" : "icon-btn"}
                        title={view.hideOther ? "Show other tasks" : "Hide other tasks"}
                        aria-label={view.hideOther ? "Show other tasks" : "Hide other tasks"}
                        onClick={() => updateView({ hideOther: !view.hideOther })}>
                        {view.hideOther ? <EyeOffIcon size={16} /> : <EyeIcon size={16} />}
                    </button>
                </div>
            </header>

            {board.error && <p className="error plan-error">{board.error}</p>}

            <div className="board" ref={boardRef} onScroll={handleScroll} onDragOverCapture={handleDragOverCapture}>
                {days.map((day) => {
                    const dayTasks = tasksByDay.get(day) ?? [];
                    const goalTasks = dayTasks.filter((t) => t.goal_id !== null);
                    const otherTasks = dayTasks.filter((t) => t.goal_id === null);
                    const past = day < today;
                    // Dragging a task without a goal: every open day shows its "Other" list to drop into
                    const draggingOther = dragged !== null && dragged.goal_id === null && !past;
                    const showOther = !view.hideOther && (otherTasks.length > 0 || draggingOther);
                    const otherOpen = expandedOther.includes(day) || draggingOther;
                    const classes = ["day-column", day === today && "today", past && "past"].filter(Boolean).join(" ");

                    return (
                        <section key={day} data-day={day} className={classes} aria-label={fromDateKey(day).toDateString()}>
                            <header className="day-head">
                                <span className="day-name">{weekdayShort(day)}</span>
                                <span className="day-number">{fromDateKey(day).getDate()}</span>
                            </header>
                            {!past && (
                                <QuickAdd compact placeholder="New task…" goals={activeGoals}
                                    onAdd={async (title, goalId, placement) => {
                                        await board.addTask(day, title, goalId, placement);
                                        // A task without a goal lands in "Other": open it, or the new task seems to vanish
                                        if (goalId === null) setExpandedOther((open) => (open.includes(day) ? open : [...open, day]));
                                    }} />
                            )}
                            <TaskList className="day-body" tasks={goalTasks} dragged={dragged}
                                accepts={!past && dragged !== null && dragged.goal_id !== null}
                                onDrop={(task, before, after) => board.moveTask(task, day, before, after)}
                                renderTask={renderCard}>
                                {showOther && (
                                    <div className="other-group">
                                        <button type="button" className="other-toggle" aria-expanded={otherOpen}
                                            onClick={() => toggleOther(day)}>
                                            <ChevronRightIcon size={14} className={otherOpen ? "chevron open" : "chevron"} />
                                            Other <span className="count">{otherTasks.length}</span>
                                        </button>
                                        {otherOpen && (
                                            <TaskList tasks={otherTasks} dragged={dragged} accepts={draggingOther}
                                                onDrop={(task, before, after) => board.moveTask(task, day, before, after)}
                                                renderTask={renderCard} />
                                        )}
                                    </div>
                                )}
                            </TaskList>
                        </section>
                    );
                })}
            </div>

            {board.openTask && (
                <TaskPanel task={board.openTask} goals={goals} onClose={() => board.setOpenId(null)} onChanged={board.load} />
            )}
            {showRecurring && (
                <RecurringPanel goals={goals} onClose={() => setShowRecurring(false)} onChanged={board.load} />
            )}
        </main>
    );
}
