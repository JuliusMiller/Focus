import { useState } from "react";
import { addDaysToKey } from "../dates";
import { WEEKDAY_FULL, WEEKDAY_LETTERS, describeRule, isoWeekday } from "../repeat";
import type { Pin, RepeatEnd, RepeatRule, RepeatUnit } from "../types";
import { errorMessage } from "../utils";

type Preset = "daily" | "weekdays" | "weekly" | "monthly" | "custom";

const PRESETS: { key: Preset; label: string }[] = [
    { key: "daily", label: "Daily" },
    { key: "weekdays", label: "Weekdays" },
    { key: "weekly", label: "Weekly" },
    { key: "monthly", label: "Monthly" },
    { key: "custom", label: "Custom" },
];

const UNITS: RepeatUnit[] = ["day", "week", "month", "year"];

// Which preset an existing rule is
function presetOf(rule: RepeatRule): Preset {
    if (rule.every !== 1) return "custom";
    if (rule.unit === "day") return "daily";
    if (rule.unit === "week") return rule.weekdays.join() === "1,2,3,4,5" ? "weekdays" : "weekly";
    if (rule.unit === "month") return "monthly";
    return "custom";
}

interface Props {
    initial: RepeatRule;
    existing: boolean;          // changing a rule that exists → "Stop repeating" is offered
    onSave: (rule: RepeatRule) => Promise<void>;
    onStop?: () => Promise<void>;
    onCancel: () => void;
}

// How often a task repeats: a preset (daily, weekdays, …) or a custom rule, from a day, until an end
export default function RepeatEditor({ initial, existing, onSave, onStop, onCancel }: Props) {
    const [preset, setPreset] = useState<Preset>(existing ? presetOf(initial) : "weekly");
    const [everyText, setEveryText] = useState(String(initial.every));
    const [unit, setUnit] = useState<RepeatUnit>(initial.unit);
    const [weekdays, setWeekdays] = useState<number[]>(
        initial.weekdays.length > 0 ? initial.weekdays : [isoWeekday(initial.start_date)]);
    const [startDate, setStartDate] = useState(initial.start_date);
    const [endType, setEndType] = useState<RepeatEnd>(initial.end_type);
    const [endDate, setEndDate] = useState(initial.end_date ?? addDaysToKey(initial.start_date, 30));
    const [countText, setCountText] = useState(String(initial.end_count ?? 10));
    const [pin, setPin] = useState<Pin>(initial.pin);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);

    // The rule that the choices add up to
    const ruleUnit: RepeatUnit =
        preset === "daily" ? "day" :
        preset === "weekdays" || preset === "weekly" ? "week" :
        preset === "monthly" ? "month" : unit;
    const every = preset === "custom" ? Number(everyText) : 1;
    const count = Number(countText);
    const rule: RepeatRule = {
        every,
        unit: ruleUnit,
        weekdays: ruleUnit !== "week" ? [] : preset === "weekdays" ? [1, 2, 3, 4, 5] : weekdays,
        start_date: startDate,
        end_type: endType,
        end_date: endType === "on" ? endDate : null,
        end_count: endType === "after" ? count : null,
        pin,
    };
    const problem =
        !Number.isInteger(every) || every < 1 || every > 365 ? "Repeat every 1 to 365." :
        endType === "on" && endDate < startDate ? "The end date has to be after the first day." :
        endType === "after" && (!Number.isInteger(count) || count < 1) ? "Repeat at least once." :
        null;
    const showDays = ruleUnit === "week" && preset !== "weekdays";

    function toggleDay(day: number) {
        if (weekdays.includes(day)) {
            if (weekdays.length > 1) setWeekdays(weekdays.filter((d) => d !== day));   // keep at least one
        } else {
            setWeekdays([...weekdays, day].sort((a, b) => a - b));
        }
    }

    async function run(action: () => Promise<void>) {
        setBusy(true);
        setError(null);
        try {
            await action();    // the parent closes the editor when it worked
        } catch (err) {
            setError(errorMessage(err));
            setBusy(false);
        }
    }

    return (
        <div className="repeat-editor">
            <div className="preset-row" role="radiogroup" aria-label="How often">
                {PRESETS.map((p) => (
                    <button type="button" key={p.key} role="radio" aria-checked={preset === p.key}
                        className={preset === p.key ? "preset on" : "preset"} onClick={() => setPreset(p.key)}>
                        {p.label}
                    </button>
                ))}
            </div>

            {preset === "custom" && (
                <div className="editor-line">
                    <span>Every</span>
                    <input type="number" className="input number-input" min={1} max={365} value={everyText}
                        aria-label="Every how many" onChange={(e) => setEveryText(e.target.value)} />
                    <select className="input" value={unit} aria-label="Unit" onChange={(e) => setUnit(e.target.value as RepeatUnit)}>
                        {UNITS.map((u) => <option key={u} value={u}>{every === 1 ? u : `${u}s`}</option>)}
                    </select>
                </div>
            )}

            {showDays && (
                <div className="day-dots" role="group" aria-label="On these days">
                    {WEEKDAY_LETTERS.map((letter, i) => (
                        <button type="button" key={WEEKDAY_FULL[i]} aria-label={WEEKDAY_FULL[i]} aria-pressed={weekdays.includes(i + 1)}
                            className={weekdays.includes(i + 1) ? "day-dot on" : "day-dot"} onClick={() => toggleDay(i + 1)}>
                            {letter}
                        </button>
                    ))}
                </div>
            )}

            <div className="editor-fields">
                <label>
                    <span>First day</span>
                    <input type="date" className="input" value={startDate}
                        onChange={(e) => { if (e.target.value) setStartDate(e.target.value); }} />
                </label>
                <label>
                    <span>Runs</span>
                    <select className="input" value={endType} onChange={(e) => setEndType(e.target.value as RepeatEnd)}>
                        <option value="never">Forever</option>
                        <option value="on">Until a date</option>
                        <option value="after">A number of times</option>
                    </select>
                </label>
                {endType === "on" && (
                    <label>
                        <span>Last day</span>
                        <input type="date" className="input" value={endDate} min={startDate}
                            onChange={(e) => { if (e.target.value) setEndDate(e.target.value); }} />
                    </label>
                )}
                {endType === "after" && (
                    <label>
                        <span>Times</span>
                        <input type="number" className="input" min={1} value={countText} onChange={(e) => setCountText(e.target.value)} />
                    </label>
                )}
                <label>
                    <span>In its day</span>
                    <select className="input" value={pin} onChange={(e) => setPin(e.target.value as Pin)}>
                        <option value="none">Where it lands</option>
                        <option value="top">Always first</option>
                        <option value="bottom">Always last</option>
                    </select>
                </label>
            </div>

            <p className={problem ? "editor-summary error" : "editor-summary"}>{problem ?? describeRule(rule)}</p>
            {error && <p className="error small">{error}</p>}

            <div className="editor-actions">
                {existing && onStop && (
                    <button type="button" className="btn btn-ghost btn-danger small" disabled={busy} onClick={() => run(onStop)}>
                        Stop repeating
                    </button>
                )}
                <span className="spacer" />
                <button type="button" className="btn btn-ghost small" onClick={onCancel}>Cancel</button>
                <button type="button" className="btn btn-primary small" disabled={busy || problem !== null}
                    onClick={() => run(() => onSave(rule))}>
                    {existing ? "Update" : "Repeat it"}
                </button>
            </div>
        </div>
    );
}
