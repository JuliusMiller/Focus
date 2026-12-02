import { useState, type CSSProperties } from "react";
import { api } from "../api";
import { GOAL_COLORS } from "../colors";
import { DEFAULT_GOAL_ICON, GOAL_ICONS } from "../goalIcons";
import type { Goal } from "../types";
import { errorMessage } from "../utils";
import GoalIcon from "./GoalIcon";
import { MinusIcon, PlusIcon, TrashIcon, TrophyIcon } from "./Icons";
import Panel, { PanelHeader } from "./Panel";

interface Props {
    goal: Goal | null;          // null = a new goal
    usedColors: string[];
    onClose: () => void;
    onSaved: () => void;
}

// Create or change a goal in a side panel. The card at the top shows how it will look.
export default function GoalPanel({ goal, usedColors, onClose, onSaved }: Props) {
    const firstFreeColor = (GOAL_COLORS.find((c) => !usedColors.includes(c.hex)) ?? GOAL_COLORS[0]).hex;
    const [name, setName] = useState(goal?.name ?? "");
    const [description, setDescription] = useState(goal?.description ?? "");
    const [color, setColor] = useState(goal?.color ?? firstFreeColor);
    const [icon, setIcon] = useState(goal?.icon ?? DEFAULT_GOAL_ICON);
    // The target is typed in hours; the server stores minutes. Empty = no target.
    const [targetText, setTargetText] = useState(goal?.weekly_target_minutes ? String(goal.weekly_target_minutes / 60) : "");
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const hours = targetText.trim() === "" ? null : Number(targetText);
    const targetProblem = hours !== null && !(Number.isFinite(hours) && hours > 0 && hours <= 168);
    const canSave = name.trim() !== "" && !targetProblem && !busy;

    // − / + change the target by an hour; going below one hour removes it
    function stepTarget(change: number) {
        const next = Math.round((hours ?? 0) + change);
        setTargetText(next <= 0 ? "" : String(Math.min(next, 168)));
    }

    async function run(action: () => Promise<unknown>) {
        setBusy(true);
        setError(null);
        try {
            await action();
            onSaved();
            onClose();
        } catch (err) {
            setError(errorMessage(err));
            setBusy(false);
        }
    }

    function save() {
        if (!canSave) return;
        const fields = {
            name: name.trim(),
            color,
            icon,
            description: description.trim() === "" ? null : description,
            weekly_target_minutes: hours === null ? null : Math.round(hours * 60),
        };
        run(() => (goal ? api.updateGoal(goal.id, fields) : api.createGoal(fields)));
    }

    function remove() {
        if (!goal) return;
        if (!confirm(`Delete "${goal.name}"? Its tasks stay, just without a goal.`)) return;
        run(() => api.deleteGoal(goal.id));
    }

    return (
        <Panel label={goal ? `Goal: ${goal.name}` : "New goal"} onClose={onClose}>
            <PanelHeader kind={goal ? "Goal" : "New goal"} color={color} onClose={onClose} />
            <div className="panel-body">
                <div className="goal-preview" style={{ "--goal-color": color } as CSSProperties} aria-hidden="true">
                    <span className="goal-preview-icon"><GoalIcon icon={icon} size={24} /></span>
                    <span className="goal-preview-text">
                        <span className="goal-preview-name">{name.trim() || "Your goal"}</span>
                        <span className="muted small">
                            {hours && !targetProblem ? `${hours} ${hours === 1 ? "hour" : "hours"} a week` : "No weekly target"}
                        </span>
                    </span>
                </div>

                <label className="field-block">
                    <span className="field-label">Name</span>
                    <input className="input" placeholder="What do you want to achieve?" value={name} autoFocus={!goal}
                        onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") save(); }} />
                </label>

                <div className="field-block">
                    <span className="field-label">Icon</span>
                    <div className="icon-grid" role="radiogroup" aria-label="Icon">
                        {GOAL_ICONS.map(({ key, label, Icon }) => (
                            <button type="button" key={key} role="radio" aria-checked={key === icon} aria-label={label} title={label}
                                className={key === icon ? "icon-choice on" : "icon-choice"}
                                style={{ "--goal-color": color } as CSSProperties} onClick={() => setIcon(key)}>
                                <Icon size={20} aria-hidden="true" />
                            </button>
                        ))}
                    </div>
                </div>

                <div className="field-block">
                    <span className="field-label">Color</span>
                    <div className="swatches" role="radiogroup" aria-label="Color">
                        {GOAL_COLORS.map((c) => (
                            <button type="button" key={c.hex} role="radio" aria-label={c.name} aria-checked={c.hex === color} title={c.name}
                                className={c.hex === color ? "swatch selected" : "swatch"}
                                style={{ background: c.hex }} onClick={() => setColor(c.hex)} />
                        ))}
                    </div>
                </div>

                <div className="field-block">
                    <span className="field-label">Weekly target</span>
                    <div className="stepper">
                        <button type="button" className="icon-btn" aria-label="One hour less" onClick={() => stepTarget(-1)}><MinusIcon size={16} /></button>
                        <input type="number" className="input" min={0} step={0.5} placeholder="–" value={targetText}
                            aria-label="Hours per week" onChange={(e) => setTargetText(e.target.value)} />
                        <button type="button" className="icon-btn" aria-label="One hour more" onClick={() => stepTarget(1)}><PlusIcon size={16} /></button>
                        <span className="muted">hours a week</span>
                    </div>
                    {targetProblem && <p className="error small">Between 0 and 168 hours</p>}
                </div>

                <label className="field-block">
                    <span className="field-label">Why it matters <span className="muted">(optional)</span></span>
                    <textarea className="input notes-box short" placeholder="What will be different when you get there?"
                        value={description} onChange={(e) => setDescription(e.target.value)} />
                </label>
                {error && <p className="error">{error}</p>}
            </div>

            <footer className="panel-foot">
                {goal && (
                    <>
                        <button type="button" className="btn btn-ghost" disabled={busy}
                            onClick={() => run(() => api.updateGoal(goal.id, { status: goal.status === "active" ? "completed" : "active" }))}>
                            <TrophyIcon size={16} /> {goal.status === "active" ? "Mark as achieved" : "Back to active"}
                        </button>
                        <button type="button" className="icon-btn plain danger" aria-label="Delete goal" title="Delete goal"
                            disabled={busy} onClick={remove}>
                            <TrashIcon size={17} />
                        </button>
                    </>
                )}
                <span className="spacer" />
                <button type="button" className="btn btn-primary" disabled={!canSave} onClick={save}>
                    {goal ? "Save changes" : "Create goal"}
                </button>
            </footer>
        </Panel>
    );
}
