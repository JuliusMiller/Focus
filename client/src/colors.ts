// Goal colours: 8 hues in a fixed order, stepped for the dark navy theme and checked with
// the data-viz palette validator (colour-blind separation + contrast on the card surfaces).
// The next new goal gets the first colour no other goal uses.
export const GOAL_COLORS = [
  { hex: "#338ced", name: "Blue" },
  { hex: "#e76624", name: "Orange" },
  { hex: "#00a888", name: "Aqua" },
  { hex: "#d28e05", name: "Yellow" },
  { hex: "#e24d8b", name: "Magenta" },
  { hex: "#0aac23", name: "Green" },
  { hex: "#9887ef", name: "Violet" },
  { hex: "#eb6263", name: "Red" },
];

// "No goal" is not a category like the others → neutral blue-grey, never a palette colour
export const NO_GOAL_COLOR = "#7c8aa6";
