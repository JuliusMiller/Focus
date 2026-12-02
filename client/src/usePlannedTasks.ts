import { useCallback, useEffect, useState } from "react";
import { api } from "./api";
import { todayKey } from "./dates";
import { useFocus } from "./focusContext";
import { positionBetween } from "./order";
import type { Goal, Placement, Task } from "./types";
import { errorMessage } from "./utils";

// Shared by Home and Plan: the tasks planned from `from` to `to` (date keys), all goals,
// and the actions both pages need. Every change reloads the list afterwards.
export function usePlannedTasks(from: string, to: string) {
    const { current, refresh: refreshFocus } = useFocus();
    const [tasks, setTasks] = useState<Task[]>([]);
    const [goals, setGoals] = useState<Goal[]>([]);
    const [error, setError] = useState<string | null>(null);
    const [dragged, setDragged] = useState<Task | null>(null);   // card being dragged right now
    const [openId, setOpenId] = useState<number | null>(null);   // task shown in the task window

    const load = useCallback(async () => {
        try {
            // First: unfinished tasks move to today, repeating tasks get their copies up to `to`
            const today = todayKey();
            await api.syncTasks(today, to < today ? today : to);
            const [g, t] = await Promise.all([api.getGoals(), api.getTasks({ from, to })]);
            setGoals(g);
            setTasks(t);
            setError(null);
        } catch (err) {
            setError(errorMessage(err));
        }
    }, [from, to]);

    useEffect(() => {
        // oxlint-disable-next-line react/set-state-in-effect -- load() only sets state after its request
        load();
    }, [load]);

    async function addTask(day: string, title: string, goalId: number | null, placement: Placement) {
        try {
            await api.createTask({ title, goal_id: goalId, planned_date: day, placement });
            await load();
        } catch (err) {
            setError(errorMessage(err));
            throw err;   // so the add bar keeps the text
        }
    }

    async function toggleDone(task: Task) {
        try {
            await api.updateTask(task.id, { status: task.status === "done" ? "open" : "done" });
            if (current?.id === task.id) await refreshFocus();   // finishing a task stops its timer
        } catch (err) {
            setError(errorMessage(err));
        }
        await load();
    }

    // Drag and drop: show the new spot right away, then save it
    function moveTask(task: Task, day: string, before: Task | undefined, after: Task | undefined) {
        const position = positionBetween(before, after);
        // The drag ends here: the card moves to a new list, so its own "dragend" event never arrives
        setDragged(null);
        setTasks((prev) => prev.map((t) => (t.id === task.id ? { ...t, planned_date: day, position } : t)));
        api.updateTask(task.id, { planned_date: day, position }).catch((err) => {
            setError(errorMessage(err));
            load();
        });
    }

    const openTask = tasks.find((t) => t.id === openId) ?? null;

    return {
        tasks, goals, error, setError, load, addTask, toggleDone, moveTask,
        dragged, setDragged, openTask, setOpenId,
    };
}
