import type { CSSProperties } from "react";
import type { Goal } from "../types";
import { formatShort } from "../utils";
import { CheckIcon } from "./Icons";

interface Props {
    goal: Goal;
    seconds: number;            // focused this week
    targetSeconds: number;
}

const RADIUS = 42;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

// One goal's weekly target as a circle: the ring fills up as the week's time grows
export default function ProgressRing({ goal, seconds, targetSeconds }: Props) {
    const ratio = targetSeconds > 0 ? seconds / targetSeconds : 0;
    const percent = Math.floor(ratio * 100);    // 99.6% stays 99%: 100% means the target is really reached
    const summary = `${goal.name}: ${formatShort(seconds)} of ${formatShort(targetSeconds)} (${percent}%)`;

    return (
        <figure className="ring" style={{ "--goal-color": goal.color } as CSSProperties}>
            <svg className="ring-svg" viewBox="0 0 100 100" role="img" aria-label={summary}>
                <title>{summary}</title>
                <circle className="ring-track" cx="50" cy="50" r={RADIUS} />
                {ratio > 0 && (
                    <circle className="ring-fill" cx="50" cy="50" r={RADIUS} transform="rotate(-90 50 50)"
                        strokeDasharray={`${Math.min(ratio, 1) * CIRCUMFERENCE} ${CIRCUMFERENCE}`} />
                )}
                <text className="ring-percent" x="50" y="50" textAnchor="middle" dominantBaseline="central">{percent}%</text>
            </svg>
            <figcaption>
                <span className="ring-name"><span className="dot" style={{ background: goal.color }} />{goal.name}</span>
                <span className="ring-numbers">{formatShort(seconds)} / {formatShort(targetSeconds)}</span>
                {ratio >= 1 && <span className="reached"><CheckIcon size={12} strokeWidth={3} /> Reached</span>}
            </figcaption>
        </figure>
    );
}
