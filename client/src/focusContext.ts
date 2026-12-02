import { createContext, useContext, useEffect, useState } from "react";
import type { CurrentFocus } from "./types";

// The running timer, shared by every page (see components/FocusProvider.tsx)
export interface FocusState {
    current: CurrentFocus | null;             // the task whose timer is running, or null
    refresh: () => Promise<void>;             // ask the server again
    start: (taskId: number) => Promise<void>; // stops any other timer first (server side)
    pause: () => Promise<void>;
}

export const FocusContext = createContext<FocusState | null>(null);

export function useFocus(): FocusState {
    const value = useContext(FocusContext);
    if (!value) throw new Error("useFocus must be used inside <FocusProvider>");
    return value;
}

// The task the Focus page shows when no timer runs: the last one started or picked
export const LAST_TASK_KEY = "focus.selectedTaskId";

// The current time, updated every second while `active` is true
export function useNow(active: boolean): number {
    const [now, setNow] = useState(() => Date.now());

    useEffect(() => {
        if (!active) return;
        const tick = () => setNow(Date.now());
        tick();
        const id = setInterval(tick, 1000);
        return () => clearInterval(id);
    }, [active]);

    return now;
}

function elapsed(current: CurrentFocus, now: number): number {
    return Math.max(0, now - Date.parse(current.started_at)) / 1000;
}

// Seconds logged on the running task in total, counting up live
export function runningSeconds(current: CurrentFocus, now: number): number {
    return current.total_seconds + elapsed(current, now);
}

// Seconds in the running session (what the focus clock shows), counting up live
export function sessionSeconds(current: CurrentFocus, now: number): number {
    return current.session_seconds + elapsed(current, now);
}
