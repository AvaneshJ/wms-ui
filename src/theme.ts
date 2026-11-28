import { createTheme, type MantineColorsTuple } from "@mantine/core";

// Concrete greys with a slight blue bias, one safety-yellow accent.
// Green and red are reserved for bay state and never used decoratively.
const concrete: MantineColorsTuple = [
  "#f3f5f6", "#e4e8ea", "#c9cfd3", "#aab3b8", "#8d979d",
  "#737e85", "#5d676d", "#475056", "#30383d", "#1d2326",
];
const safety: MantineColorsTuple = [
  "#fff8e0", "#ffefb3", "#ffe380", "#fdd64d", "#f8c823",
  "#f2b705", "#d9a300", "#b38600", "#8c6900", "#664d00",
];

export const theme = createTheme({
  primaryColor: "concrete",
  // Dark mode uses shade 7 so white button text keeps strong contrast (about 8:1).
  primaryShade: { light: 9, dark: 7 },
  colors: { concrete, safety },
  fontFamily: '"IBM Plex Sans", "Segoe UI", system-ui, sans-serif',
  fontFamilyMonospace: '"IBM Plex Mono", ui-monospace, Consolas, monospace',
  headings: { fontFamily: '"IBM Plex Sans", "Segoe UI", system-ui, sans-serif', fontWeight: "600" },
  defaultRadius: "xs",
  radius: { xs: "2px", sm: "4px", md: "4px", lg: "6px", xl: "8px" },
  cursorType: "pointer",
  components: {
    Button: { defaultProps: { radius: "sm" } },
    Paper: { defaultProps: { radius: "sm", withBorder: true, shadow: "none" } },
  },
});

/** Semantic bay-state colours, shared by the plan grid, the 3D scene and the legend. */
export const bayColors = {
  free: "#2f8f4e",
  occupied: "#c8372d",
  transfer: "#f2b705",
  selected: "#1f5fbf",
} as const;
