import type { CSSProperties } from "react";
import type { Goal } from "../types";
import { formatShort } from "../utils";
import GoalIcon from "./GoalIcon";
import Sparkline from "./Sparkline";

interface Props {
    goal: Goal;
    weeks: number[];            // seconds per week, oldest first, this week last
    total: number;              // all-time seconds
    onOpen: () => void;
}

export default function GoalCard({ goal, weeks, total, onOpen }: Props) {
    const thisWeek = weeks[weeks.length - 1] ?? 0;
    const target = goal.weekly_target_minutes ? goal.weekly_target_minutes * 60 : null;

    return (
        <button type="button" className={goal.status === "completed" ? "goal-card completed" : "goal-card"}
            style={{ "--goal-color": goal.color } as CSSProperties} onClick={onOpen}>
            <span className="goal-card-head">
                <span className="goal-icon"><GoalIcon icon={goal.icon} size={19} /></span>
                <span className="goal-card-name">{goal.name}</span>
            </span>
            <span className="goal-card-foot">
                <span className="goal-card-week">
                    <span className="goal-card-hours">{formatShort(thisWeek)}</span>
                    <span className="label">
                        This week{target ? ` · ${Math.round((thisWeek / target) * 100)}% of ${formatShort(target)}` : ""}
                    </span>
                </span>
                <span className="goal-card-trend">
                    <Sparkline values={weeks} color={goal.color} label={`${goal.name}, the last ${weeks.length} weeks`} />
                    <span className="muted small">{formatShort(total)} total</span>
                </span>
            </span>
        </button>
    );
}
