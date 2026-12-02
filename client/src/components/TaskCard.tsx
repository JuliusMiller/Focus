import { useRef, type CSSProperties, type DragEvent } from "react";
import { NO_GOAL_COLOR } from "../colors";
import { runningSeconds, useFocus, useNow } from "../focusContext";
import type { Goal, Task } from "../types";
import { formatClock } from "../utils";
import CheckButton from "./CheckButton";
import GoalChip from "./GoalChip";
import { GripIcon, MoreIcon, PauseIcon, PlayIcon, RepeatIcon } from "./Icons";

interface Props {
    task: Task;
    goal: Goal | undefined;
    showTimer?: boolean;        // Home: logged time + play button. The Plan board leaves them out.
    dragging: boolean;          // this card is the one being dragged
    onToggleDone: () => void;
    onOpen: () => void;
    onPlay?: () => void;
    onDragStart: () => void;
    onDragEnd: () => void;
}

export default function TaskCard({
    task, goal, showTimer = false, dragging, onToggleDone, onOpen, onPlay, onDragStart, onDragEnd,
}: Props) {
    const { current } = useFocus();
    const dragTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
    const running = current?.id === task.id;
    const now = useNow(running);
    const seconds = running && current ? runningSeconds(current, now) : task.total_seconds;
    const done = task.status === "done";

    function handleDragStart(e: DragEvent) {
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("text/plain", String(task.id));   // Firefox only starts a drag with data
        // Wait a moment: the browser first takes its picture of the card, then the card dims
        dragTimer.current = setTimeout(onDragStart, 0);
    }

    function handleDragEnd() {
        clearTimeout(dragTimer.current);   // a very quick drag can end before it "started"
        onDragEnd();
    }

    const classes = ["task-card", done && "is-done", running && "is-running", dragging && "is-dragging"]
        .filter(Boolean).join(" ");

    return (
        <li className={classes} style={{ "--goal-color": goal?.color ?? "transparent" } as CSSProperties}
            data-task-id={task.id} draggable onDragStart={handleDragStart} onDragEnd={handleDragEnd} onClick={onOpen}>
            <span className="task-grip" aria-hidden="true"><GripIcon size={14} /></span>
            <div className="task-body">
                <span className="task-title">{task.title}</span>
                <div className="task-meta">
                    <CheckButton done={done} color={goal?.color ?? NO_GOAL_COLOR} onToggle={onToggleDone} />
                    <GoalChip goal={goal} />
                    {task.recurrence_id !== null && (
                        <span className="task-repeat" title="Repeats"><RepeatIcon size={13} /></span>
                    )}
                    {showTimer && seconds >= 1 && (
                        <span className={running ? "task-time running" : "task-time"}>{formatClock(seconds)}</span>
                    )}
                    {showTimer && !done && onPlay && (
                        <button type="button" className={running ? "play-btn running" : "play-btn"}
                            aria-label={running ? "Pause timer" : "Start timer"}
                            onClick={(e) => { e.stopPropagation(); onPlay(); }}>
                            {running ? <PauseIcon size={11} /> : <PlayIcon size={11} />}
                        </button>
                    )}
                </div>
            </div>
            <button type="button" className="task-more" aria-label={`Open ${task.title}`}
                onClick={(e) => { e.stopPropagation(); onOpen(); }}>
                <MoreIcon size={14} />
            </button>
        </li>
    );
}
