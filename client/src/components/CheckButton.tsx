import type { CSSProperties } from "react";
import { CheckIcon } from "./Icons";

interface Props {
    done: boolean;
    color: string;             // the goal's colour
    onToggle: () => void;
    large?: boolean;
}

// Round tick button: an outline while open, filled with the goal colour when done
export default function CheckButton({ done, color, onToggle, large = false }: Props) {
    return (
        <button type="button"
            className={["check", done && "done", large && "large"].filter(Boolean).join(" ")}
            style={{ "--check-color": color } as CSSProperties}
            aria-label={done ? "Mark as not done" : "Mark as done"}
            aria-pressed={done}
            onClick={(e) => {
                e.stopPropagation();   // don't open the task as well
                onToggle();
            }}>
            <CheckIcon size={large ? 16 : 12} strokeWidth={3} />
        </button>
    );
}
