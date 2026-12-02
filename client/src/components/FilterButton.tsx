import { useEffect, useRef, useState } from "react";
import type { Goal } from "../types";
import type { ViewSettings } from "../viewSettings";
import { FilterIcon } from "./Icons";

interface Props {
    goals: Goal[];
    view: ViewSettings;
    onChange: (changes: Partial<ViewSettings>) => void;
    align?: "left" | "right";   // which edge of the button the menu lines up with
}

// Funnel button with a menu: which goals' tasks to show, and whether to show completed tasks
export default function FilterButton({ goals, view, onChange, align = "right" }: Props) {
    const [open, setOpen] = useState(false);
    const box = useRef<HTMLDivElement>(null);

    // A click anywhere else closes the menu
    useEffect(() => {
        if (!open) return;
        function onMouseDown(e: MouseEvent) {
            if (!box.current?.contains(e.target as Node)) setOpen(false);
        }
        document.addEventListener("mousedown", onMouseDown);
        return () => document.removeEventListener("mousedown", onMouseDown);
    }, [open]);

    // Hidden goals that still exist (a deleted goal shouldn't keep the filter "on")
    const hidden = view.hiddenGoalIds.filter((id) => goals.some((g) => g.id === id));
    const active = hidden.length > 0 || view.hideDone;

    function toggleGoal(id: number) {
        onChange({ hiddenGoalIds: hidden.includes(id) ? hidden.filter((h) => h !== id) : [...hidden, id] });
    }

    return (
        <div className="filter" ref={box}>
            <button type="button" className={active ? "icon-btn on" : "icon-btn"} aria-expanded={open}
                aria-label="Filter tasks" title="Filter" onClick={() => setOpen(!open)}>
                <FilterIcon size={15} />
                {active && <span className="filter-badge" aria-hidden="true" />}
            </button>
            {open && (
                <div className={`popover align-${align}`} role="dialog" aria-label="Filter tasks">
                    <div className="label">Goals</div>
                    {goals.length === 0 && <p className="empty small">No goals yet</p>}
                    {goals.map((g) => (
                        <label key={g.id} className="check-row">
                            <input type="checkbox" checked={!hidden.includes(g.id)} onChange={() => toggleGoal(g.id)} />
                            <span className="dot" style={{ background: g.color }} />
                            <span className="check-row-text">{g.name}</span>
                        </label>
                    ))}
                    <div className="popover-rule" />
                    <label className="check-row">
                        <input type="checkbox" checked={!view.hideDone} onChange={() => onChange({ hideDone: !view.hideDone })} />
                        <span className="check-row-text">Show completed tasks</span>
                    </label>
                    {active && (
                        <button type="button" className="btn btn-ghost small reset" onClick={() => onChange({ hiddenGoalIds: [], hideDone: false })}>
                            Show everything
                        </button>
                    )}
                </div>
            )}
        </div>
    );
}
