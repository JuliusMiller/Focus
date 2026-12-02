// Days are passed around as 'YYYY-MM-DD' strings in local time ("date keys").
// They sort correctly as text and are what <input type="date"> uses.

export function toDateKey(d: Date): string {
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function fromDateKey(key: string): Date {
    const [year, month, day] = key.split("-").map(Number);
    return new Date(year, month - 1, day);
}

export function todayKey(): string {
    return toDateKey(new Date());
}

export function addDays(d: Date, days: number): Date {
    const result = new Date(d);
    result.setDate(result.getDate() + days);
    return result;
}

export function addDaysToKey(key: string, days: number): string {
    return toDateKey(addDays(fromDateKey(key), days));
}

export function startOfWeek(d: Date): Date {
    const result = new Date(d);
    result.setHours(0, 0, 0, 0);
    result.setDate(result.getDate() - weekdayIndex(result));
    return result;
}

// 0 = Monday … 6 = Sunday
export function weekdayIndex(d: Date): number {
    return (d.getDay() + 6) % 7;
}

// Seconds of [start, end) that fall into each of `count` periods of `days` days, the first starting at `first`
export function splitIntoPeriods(start: Date, end: Date, first: Date, count: number, days: number): number[] {
    const result = new Array<number>(count).fill(0);
    for (let i = 0; i < count; i++) {
        const periodStart = addDays(first, i * days).getTime();
        const periodEnd = addDays(first, (i + 1) * days).getTime();

        const overlap = Math.min(end.getTime(), periodEnd) - Math.max(start.getTime(), periodStart);
        if (overlap > 0) result[i] = overlap / 1000;
    }
    return result;
}

export function splitIntoDays(start: Date, end: Date, weekStart: Date): number[] {
    return splitIntoPeriods(start, end, weekStart, 7, 1);
}

// --- Text (English, like the rest of the app) ---

// "Monday, November 30"
export function formatLongDay(d: Date): string {
    return d.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });
}

// "Nov 30, 2026"
export function formatDate(key: string): string {
    return fromDateKey(key).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

// "Nov 30"
export function formatShortDay(d: Date): string {
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

// "Nov 30 – Dec 6"
export function formatWeekRange(weekStart: Date): string {
    return `${formatShortDay(weekStart)} – ${formatShortDay(addDays(weekStart, 6))}`;
}

// "December 2026"
export function formatMonth(key: string): string {
    return fromDateKey(key).toLocaleDateString("en-US", { month: "long", year: "numeric" });
}

// "Mon"
export function weekdayShort(key: string): string {
    return fromDateKey(key).toLocaleDateString("en-US", { weekday: "short" });
}

// "16:12:15"
export function formatTime(iso: string): string {
    return new Date(iso).toLocaleTimeString("en-GB");
}

// "Today", "Tomorrow", "Wed, Dec 2"
export function dayLabel(key: string, today: string): string {
    if (key === today) return "Today";
    if (key === addDaysToKey(today, 1)) return "Tomorrow";
    return fromDateKey(key).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
}
