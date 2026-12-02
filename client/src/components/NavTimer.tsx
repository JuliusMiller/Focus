import { NavLink } from "react-router";
import { sessionSeconds, useFocus, useNow } from "../focusContext";
import { formatClock } from "../utils";

// The running timer in the nav bar, visible on every page. Click → Focus page.
export default function NavTimer() {
    const { current } = useFocus();
    const now = useNow(current !== null);

    if (!current) return null;

    return (
        <NavLink to="/focus" className="nav-timer" title="Open the focus timer">
            <span className="pulse" aria-hidden="true" />
            <span className="nav-timer-time">{formatClock(sessionSeconds(current, now))}</span>
            <span className="nav-timer-title">{current.title}</span>
        </NavLink>
    );
}
