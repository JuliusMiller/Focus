import { useEffect, useState } from "react";
import { api } from "../api";
import { NO_GOAL_COLOR } from "../colors";
import { formatDate, formatTime, toDateKey, todayKey } from "../dates";
import { useFocus, useNow } from "../focusContext";
import { defaultRule, describeRule } from "../repeat";
import type { Goal, Recurrence, RepeatRule, Task, TimeEntry } from "../types";
import { errorMessage, formatShort } from "../utils";
import { CalendarIcon, CheckIcon, ChevronDownIcon, ClockIcon, NoteIcon, RepeatIcon, TagIcon, TrashIcon } from "./Icons";
import Panel, { PanelHeader } from "./Panel";
import RepeatEditor from "./RepeatEditor";

interface Props {
    task: Task;
    goals: Goal[];
    onClose: () => void;
    onChanged: () => void;      // reload the page's data after a change
}

// Everything about one task, in a side panel: title, done, day, goal, repeat, time, notes.
// Changes save on their own.
export default function TaskPanel({ task, goals, onClose, onChanged }: Props) {
    const { current, refresh } = useFocus();
    const [title, setTitle] = useState(task.title);
    const [notes, setNotes] = useState(task.notes ?? "");
    const [entries, setEntries] = useState<TimeEntry[]>([]);
    const [rule, setRule] = useState<Recurrence | null>(null);
    const [ruleVersion, setRuleVersion] = useState(0);
    const [editingRepeat, setEditingRepeat] = useState(false);
    const [showSessions, setShowSessions] = useState(false);
    const [saveState, setSaveState] = useState<"" | "saving" | "saved">("");
    const [error, setError] = useState<string | null>(null);

    const goal = goals.find((g) => g.id === task.goal_id);
    const done = task.status === "done";
    // Goals to choose from: the active ones, plus the task's own goal if that one is achieved
    const goalChoices = goals.filter((g) => g.status === "active" || g.id === task.goal_id);
    // After "stop repeating" the old rule may still be in state for a moment
    const activeRule = task.recurrence_id === null ? null : rule;
    // A session that is still going counts up to now
    const now = useNow(entries.some((e) => e.ended_at === null));

    useEffect(() => {
        api.getTaskEntries(task.id).then(setEntries).catch(() => setEntries([]));
    }, [task.id, task.total_seconds]);

    useEffect(() => {
        if (task.recurrence_id === null) return;
        let stale = false;
        api.getRecurrence(task.recurrence_id)
            .then((r) => { if (!stale) setRule(r); })
            .catch(() => { if (!stale) setRule(null); });
        return () => { stale = true; };
    }, [task.recurrence_id, ruleVersion]);

    async function save(changes: Partial<Task>) {
        setSaveState("saving");
        try {
            await api.updateTask(task.id, changes);
            setSaveState("saved");
            setError(null);
            onChanged();
        } catch (err) {
            setSaveState("");
            setError(errorMessage(err));
        }
    }

    // Title and notes save when you leave the field (or close the panel)
    function saveText() {
        const changes: Partial<Task> = {};
        const trimmed = title.trim();
        if (trimmed === "") setTitle(task.title);
        else if (trimmed !== task.title) changes.title = trimmed;
        const newNotes = notes.trim() === "" ? null : notes;
        if (newNotes !== task.notes) changes.notes = newNotes;
        if (Object.keys(changes).length > 0) save(changes);
    }

    function close() {
        saveText();
        onClose();
    }

    async function toggleDone() {
        await save({ status: done ? "open" : "done" });
        if (current?.id === task.id) await refresh();
    }

    async function remove() {
        const question = task.recurrence_id !== null
            ? `Delete this copy of "${task.title}"? It keeps repeating on other days.`
            : `Delete "${task.title}"?`;
        if (!confirm(question)) return;
        try {
            await api.deleteTask(task.id);
            if (current?.id === task.id) await refresh();
            onChanged();
            onClose();
        } catch (err) {
            setError(errorMessage(err));
        }
    }

    async function saveRule(newRule: RepeatRule) {
        if (activeRule) await api.updateRecurrence(activeRule.id, newRule, todayKey(), task.id);
        else await api.createRecurrence(task.id, newRule);
        setEditingRepeat(false);
        setRuleVersion((v) => v + 1);
        onChanged();   // the reload creates the copies
    }

    async function stopRepeating() {
        if (!activeRule) return;
        await api.deleteRecurrence(activeRule.id, todayKey(), task.id);
        setEditingRepeat(false);
        onChanged();
    }

    const status = saveState === "saving" ? "Saving…" : saveState === "saved" ? <><CheckIcon size={13} /> Saved</> : null;

    return (
        <Panel label={`Task: ${task.title}`} onClose={close}>
            <PanelHeader kind="Task" color={goal?.color} status={status} onClose={close} />
            <div className="panel-body">
                <textarea className={done ? "panel-title is-done" : "panel-title"} rows={2} value={title} aria-label="Title"
                    onChange={(e) => setTitle(e.target.value)} onBlur={saveText}
                    onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); e.currentTarget.blur(); } }} />

                <button type="button" className={done ? "done-toggle on" : "done-toggle"} aria-pressed={done} onClick={toggleDone}>
                    <CheckIcon size={16} strokeWidth={2.5} />
                    {done ? "Done · tap to reopen" : "Mark as done"}
                </button>

                <div className="props">
                    <div className="prop">
                        <span className="prop-name"><CalendarIcon size={16} /> Day</span>
                        <input type="date" className="input" value={task.planned_date} aria-label="Day"
                            onChange={(e) => { if (e.target.value) save({ planned_date: e.target.value }); }} />
                    </div>

                    <div className="prop">
                        <span className="prop-name"><TagIcon size={16} /> Goal</span>
                        <span className="select-with-dot">
                            <span className="dot" style={{ background: goal?.color ?? NO_GOAL_COLOR }} />
                            <select className="input" value={task.goal_id ?? ""} aria-label="Goal"
                                onChange={(e) => save({ goal_id: e.target.value === "" ? null : Number(e.target.value) })}>
                                <option value="">No goal</option>
                                {goalChoices.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
                            </select>
                        </span>
                    </div>

                    <div className="prop">
                        <span className="prop-name"><RepeatIcon size={16} /> Repeats</span>
                        <button type="button" className="prop-button" aria-expanded={editingRepeat}
                            onClick={() => setEditingRepeat(!editingRepeat)}>
                            {activeRule ? describeRule(activeRule) : "Never"}
                            <ChevronDownIcon size={16} className={editingRepeat ? "chevron flipped" : "chevron"} />
                        </button>
                    </div>
                    {editingRepeat && (
                        <RepeatEditor initial={activeRule ?? defaultRule(task.planned_date)} existing={activeRule !== null}
                            onSave={saveRule} onStop={stopRepeating} onCancel={() => setEditingRepeat(false)} />
                    )}

                    <div className="prop">
                        <span className="prop-name"><ClockIcon size={16} /> Time spent</span>
                        <button type="button" className="prop-button" aria-expanded={showSessions} disabled={entries.length === 0}
                            onClick={() => setShowSessions(!showSessions)}>
                            {formatShort(task.total_seconds)}
                            {entries.length > 0 && <span className="muted"> · {entries.length} {entries.length === 1 ? "session" : "sessions"}</span>}
                            {entries.length > 0 && <ChevronDownIcon size={16} className={showSessions ? "chevron flipped" : "chevron"} />}
                        </button>
                    </div>
                    {showSessions && (
                        <ul className="sessions">
                            {entries.map((entry) => {
                                const end = entry.ended_at ? Date.parse(entry.ended_at) : now;
                                return (
                                    <li key={entry.id}>
                                        <span className="muted">{formatDate(toDateKey(new Date(entry.started_at)))}</span>
                                        <span>{formatTime(entry.started_at)} – {entry.ended_at ? formatTime(entry.ended_at) : "now"}</span>
                                        <span>{formatShort((end - Date.parse(entry.started_at)) / 1000)}</span>
                                    </li>
                                );
                            })}
                        </ul>
                    )}
                </div>

                <label className="field-block grow">
                    <span className="field-label"><NoteIcon size={16} /> Notes</span>
                    <textarea className="input notes-box" placeholder="Anything to remember for this task…" value={notes}
                        onChange={(e) => setNotes(e.target.value)} onBlur={saveText} />
                </label>
                {error && <p className="error">{error}</p>}
            </div>

            <footer className="panel-foot">
                <button type="button" className="btn btn-ghost btn-danger" onClick={remove}>
                    <TrashIcon size={16} /> Delete task
                </button>
            </footer>
        </Panel>
    );
}
