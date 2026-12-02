import {
    ArrowDownToLine, ArrowUp, ArrowUpToLine, Calendar, CalendarDays, ChartColumn, Check, ChevronDown, ChevronLeft,
    ChevronRight, Clock, Ellipsis, Eye, EyeOff, Flag, Funnel, GripVertical, Hourglass, House, Minus, Pause, Play, Plus,
    Repeat, StickyNote, Tag, Trash2, Trophy, X, type LucideProps,
} from "lucide-react";

// The app's icons (from lucide-react), under the names the components use.
// They all take size, strokeWidth and className.
export const CheckIcon = Check;
export const PlusIcon = Plus;
export const MinusIcon = Minus;
export const CloseIcon = X;
export const ChevronLeftIcon = ChevronLeft;
export const ChevronRightIcon = ChevronRight;
export const ChevronDownIcon = ChevronDown;
export const SendIcon = ArrowUp;                 // the add button of the add bar
export const TagIcon = Tag;                      // "pick a goal"
export const ClockIcon = Clock;
export const NoteIcon = StickyNote;
export const EyeIcon = Eye;
export const EyeOffIcon = EyeOff;
export const ArrowUpToLineIcon = ArrowUpToLine;      // add at the top
export const ArrowDownToLineIcon = ArrowDownToLine;  // add at the bottom
export const GripIcon = GripVertical;
export const MoreIcon = Ellipsis;
export const TrashIcon = Trash2;
export const CalendarIcon = Calendar;
export const RepeatIcon = Repeat;
export const FilterIcon = Funnel;
export const TrophyIcon = Trophy;

// The pages (shown in the tab bar on phones)
export const HomeIcon = House;
export const PlanIcon = CalendarDays;
export const FocusIcon = Hourglass;
export const GoalsIcon = Flag;
export const ReviewIcon = ChartColumn;

// Play and pause look better filled
export const PlayIcon = (props: LucideProps) => <Play fill="currentColor" {...props} />;
export const PauseIcon = (props: LucideProps) => <Pause fill="currentColor" {...props} />;
