import { useRef } from "react";
import { formatShortDay, formatWeekRange } from "../dates";
import { formatShort } from "../utils";
import { useWidth } from "../useWidth";

interface Props {
    weeks: { start: Date; seconds: number }[];  // oldest first, the chosen week last
    ongoing: boolean;                           // the chosen week is this week, so it isn't over yet
}

const MIN_SLOT = 92;    // px per week: fewer weeks are shown when the card is narrow

// Focused time per week as bars, with the average as a line (and a dot on the latest week)
export default function WeeksChart({ weeks, ongoing }: Props) {
    const box = useRef<HTMLDivElement>(null);
    const width = useWidth(box);

    // The average counts every week since the first one with tracked time, no matter how many fit on screen
    const firstWithTime = weeks.findIndex((w) => w.seconds > 0);
    const counted = firstWithTime === -1 ? [] : weeks.slice(firstWithTime);
    const average = counted.length > 0 ? counted.reduce((sum, w) => sum + w.seconds, 0) / counted.length : 0;

    const fit = width > 0 ? Math.max(3, Math.floor(width / MIN_SLOT)) : weeks.length;
    const shown = counted.slice(-fit);
    const max = Math.max(...shown.map((w) => w.seconds), average, 1);
    const percent = (seconds: number) => `${(seconds / max) * 100}%`;
    const longLabels = width / Math.max(shown.length, 1) >= 120;   // "Nov 30 – Dec 6" or just "Nov 30"
    const edge = `${50 / Math.max(shown.length, 1)}%`;              // centre of the first / last slot

    return (
        <div className="weeks-chart" ref={box}>
            {counted.length === 0 ? (
                <p className="empty">No tracked time yet</p>
            ) : (
                <>
                    <div className="weeks-head">
                        <span className="legend-item"><span className="line-key" />{counted.length}-week average</span>
                        <span className="weeks-average"><strong>{formatShort(average)}</strong> / week</span>
                    </div>

                    <div className="weeks-plot">
                        <div className="gridline" style={{ bottom: "100%" }} />
                        <div className="gridline" style={{ bottom: "50%" }} />
                        {shown.map((week, i) => (
                            <div className="week-slot" key={week.start.getTime()}>
                                <div className={i === shown.length - 1 ? "week-bar current" : "week-bar"}
                                    style={{ height: week.seconds > 0 ? percent(week.seconds) : undefined }}
                                    title={`${formatWeekRange(week.start)}: ${formatShort(week.seconds)}`} />
                            </div>
                        ))}
                        <div className="average-line" style={{ left: edge, right: edge, bottom: percent(average) }} />
                        <div className="average-dot" style={{ right: edge, bottom: percent(average) }}
                            title={`Average: ${formatShort(average)} per week`} />
                    </div>

                    <div className="weeks-labels">
                        {shown.map((week, i) => {
                            const current = i === shown.length - 1;
                            return (
                                <div className={current ? "week-label current" : "week-label"} key={week.start.getTime()}>
                                    <span className="week-value">{formatShort(week.seconds)}</span>
                                    <span className="week-dates">{longLabels ? formatWeekRange(week.start) : formatShortDay(week.start)}</span>
                                    {current && ongoing && <span className="so-far">So far</span>}
                                </div>
                            );
                        })}
                    </div>
                </>
            )}
        </div>
    );
}
