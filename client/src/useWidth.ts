import { useLayoutEffect, useState, type RefObject } from "react";

// The width of an element in pixels, kept up to date when the window (or layout) changes size
export function useWidth(ref: RefObject<HTMLElement | null>): number {
    const [width, setWidth] = useState(0);

    useLayoutEffect(() => {
        const element = ref.current;
        if (!element) return;
        const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
        observer.observe(element);
        return () => observer.disconnect();
    }, [ref]);

    return width;
}
