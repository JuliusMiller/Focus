import { formatShort } from "../utils";

interface Props {
    values: number[];           // oldest first
    color: string;
    label: string;
    width?: number;
    height?: number;
}

// A tiny trend line, newest value on the right with a dot on it
export default function Sparkline({ values, color, label, width = 132, height = 40 }: Props) {
    const max = Math.max(...values, 1);
    const pad = 6;              // room for the end dot
    const step = values.length > 1 ? (width - pad * 2) / (values.length - 1) : 0;
    const points = values.map((v, i) => ({ x: pad + i * step, y: height - pad - (v / max) * (height - pad * 2) }));
    const last = points[points.length - 1];
    const summary = `${label}: ${values.map(formatShort).join(", ")}`;

    return (
        <svg className="sparkline" width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={summary}>
            <title>{summary}</title>
            <polyline points={points.map((p) => `${p.x},${p.y}`).join(" ")} fill="none" stroke={color}
                strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
            {last && <circle className="spark-dot" cx={last.x} cy={last.y} r={4} fill={color} />}
        </svg>
    );
}
