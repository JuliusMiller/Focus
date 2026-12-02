import type { Series } from "../types";
import { formatShort } from "../utils";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

// Stacked columns: one per day, one segment per goal. `todayIndex` -1 = the week isn't this week.
export default function DailyChart({ series, todayIndex }: { series: Series[]; todayIndex: number }) {
    // Total per day = sum over all goals for that day
    const dayTotals = DAYS.map((_, i) => series.reduce((sum, s) => sum + s.perDay[i], 0));
    const max = Math.max(...dayTotals, 1);

    return (
        <div>
            <div className="legend">
                {series.map((s) => (
                    <span className="legend-item" key={s.key}>
                        <span className="legend-swatch" style={{ background: s.color }} />
                        {s.label}
                    </span>
                ))}
            </div>

            <div className="columns">
                {DAYS.map((day, i) => (
                    <div className={i === todayIndex ? "column today" : "column"} key={day}>
                        <div className="plot">
                            {dayTotals[i] > 0 && <span className="column-value">{formatShort(dayTotals[i])}</span>}
                            {dayTotals[i] > 0 ? (
                                <div className="stack" style={{ height: `${(dayTotals[i] / max) * 85}%` }}>
                                    {series
                                        .filter((s) => s.perDay[i] > 0)          // 1. only goals with time on THIS day
                                        .map((s) => (                            // 2. one segment each
                                            <div
                                                key={s.key}
                                                className="segment"
                                                style={{ flexGrow: s.perDay[i], background: s.color }}
                                                title={`${day} · ${s.label}: ${formatShort(s.perDay[i])}`}
                                            />
                                        ))}
                                </div>
                            ) : (
                                <div className="stub" title={`${day}: nothing tracked`} />
                            )}
                        </div>
                        <span className="column-label">{day}</span>
                    </div>
                ))}
            </div>
        </div>
    );
}
