// Timer text: "0:13" and "12:34" under an hour, "1:05:00" from an hour on
export function formatClock(totalSeconds: number): string {
    const total = Math.max(0, Math.floor(totalSeconds));
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    const pad = (n: number) => String(n).padStart(2, "0");
    return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}

// Short duration: "0h", "<1m", "45m", "2h", "2h 05m"
export function formatShort(totalSeconds: number): string {
    const total = Math.round(totalSeconds);
    if (total <= 0) return "0h";
    if (total < 60) return "<1m";
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    if (h === 0) return `${m}m`;
    return m === 0 ? `${h}h` : `${h}h ${String(m).padStart(2, "0")}m`;
}

export function errorMessage(err: unknown): string {
    return err instanceof Error ? err.message : String(err);
}
