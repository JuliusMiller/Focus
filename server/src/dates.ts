// Days are stored as 'YYYY-MM-DD' strings ("date keys"). They sort correctly as plain
// text, and the maths below runs in UTC so daylight saving time never shifts a day.

const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;

// The first day the app accepts. An earlier date is most likely a typo (a year typed as 0202),
// and a task repeating since the year 1 would make every sync slow.
const FIRST_DAY = "2000-01-01";

export function isDateKey(value: unknown): value is string {
    if (typeof value !== "string" || !DATE_KEY.test(value) || value < FIRST_DAY) return false;
    const date = parseKey(value);
    // Rejects days that don't exist, like 2026-02-30
    return !Number.isNaN(date.getTime()) && toKey(date) === value;
}

export function parseKey(key: string): Date {
    return new Date(`${key}T00:00:00Z`);
}

export function toKey(date: Date): string {
    return date.toISOString().slice(0, 10);
}

export function addDays(key: string, days: number): string {
    const date = parseKey(key);
    date.setUTCDate(date.getUTCDate() + days);
    return toKey(date);
}

// Today on this computer (the server runs on the same machine as the browser)
export function localToday(): string {
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}
