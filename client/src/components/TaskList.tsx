import { useRef, useState, type DragEvent, type ReactNode } from "react";
import type { Task } from "../types";

interface Props {
    tasks: Task[];              // in display order
    dragged: Task | null;       // the card being dragged anywhere on the page
    accepts: boolean;           // may `dragged` be dropped here?
    onDrop: (task: Task, before: Task | undefined, after: Task | undefined) => void;
    renderTask: (task: Task) => ReactNode;
    className?: string;
    children?: ReactNode;       // shown below the cards, still inside the drop area
}

// A list of task cards that cards can be dropped into. While a card hovers over it,
// a dashed placeholder shows where it would land.
export default function TaskList({ tasks, dragged, accepts, onDrop, renderTask, className, children }: Props) {
    const listRef = useRef<HTMLUListElement>(null);
    const [slot, setSlot] = useState<{ taskId: number; index: number } | null>(null);

    const others = dragged ? tasks.filter((t) => t.id !== dragged.id) : tasks;
    // Only show the placeholder for the drag that's happening now
    const slotIndex = dragged !== null && accepts && slot?.taskId === dragged.id ? slot.index : null;

    // How many of the other cards are above the pointer
    function indexAt(clientY: number): number {
        const cards = Array.from(listRef.current?.children ?? []).filter((el): el is HTMLElement =>
            el instanceof HTMLElement && el.dataset.taskId !== undefined && Number(el.dataset.taskId) !== dragged?.id);
        const index = cards.findIndex((card) => {
            const box = card.getBoundingClientRect();
            return clientY < box.top + box.height / 2;
        });
        return index === -1 ? cards.length : index;
    }

    function handleDragOver(e: DragEvent) {
        if (!dragged || !accepts) return;   // not for this list: a list around it may take it
        e.preventDefault();                 // = "you can drop here"
        e.stopPropagation();
        e.dataTransfer.dropEffect = "move";
        const index = indexAt(e.clientY);
        if (slot?.taskId !== dragged.id || slot.index !== index) setSlot({ taskId: dragged.id, index });
    }

    function handleDragLeave(e: DragEvent) {
        // Moving onto a card inside the list fires dragleave too; only react when really leaving
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setSlot(null);
    }

    function handleDrop(e: DragEvent) {
        if (!dragged || !accepts) return;
        e.preventDefault();
        e.stopPropagation();
        const index = slotIndex ?? others.length;
        setSlot(null);
        onDrop(dragged, others[index - 1], others[index]);
    }

    // The cards, with the placeholder put in where the dragged card would land
    const items: ReactNode[] = [];
    const placeholder = <li key="drop-slot" className="drop-slot" aria-hidden="true" />;
    let index = 0;
    for (const task of tasks) {
        if (task.id !== dragged?.id) {
            if (index === slotIndex) items.push(placeholder);
            index++;
        }
        items.push(renderTask(task));
    }
    if (slotIndex !== null && slotIndex >= index) items.push(placeholder);

    return (
        <div className={["task-zone", slotIndex !== null && "drop-target", className].filter(Boolean).join(" ")}
            onDragOver={handleDragOver} onDragLeave={handleDragLeave} onDrop={handleDrop}>
            <ul className="task-list" ref={listRef}>{items}</ul>
            {children}
        </div>
    );
}
