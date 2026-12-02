// The app's mark: a stopwatch (the same drawing as public/stopwatch.svg, the browser tab icon)
export default function Logo({ size = 22 }: { size?: number }) {
    return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}
            strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="12" cy="13.5" r="7.5" />
            <path d="M9.5 2.5h5M12 2.5V6M18 7.5l1.5-1.5M12 13.5l3-3" />
        </svg>
    );
}
