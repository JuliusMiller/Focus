import type { Series } from "../types";
import { formatShort } from "../utils";

// One horizontal bar per goal, longest first, value at the end of the bar
export default function GoalBars({ series }: { series: Series[]}) {
    const max = Math.max(...series.map((s) => s.total), 1);

    return (
        <div className="bars">
            {series.map((s) => (
                <div className="bar-row" key={s.key}>
                    <span className="bar-label"><span className="dot" style={{ background: s.color }} />{s.label}</span>
                    <div className="bar-track">
                        <div className="bar"
                            style={{ width: `calc((100% - 4.5rem) * ${s.total / max})`, background: s.color }}
                            title={`${s.label}: ${formatShort(s.total)}`}/>
                        <span className="bar-value">{formatShort(s.total)}</span>
                    </div>
                </div>
            ))}
        </div>
    );
}
