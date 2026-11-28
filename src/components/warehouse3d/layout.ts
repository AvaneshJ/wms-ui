/** Scene geometry shared by all 3D parts. One scene unit is roughly one metre. */
export const COLUMNS = ["A", "B", "C", "D", "E"] as const;
export const ROWS = [1, 2, 3, 4, 5] as const;
export const CELL = 2.2; // distance between bay centres
const HALF = (CELL * 4) / 2;
export const FLOOR_SIZE = CELL * 5 + 2.4;

/** Bay centre on the floor. Column A on the left, row 1 at the front (dock side). */
export function bayPosition(code: string): [number, number, number] {
  const col = COLUMNS.indexOf(code[0] as (typeof COLUMNS)[number]);
  const row = Number(code.slice(1)) - 1;
  return [col * CELL - HALF, 0, HALF - row * CELL];
}

export const axisPositions = {
  columns: COLUMNS.map((c, i) => ({ label: c, position: [i * CELL - HALF, 0.02, HALF + CELL * 0.85] as const })),
  rows: ROWS.map((r, i) => ({ label: String(r), position: [-HALF - CELL * 0.85, 0.02, HALF - i * CELL] as const })),
};

export function hasWebGL(): boolean {
  try {
    const canvas = document.createElement("canvas");
    return !!(canvas.getContext("webgl2") || canvas.getContext("webgl"));
  } catch {
    return false;
  }
}
