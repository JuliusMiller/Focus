import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import type { Goal, Placement } from "../types";
import { ArrowDownToLineIcon, ArrowUpToLineIcon, PlusIcon, SendIcon, TagIcon } from "./Icons";

interface Props {
    placeholder: string;
    goals: Goal[];              // goals that can be picked
    askForGoal?: boolean;       // adding without a goal first opens the goal list (Home)
    goalButton?: boolean;       // show the goal button (not in "Other tasks", those have no goal)
    compact?: boolean;          // narrow version for the Plan columns
    onAdd: (title: string, goalId: number | null, placement: Placement) => Promise<void>;
}

// Why the goal list is open: "#" typed, asked after Enter / Add, or the goal button
type MenuReason = "typed" | "asked" | "button";

const PLACEMENT_KEY = "focus.placement";

// Type a task and press Enter (or tap the arrow). With a keyboard: '#' opens the goal list,
// type to search it, ↑/↓ and Enter to pick. On a phone: tap the goal button or a goal in the list.
// It's a <form>, so the Go / Enter key of a phone keyboard submits it too.
export default function QuickAdd({ placeholder, goals, askForGoal = false, goalButton = true, compact = false, onAdd }: Props) {
    const [text, setText] = useState("");
    const [goalId, setGoalId] = useState<number | null>(null);     // picked before adding
    const [menu, setMenu] = useState<MenuReason | null>(null);
    const [highlight, setHighlight] = useState(0);
    const [busy, setBusy] = useState(false);
    const [placement, setPlacement] = useState<Placement>(() =>
        localStorage.getItem(PLACEMENT_KEY) === "bottom" ? "bottom" : "top");
    const root = useRef<HTMLFormElement>(null);
    const input = useRef<HTMLInputElement>(null);

    // Everything after the last '#' searches the goals
    const hash = text.lastIndexOf("#");
    const title = (hash === -1 ? text : text.slice(0, hash)).trim();
    const query = hash === -1 ? "" : text.slice(hash + 1).trim().toLowerCase();
    const options = [
        ...goals.filter((g) => g.name.toLowerCase().includes(query)).map((g) => ({ id: g.id as number | null, name: g.name, color: g.color as string | null })),
        ...("no goal".includes(query) ? [{ id: null, name: "No goal", color: null }] : []),
    ];
    const active = Math.min(highlight, Math.max(options.length - 1, 0));
    const picked = goals.find((g) => g.id === goalId);

    // The list stays open until something is picked, Escape, or a tap/click somewhere else.
    // (It doesn't depend on the text field's focus: on a phone the keyboard may close first.)
    useEffect(() => {
        if (menu === null) return;
        function onPointerDown(e: PointerEvent) {
            if (!root.current?.contains(e.target as Node)) closeMenu();
        }
        document.addEventListener("pointerdown", onPointerDown);
        return () => document.removeEventListener("pointerdown", onPointerDown);
    }, [menu]);

    // Close the list and drop a "#search" from the text
    function closeMenu() {
        setMenu(null);
        setText((t) => (t.lastIndexOf("#") === -1 ? t : t.slice(0, t.lastIndexOf("#")).trimEnd()));
    }

    function choosePlacement(value: Placement) {
        setPlacement(value);
        localStorage.setItem(PLACEMENT_KEY, value);
    }

    async function add(name: string, goal: number | null) {
        if (name === "" || busy) return;
        setBusy(true);
        try {
            await onAdd(name, goal, placement);
            setText("");
            setGoalId(null);
            setMenu(null);
            setHighlight(0);
            input.current?.focus();    // ready for the next one
        } catch {
            // The page shows the error; the text stays so nothing is lost
        } finally {
            setBusy(false);
        }
    }

    function choose(id: number | null) {
        const reason = menu;
        setMenu(null);
        setHighlight(0);
        const clean = hash === -1 ? text : text.slice(0, hash).trimEnd();
        setText(clean);
        // From the goal button, or nothing typed yet: just remember the goal
        if (reason === "button" || clean.trim() === "") {
            setGoalId(id);
            input.current?.focus();
            return;
        }
        add(clean.trim(), id);   // "#" typed or asked after Enter: add right away
    }

    // Enter, the phone keyboard's Go key, or the arrow button
    function submit(e: FormEvent) {
        e.preventDefault();
        if (menu !== null && options.length > 0) {
            choose(options[active].id);
            return;
        }
        if (menu !== null) {
            // A '#' that matches no goal is just part of the title
            setMenu(null);
            add(text.trim(), goalId);
            return;
        }
        if (title === "") return;
        if (askForGoal && goalId === null && goals.length > 0) {
            // Which goal? The list opens; '#' in the text is a hint that you can type to search it
            if (hash === -1) setText(`${text.trimEnd()} #`);
            setMenu("asked");
            setHighlight(0);
            return;
        }
        add(title, goalId);
    }

    function handleChange(value: string) {
        setText(value);
        setHighlight(0);
        if (value.includes("#")) setMenu((m) => m ?? "typed");
        else setMenu((m) => (m === "button" ? m : null));
    }

    function handleKeyDown(e: KeyboardEvent<HTMLInputElement>) {
        if (menu !== null && options.length > 0 && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
            e.preventDefault();
            const step = e.key === "ArrowDown" ? 1 : -1;
            setHighlight((active + step + options.length) % options.length);
        } else if (e.key === "Escape") {
            e.preventDefault();
            if (menu !== null) closeMenu();
            else {
                setText("");
                setGoalId(null);
                e.currentTarget.blur();
            }
        }
    }

    function toggleGoalMenu() {
        if (menu !== null) closeMenu();
        else {
            setMenu("button");
            setHighlight(0);
        }
    }

    return (
        <form ref={root} className={compact ? "quick-add compact" : "quick-add"} onSubmit={submit}>
            <div className="quick-add-box">
                <PlusIcon size={18} className="quick-add-plus" aria-hidden="true" />
                <input ref={input} value={text} placeholder={placeholder} aria-label={placeholder} enterKeyHint="enter"
                    autoComplete="off" onChange={(e) => handleChange(e.target.value)} onKeyDown={handleKeyDown} />
                {goalButton && (
                    <button type="button" className={picked ? "goal-btn chosen" : "goal-btn"} aria-haspopup="listbox"
                        aria-expanded={menu !== null} title={picked ? `Goal: ${picked.name}` : "Pick a goal"}
                        aria-label={picked ? `Goal: ${picked.name}` : "Pick a goal"} onClick={toggleGoalMenu}>
                        {picked ? <span className="dot" style={{ background: picked.color }} /> : <TagIcon size={15} />}
                        {!compact && <span className="goal-btn-label">{picked ? picked.name : "Goal"}</span>}
                    </button>
                )}
                <button type="button" className="placement-btn" onClick={() => choosePlacement(placement === "top" ? "bottom" : "top")}
                    title={placement === "top" ? "New tasks go first (click: last)" : "New tasks go last (click: first)"}
                    aria-label={placement === "top" ? "New tasks go first" : "New tasks go last"}>
                    {placement === "top" ? <ArrowUpToLineIcon size={16} /> : <ArrowDownToLineIcon size={16} />}
                </button>
                <button type="submit" className="add-btn" disabled={text.trim() === "" || busy} aria-label="Add task" title="Add task">
                    <SendIcon size={17} />
                </button>
            </div>

            {menu !== null && (
                <div className="goal-menu" role="listbox" aria-label="Goal">
                    {options.length === 0 && <div className="goal-option empty">No goal with that name; Enter keeps the text as it is</div>}
                    {options.map((option, i) => (
                        <button type="button" key={option.id ?? "none"} role="option" aria-selected={i === active}
                            className={i === active ? "goal-option active" : "goal-option"}
                            onPointerDown={(e) => e.preventDefault()}      // keep the focus (and the keyboard) in the text field
                            onMouseEnter={() => setHighlight(i)}
                            onClick={() => choose(option.id)}>
                            <span className={option.color ? "dot" : "dot empty"} style={option.color ? { background: option.color } : undefined} />
                            {option.name}
                        </button>
                    ))}
                </div>
            )}
        </form>
    );
}
