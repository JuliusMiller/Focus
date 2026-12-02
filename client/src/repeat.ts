import { addDaysToKey, formatDate, fromDateKey } from "./dates";
import type { RepeatRule } from "./types";

// Weekdays; index 0 = Monday (= weekday 1)
export const WEEKDAY_LETTERS = ["M", "T", "W", "T", "F", "S", "S"];
export const WEEKDAY_FULL = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const WEEKDAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

// 1 = Monday … 7 = Sunday
export function isoWeekday(key: string): number {
    return ((fromDateKey(key).getDay() + 6) % 7) + 1;
}

// What the repeat window starts with for a task planned on `day`
export function defaultRule(day: string): RepeatRule {
    return {
        every: 1,
        unit: "week",
        weekdays: [isoWeekday(day)],
        start_date: day,
        end_type: "never",
        end_date: addDaysToKey(day, 30),
        end_count: 10,
        pin: "none",
    };
}

// "Every day", "Every 2 weeks on Mon, Wed", "Every month on the 30th", "Every year on Nov 30, 3 times"
export function describeRule(rule: RepeatRule): string {
    let text = rule.every === 1 ? `Every ${rule.unit}` : `Every ${rule.every} ${rule.unit}s`;

    if (rule.unit === "week") {
        const days = rule.weekdays.length > 0 ? rule.weekdays : [isoWeekday(rule.start_date)];
        if (rule.every === 1 && days.join() === "1,2,3,4,5") text = "Every weekday";
        else if (rule.every === 1 && days.length === 7) text = "Every day";
        else text += ` on ${days.map((d) => WEEKDAY_NAMES[d - 1]).join(", ")}`;
    } else if (rule.unit === "month") {
        text += ` on the ${ordinal(fromDateKey(rule.start_date).getDate())}`;
    } else if (rule.unit === "year") {
        text += ` on ${fromDateKey(rule.start_date).toLocaleDateString("en-US", { month: "short", day: "numeric" })}`;
    }

    if (rule.end_type === "on" && rule.end_date) text += `, until ${formatDate(rule.end_date)}`;
    if (rule.end_type === "after" && rule.end_count) text += `, ${rule.end_count} ${rule.end_count === 1 ? "time" : "times"}`;
    return text;
}

// 1st, 2nd, 3rd, 4th … 11th, 12th, 13th … 21st
function ordinal(n: number): string {
    const teens = n % 100 >= 11 && n % 100 <= 13;
    const suffix = teens ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th");
    return `${n}${suffix}`;
}
