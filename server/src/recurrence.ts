import { isDateKey, parseKey, toKey } from "./dates.js";

export type RepeatUnit = "day" | "week" | "month" | "year";
export type RepeatEnd = "never" | "on" | "after";
export type Pin = "none" | "top" | "bottom";

export interface RepeatRule {
    every: number;              // every N units
    unit: RepeatUnit;
    weekdays: number[];         // only for "week": 1 = Monday … 7 = Sunday
    start_date: string;
    end_type: RepeatEnd;
    end_date: string | null;    // end_type "on": last possible day
    end_count: number | null;   // end_type "after": how many times in total
    pin: Pin;                   // copies always sit at the top/bottom of their day
}

// A row of the recurrences table
export interface RecurrenceRow extends Omit<RepeatRule, "weekdays"> {
    id: number;
    title: string;
    notes: string | null;
    goal_id: number | null;
    weekdays: string | null;    // stored as text: "1,3"
    generated_until: string | null;
    created_at: string;
}

// What the API sends: weekdays as a list of numbers
export function toApi(row: RecurrenceRow) {
    return { ...row, weekdays: row.weekdays ? row.weekdays.split(",").map(Number) : [] };
}

// Checks a request body and turns it into a rule, or returns an error message
export function parseRule(body: Record<string, unknown>): RepeatRule | string {
    const { every, unit, start_date, end_date, end_count } = body;
    const weekdays = body.weekdays ?? [];
    const end_type = body.end_type ?? "never";
    const pin = body.pin ?? "none";

    if (typeof every !== "number" || !Number.isInteger(every) || every < 1 || every > 365) {
        return "every must be a whole number from 1 to 365";
    }
    if (unit !== "day" && unit !== "week" && unit !== "month" && unit !== "year") {
        return "unit must be day, week, month or year";
    }
    if (!Array.isArray(weekdays) || !weekdays.every((d) => Number.isInteger(d) && d >= 1 && d <= 7)) {
        return "weekdays must be numbers from 1 (Monday) to 7 (Sunday)";
    }
    if (!isDateKey(start_date)) return "start_date must be a date like 2026-11-30";
    if (end_type !== "never" && end_type !== "on" && end_type !== "after") {
        return "end_type must be never, on or after";
    }
    if (end_type === "on" && !(isDateKey(end_date) && end_date >= start_date)) {
        return "end_date must be a date on or after start_date";
    }
    if (end_type === "after" && !(typeof end_count === "number" && Number.isInteger(end_count) && end_count >= 1)) {
        return "end_count must be a whole number of at least 1";
    }
    if (pin !== "none" && pin !== "top" && pin !== "bottom") return "pin must be none, top or bottom";

    return {
        every,
        unit,
        weekdays: unit === "week" ? [...new Set(weekdays as number[])].sort((a, b) => a - b) : [],
        start_date,
        end_type,
        end_date: end_type === "on" ? (end_date as string) : null,
        end_count: end_type === "after" ? (end_count as number) : null,
        pin,
    };
}

// Every day the rule falls on, from its start date up to and including `until`
export function occurrences(rule: RepeatRule, until: string): string[] {
    const last = rule.end_type === "on" && rule.end_date !== null && rule.end_date < until ? rule.end_date : until;
    const maxCount = rule.end_type === "after" ? (rule.end_count ?? 0) : Infinity;
    const start = parseKey(rule.start_date);
    const dates: string[] = [];

    // Adds one candidate day. Returns false once we're past the end, so the loops stop.
    const add = (date: Date): boolean => {
        const key = toKey(date);
        if (key > last || dates.length >= maxCount) return false;
        if (key >= rule.start_date) dates.push(key);
        return true;
    };

    if (rule.unit === "day") {
        let i = 0;
        while (add(shiftDays(start, i * rule.every))) i++;
    } else if (rule.unit === "week") {
        // Days of the start date's week, then every N weeks after it
        const days = rule.weekdays.length > 0 ? rule.weekdays : [weekday(start)];
        const monday = shiftDays(start, 1 - weekday(start));
        let week = 0;
        while (days.every((day) => add(shiftDays(monday, week * 7 + day - 1)))) week += rule.every;
    } else {
        const months = rule.unit === "month" ? rule.every : rule.every * 12;
        let i = 0;
        while (add(shiftMonths(start, i * months))) i++;
    }
    return dates;
}

const DAY_MS = 86_400_000;

function shiftDays(date: Date, days: number): Date {
    return new Date(date.getTime() + days * DAY_MS);
}

// 1 = Monday … 7 = Sunday
function weekday(date: Date): number {
    return ((date.getUTCDay() + 6) % 7) + 1;
}

// Same day of the month, N months later. The 31st becomes the 30th in a 30-day month
// (and Feb 29 becomes Feb 28 when the year has no leap day).
function shiftMonths(date: Date, months: number): Date {
    const year = date.getUTCFullYear();
    const month = date.getUTCMonth() + months;
    const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
    return new Date(Date.UTC(year, month, Math.min(date.getUTCDate(), daysInMonth)));
}
