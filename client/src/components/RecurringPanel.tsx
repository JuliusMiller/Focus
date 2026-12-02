import { useCallback, useEffect, useState } from "react";
import { api } from "../api";
import { NO_GOAL_COLOR } from "../colors";
import { todayKey } from "../dates";
import { describeRule } from "../repeat";
import type { Goal, Recurrence, RepeatRule } from "../types";
import { errorMessage } from "../utils";
import { RepeatIcon } from "./Icons";
import Panel, { PanelHeader } from "./Panel";
import RepeatEditor from "./RepeatEditor";

interface Props {
    goals: Goal[];
    onClose: () => void;
    onChanged: () => void;      // reload the plan after a change
}

// Every repeating task in one list. A rule is changed right in its row.
export default function RecurringPanel({ goals, onClose, onChanged }: Props) {
    const [rules, setRules] = useState<Recurrence[] | null>(null);
    const [editingId, setEditingId] = useState<number | null>(null);
    const [error, setError] = useState<string | null>(null);

    const load = useCallback(async () => {
        try {
            setRules(await api.getRecurrences());
        } catch (err) {
            setError(errorMessage(err));
        }
    }, []);

    useEffect(() => {
        // oxlint-disable-next-line react/set-state-in-effect -- load() only sets state after its request
        load();
    }, [load]);

    async function afterChange() {
        setEditingId(null);
        await load();
        onChanged();
    }

    async function stop(rule: Recurrence) {
        if (!confirm(`Stop repeating "${rule.title}"? Upcoming copies are removed; today's and finished ones stay.`)) return;
        await api.deleteRecurrence(rule.id, todayKey());
        await afterChange();
    }

    return (
        <Panel label="Recurring tasks" onClose={onClose}>
            <PanelHeader kind="Recurring tasks" onClose={onClose} />
            <div className="panel-body">
                {error && <p className="error">{error}</p>}
                {rules !== null && rules.length === 0 && (
                    <p className="empty">Nothing repeats yet. Open a task and set "Repeats".</p>
                )}
                <ul className="recurring-list">
                    {rules?.map((rule) => {
                        const goal = goals.find((g) => g.id === rule.goal_id);
                        return (
                            <li key={rule.id} className="recurring-item">
                                <div className="recurring-row">
                                    <span className="recurring-icon" style={{ color: goal?.color ?? NO_GOAL_COLOR }}>
                                        <RepeatIcon size={16} />
                                    </span>
                                    <span className="recurring-text">
                                        <span className="recurring-title">{rule.title}</span>
                                        <span className="muted small">{describeRule(rule)}{goal ? ` · ${goal.name}` : ""}</span>
                                    </span>
                                    <button type="button" className="btn btn-ghost small" aria-expanded={editingId === rule.id}
                                        onClick={() => setEditingId(editingId === rule.id ? null : rule.id)}>
                                        {editingId === rule.id ? "Close" : "Change"}
                                    </button>
                                </div>
                                {editingId === rule.id && (
                                    <RepeatEditor initial={rule} existing
                                        onSave={async (next: RepeatRule) => { await api.updateRecurrence(rule.id, next, todayKey()); await afterChange(); }}
                                        onStop={() => stop(rule)}
                                        onCancel={() => setEditingId(null)} />
                                )}
                            </li>
                        );
                    })}
                </ul>
            </div>
        </Panel>
    );
}
