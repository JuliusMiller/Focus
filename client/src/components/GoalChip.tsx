import type { CSSProperties } from "react";
import type { Goal } from "../types";

// "● Goal name" pill. The colour sits in the dot; the text stays in the normal text colour.
export default function GoalChip({ goal, outlined = false }: { goal: Goal | undefined; outlined?: boolean }) {
    if (!goal) return null;
    return (
        <span className={outlined ? "chip outlined" : "chip"} style={{ "--goal-color": goal.color } as CSSProperties}>
            <span className="dot" style={{ background: goal.color }} />
            <span className="chip-label">{goal.name}</span>
        </span>
    );
}
