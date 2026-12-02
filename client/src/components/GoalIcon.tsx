import { DEFAULT_GOAL_ICON, GOAL_ICONS } from "../goalIcons";

// A goal's icon, drawn in the current text colour. An unknown name falls back to the default icon.
export default function GoalIcon({ icon, size = 18 }: { icon: string; size?: number }) {
    const match = GOAL_ICONS.find((i) => i.key === icon) ?? GOAL_ICONS.find((i) => i.key === DEFAULT_GOAL_ICON)!;
    return <match.Icon size={size} aria-hidden="true" />;
}
