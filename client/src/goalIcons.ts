import {
    BookOpen, Briefcase, Code, Dumbbell, Flame, Footprints, Heart, Languages, Leaf, Music, Palette, Rocket,
    Sparkles, Target, Trophy, Video, type LucideIcon,
} from "lucide-react";

// Icons a goal can have. The key is what the database stores (goals.icon);
// the server accepts exactly these keys (server/src/routes/goals.ts).
export const GOAL_ICONS: { key: string; label: string; Icon: LucideIcon }[] = [
    { key: "target", label: "Target", Icon: Target },
    { key: "briefcase", label: "Work", Icon: Briefcase },
    { key: "code", label: "Code", Icon: Code },
    { key: "book", label: "Book", Icon: BookOpen },
    { key: "languages", label: "Language", Icon: Languages },
    { key: "dumbbell", label: "Fitness", Icon: Dumbbell },
    { key: "run", label: "Run", Icon: Footprints },
    { key: "heart", label: "Health", Icon: Heart },
    { key: "music", label: "Music", Icon: Music },
    { key: "palette", label: "Art", Icon: Palette },
    { key: "video", label: "Video", Icon: Video },
    { key: "leaf", label: "Nature", Icon: Leaf },
    { key: "rocket", label: "Launch", Icon: Rocket },
    { key: "flame", label: "Streak", Icon: Flame },
    { key: "trophy", label: "Win", Icon: Trophy },
    { key: "sparkles", label: "Ideas", Icon: Sparkles },
];

export const DEFAULT_GOAL_ICON = "target";
