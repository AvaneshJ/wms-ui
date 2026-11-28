import { useEffect, useMemo, useState } from "react";
import { useReducedMotion } from "@mantine/hooks";
import classes from "./FloorAnimation.module.css";

/**
 * Decorative isometric view of the 5×5 floor for the sign-in page. The shuttle
 * loads pallets from A1 into free bays and brings others back, on a loop.
 * Pure SVG + CSS transitions (no three.js), so the sign-in page stays light.
 */

const COLUMNS = ["A", "B", "C", "D", "E"];
const TW = 46; // half tile width
const TH = 23; // half tile height
const STEP_MS = 320; // shuttle travel time per bay

type Point = [number, number];

/** Centre of a bay on screen. A1 is the front corner; columns run up-right, rows up-left. */
function centre(code: string): Point {
  const c = COLUMNS.indexOf(code[0]);
  const r = Number(code[1]) - 1;
  return [(c - r) * TW, -(c + r) * TH];
}

/** Point at local offset (a along the column axis, b along the row axis) from a centre. */
function at([cx, cy]: Point, a: number, b: number): Point {
  return [cx + (a - b) * TW, cy - (a + b) * TH];
}

const pts = (list: Point[]) => list.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");

/**
 * Isometric box: returns the three visible faces as polygon point strings.
 * `s` is the half-size along the column axis; `sb` (defaults to `s`) along the row axis.
 */
function box(c: Point, s: number, height: number, lift = 0, sb = s) {
  const up = (p: Point, h: number): Point => [p[0], p[1] - h];
  const front = up(at(c, -s, -sb), lift);
  const right = up(at(c, s, -sb), lift);
  const back = up(at(c, s, sb), lift);
  const left = up(at(c, -s, sb), lift);
  return {
    top: pts([up(front, height), up(right, height), up(back, height), up(left, height)]),
    left: pts([left, front, up(front, height), up(left, height)]),
    right: pts([front, right, up(right, height), up(front, height)]),
  };
}

function PalletShape({ c, lift = 0 }: { c: Point; lift?: number }) {
  const base = box(c, 0.3, 4, lift);
  const load = box(c, 0.27, 20, lift + 4);
  return (
    <g>
      <polygon points={base.left} className={classes.woodDark} />
      <polygon points={base.right} className={classes.wood} />
      <polygon points={base.top} className={classes.wood} />
      <polygon points={load.left} className={classes.cartonDark} />
      <polygon points={load.right} className={classes.carton} />
      <polygon points={load.top} className={classes.cartonTop} />
    </g>
  );
}

const STORAGE = COLUMNS.flatMap((col) => [1, 2, 3, 4, 5].map((r) => `${col}${r}`)).filter((c) => c !== "A1");
// Back-to-front painting order so nearer bays overlap farther ones.
const PAINT_ORDER = [...STORAGE, "A1"].sort((a, b) => {
  const [ax, ay] = centre(a);
  const [bx, by] = centre(b);
  return ay - by || ax - bx;
});
const INITIAL = ["B2", "C4", "D1", "E3", "A4", "B5", "D5", "E1", "C2"];

/** Small deterministic random generator so the loop looks varied but is repeatable. */
function rng(seed: number) {
  return () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function FloorAnimation() {
  const reduceMotion = useReducedMotion();
  const [occupied, setOccupied] = useState<Set<string>>(() => new Set(INITIAL));
  const [shuttle, setShuttle] = useState({ code: "A1", ms: 0 });
  const [carrying, setCarrying] = useState(false);
  const [caption, setCaption] = useState("SH-01 idle at A1");

  useEffect(() => {
    if (reduceMotion) return;
    let cancelled = false;
    const rand = rng(2408);
    let pos = "A1";
    let palletNo = 1042;
    const stored = new Set(INITIAL);

    // Travel along the column first, then along the row, like a rail-guided shuttle.
    const travel = async (to: string) => {
      const legs = [`${to[0]}${pos[1]}`, to];
      for (const leg of legs) {
        if (leg === pos) continue;
        const cells = Math.abs(COLUMNS.indexOf(leg[0]) - COLUMNS.indexOf(pos[0])) + Math.abs(Number(leg[1]) - Number(pos[1]));
        const ms = cells * STEP_MS;
        setShuttle({ code: leg, ms });
        pos = leg;
        await sleep(ms + 60);
        if (cancelled) return;
      }
    };

    (async () => {
      await sleep(900);
      let load = true;
      while (!cancelled) {
        if (stored.size < 7) load = true;
        if (stored.size > 15) load = false;
        if (load) {
          const free = STORAGE.filter((c) => !stored.has(c));
          const bay = free[Math.floor(rand() * free.length)];
          const number = `PAL-${palletNo++}`;
          setCarrying(true);
          setCaption(`SH-01  ·  ${number}  A1 → ${bay}`);
          await sleep(500);
          await travel(bay);
          if (cancelled) return;
          stored.add(bay);
          setOccupied(new Set(stored));
          setCarrying(false);
          setCaption(`${number} stored in ${bay}`);
          await sleep(700);
          await travel("A1");
        } else {
          const list = [...stored];
          const bay = list[Math.floor(rand() * list.length)];
          setCaption(`SH-01  ·  unloading ${bay} → A1`);
          await travel(bay);
          if (cancelled) return;
          stored.delete(bay);
          setOccupied(new Set(stored));
          setCarrying(true);
          await sleep(400);
          await travel("A1");
          if (cancelled) return;
          setCarrying(false);
          setCaption(`Pallet from ${bay} left stock at A1`);
        }
        load = !load;
        await sleep(1100);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [reduceMotion]);

  const grid = useMemo(() => {
    const mid = centre("C3");
    return {
      slab: box(mid, 2.75, 10, -10),
      // Floor markings: column letters along the front-right edge, row numbers along the front-left edge.
      colLabels: COLUMNS.map((col) => ({ text: col, p: at(centre(`${col}1`), 0, -0.9) })),
      rowLabels: [1, 2, 3, 4, 5].map((r) => ({ text: String(r), p: at(centre(`A${r}`), -0.9, 0) })),
    };
  }, []);

  const [sx, sy] = centre(shuttle.code);

  return (
    <figure className={classes.figure} aria-hidden>
      <svg viewBox="-270 -265 540 370" className={classes.svg}>
        <defs>
          <pattern id="hatch" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="10" height="10" fill="#f2b705" />
            <rect width="4.5" height="10" fill="#1d2326" />
          </pattern>
        </defs>

        {/* concrete slab */}
        <polygon points={grid.slab.left} className={classes.slabSide} />
        <polygon points={grid.slab.right} className={classes.slabSideLight} />
        <polygon points={grid.slab.top} className={classes.slabTop} />

        {grid.colLabels.map(({ text, p }) => (
          <text key={text} x={p[0]} y={p[1]} className={classes.axis}>
            {text}
          </text>
        ))}
        {grid.rowLabels.map(({ text, p }) => (
          <text key={text} x={p[0]} y={p[1]} className={classes.axis}>
            {text}
          </text>
        ))}

        {/* bays, painted back to front */}
        {PAINT_ORDER.map((code) => {
          const c = centre(code);
          const tile = pts([at(c, -0.44, -0.44), at(c, 0.44, -0.44), at(c, 0.44, 0.44), at(c, -0.44, 0.44)]);
          const state = code === "A1" ? "transfer" : occupied.has(code) ? "occupied" : "free";
          return (
            <g key={code}>
              <polygon points={tile} className={classes.tile} data-state={state} fill={state === "transfer" ? "url(#hatch)" : undefined} />
              <text x={c[0]} y={c[1] + 4} className={classes.code} data-state={state}>
                {code}
              </text>
              {state === "occupied" && (
                <g className={classes.drop}>
                  <PalletShape c={c} />
                </g>
              )}
            </g>
          );
        })}

        {/* shuttle */}
        <g
          className={classes.shuttle}
          style={{ transform: `translate(${sx}px, ${sy}px)`, transitionDuration: `${shuttle.ms}ms` }}
        >
          {(() => {
            const body = box([0, 0], 0.36, 9, 0);
            const deck = box([0, 0], 0.3, 2, 9);
            return (
              <>
                <polygon points={body.left} className={classes.shuttleDark} />
                <polygon points={body.right} className={classes.shuttleSide} />
                <polygon points={body.top} className={classes.shuttleTop} />
                <polygon points={deck.top} className={classes.deck} />
                {carrying && <PalletShape c={[0, 0]} lift={11} />}
              </>
            );
          })()}
        </g>

        {/* dock: a truck backed up to A1 from the front-left side */}
        {(() => {
          const a1 = centre("A1");
          const trailer = box(at(a1, 0, -2.25), 0.34, 26, 0, 0.9);
          const cab = box(at(a1, 0, -3.45), 0.3, 18, 0, 0.26);
          return (
            <g>
              <polygon points={trailer.left} className={classes.truckDark} />
              <polygon points={trailer.right} className={classes.truck} />
              <polygon points={trailer.top} className={classes.truckTop} />
              <polygon points={cab.left} className={classes.cabDark} />
              <polygon points={cab.right} className={classes.cab} />
              <polygon points={cab.top} className={classes.cabTop} />
            </g>
          );
        })()}
      </svg>
      <figcaption className={classes.caption}>{caption}</figcaption>
    </figure>
  );
}
