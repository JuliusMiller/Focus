import { useEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { CloseIcon } from "./Icons";

interface Props {
    label: string;          // name of the panel, for screen readers
    onClose: () => void;
    children: ReactNode;
}

// A panel that slides in from the right (on a phone: a sheet from the bottom).
// Escape or a click on the dimmed page closes it.
export default function Panel({ label, onClose, children }: Props) {
    const backdrop = useRef<HTMLDivElement>(null);

    useEffect(() => {
        function onKey(e: KeyboardEvent) {
            if (e.key !== "Escape") return;
            // With two panels open, only the top one closes
            const open = document.querySelectorAll(".panel-backdrop");
            if (open[open.length - 1] === backdrop.current) onClose();
        }
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [onClose]);

    return createPortal(
        <div className="panel-backdrop" ref={backdrop}
            onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
            <aside className="panel" role="dialog" aria-modal="true" aria-label={label}>
                {children}
            </aside>
        </div>,
        document.body,
    );
}

interface HeaderProps {
    kind: string;           // "Task", "New goal", …
    color?: string;         // the goal's colour, as a dot before the kind
    status?: ReactNode;     // e.g. "Saved"
    onClose: () => void;
}

// The top of a panel: what it is, a status, and the close button
export function PanelHeader({ kind, color, status, onClose }: HeaderProps) {
    return (
        <header className="panel-head">
            <span className="panel-kind">
                <span className="dot" style={{ background: color ?? "var(--text-3)" }} />
                {kind}
            </span>
            <span className="panel-status">{status}</span>
            <button type="button" className="icon-btn plain" onClick={onClose} aria-label="Close">
                <CloseIcon size={18} />
            </button>
        </header>
    );
}
