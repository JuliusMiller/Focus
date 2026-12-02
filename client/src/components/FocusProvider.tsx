import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { api } from "../api";
import { FocusContext, LAST_TASK_KEY } from "../focusContext";
import type { CurrentFocus } from "../types";

// Keeps track of the running timer for the whole app, so every page (and the nav) sees it
export default function FocusProvider({ children }: { children: ReactNode }) {
    const [current, setCurrent] = useState<CurrentFocus | null>(null);

    const refresh = useCallback(async () => {
        setCurrent(await api.getCurrent());
    }, []);

    const start = useCallback(async (taskId: number) => {
        await api.startFocus(taskId);
        localStorage.setItem(LAST_TASK_KEY, String(taskId));
        await refresh();
    }, [refresh]);

    const pause = useCallback(async () => {
        await api.pauseFocus();
        await refresh();
    }, [refresh]);

    // Load once when the app opens (pages show their own errors if the server is down)
    useEffect(() => {
        api.getCurrent().then(setCurrent).catch(() => {});
    }, []);

    const value = useMemo(() => ({ current, refresh, start, pause }), [current, refresh, start, pause]);
    return <FocusContext.Provider value={value}>{children}</FocusContext.Provider>;
}
