import { useEffect, useState } from "react";
import type { Task } from "./types";

// What Home and Plan hide. Saved in the browser, so both pages (and the next visit) share it.
export interface ViewSettings {
    hiddenGoalIds: number[];   // filter button: goals whose tasks are hidden
    hideDone: boolean;         // filter button: hide completed tasks
    hideOther: boolean;        // eye button: hide tasks without a goal
}

const KEY = "focus.view";
const DEFAULTS: ViewSettings = { hiddenGoalIds: [], hideDone: false, hideOther: false };

function loadSettings(): ViewSettings {
    try {
        return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") };
    } catch {
        return DEFAULTS;
    }
}

export function useViewSettings() {
    const [settings, setSettings] = useState(loadSettings);

    useEffect(() => {
        localStorage.setItem(KEY, JSON.stringify(settings));
    }, [settings]);

    const update = (changes: Partial<ViewSettings>) => setSettings((prev) => ({ ...prev, ...changes }));
    return [settings, update] as const;
}

// Does the filter let this task through? ("Other" tasks are handled by the eye button separately)
export function passesFilter(task: Task, view: ViewSettings): boolean {
    if (view.hideDone && task.status === "done") return false;
    return task.goal_id === null || !view.hiddenGoalIds.includes(task.goal_id);
}
