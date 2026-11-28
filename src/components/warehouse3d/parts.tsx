import { useMemo, useRef, useState } from "react";
import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import * as THREE from "three";

import type { Location } from "../../api/types";
import { bayColors } from "../../theme";
import { CELL, FLOOR_SIZE, axisPositions, bayPosition } from "./layout";
import classes from "./Warehouse3D.module.css";

const STEEL_BLUE = "#2c5d8f";
const BEAM_ORANGE = "#e07b1f";
const CONCRETE = "#b9bfc3";
const WALL = "#d3d7da";

/** Concrete slab, low perimeter wall with a dock opening at A1, painted axis labels. */
export function Floor() {
  const wallH = 0.9;
  const t = 0.18;
  const half = FLOOR_SIZE / 2;
  return (
    <group>
      <mesh position={[0, -0.15, 0]} receiveShadow>
        <boxGeometry args={[FLOOR_SIZE, 0.3, FLOOR_SIZE]} />
        <meshStandardMaterial color={CONCRETE} roughness={0.95} />
      </mesh>
      {/* back, right, left walls */}
      <mesh position={[0, wallH / 2, -half]} castShadow receiveShadow>
        <boxGeometry args={[FLOOR_SIZE, wallH, t]} />
        <meshStandardMaterial color={WALL} roughness={0.9} />
      </mesh>
      <mesh position={[half, wallH / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[t, wallH, FLOOR_SIZE]} />
        <meshStandardMaterial color={WALL} roughness={0.9} />
      </mesh>
      <mesh position={[-half, wallH / 2, -0.9]} castShadow receiveShadow>
        <boxGeometry args={[t, wallH, FLOOR_SIZE - 1.8]} />
        <meshStandardMaterial color={WALL} roughness={0.9} />
      </mesh>
      {/* front wall, open in front of A1 */}
      <mesh position={[1.6, wallH / 2, half]} castShadow receiveShadow>
        <boxGeometry args={[FLOOR_SIZE - 3.2, wallH, t]} />
        <meshStandardMaterial color={WALL} roughness={0.9} />
      </mesh>
      {[...axisPositions.columns, ...axisPositions.rows].map(({ label, position }) => (
        <Html key={label} position={[...position]} center zIndexRange={[5, 0]} className={classes.axis}>
          {label}
        </Html>
      ))}
    </group>
  );
}

function useHatchTexture() {
  return useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const g = c.getContext("2d")!;
    g.fillStyle = bayColors.transfer;
    g.fillRect(0, 0, 64, 64);
    g.strokeStyle = "#1d2326";
    g.lineWidth = 10;
    for (let i = -64; i < 128; i += 22) {
      g.beginPath();
      g.moveTo(i, 0);
      g.lineTo(i + 64, 64);
      g.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 2);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, []);
}

/** A1: hatched dock zone with a roller conveyor and a truck outside the opening. */
export function TransferPoint({ selected, onSelect }: { selected: boolean; onSelect: () => void }) {
  const hatch = useHatchTexture();
  const [x, , z] = bayPosition("A1");
  return (
    <group>
      <mesh position={[x, 0.02, z]} receiveShadow onClick={stop(onSelect)} {...hoverCursor}>
        <boxGeometry args={[CELL - 0.18, 0.04, CELL - 0.18]} />
        <meshStandardMaterial map={hatch} roughness={0.8} />
      </mesh>
      <mesh position={[x, 0.18, z + 0.2]} castShadow>
        <boxGeometry args={[1.4, 0.28, 1.6]} />
        <meshStandardMaterial color="#5a646a" metalness={0.5} roughness={0.4} />
      </mesh>
      {Array.from({ length: 6 }, (_, i) => (
        <mesh key={i} position={[x, 0.34, z - 0.45 + i * 0.26]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.05, 0.05, 1.36, 10]} />
          <meshStandardMaterial color="#aab3b8" metalness={0.8} roughness={0.3} />
        </mesh>
      ))}
      <group position={[x, 0, FLOOR_SIZE / 2 + 2.2]}>
        <mesh position={[0, 0.95, 0]} castShadow>
          <boxGeometry args={[1.5, 1.4, 3]} />
          <meshStandardMaterial color="#f1f3f4" roughness={0.6} />
        </mesh>
        <mesh position={[0, 0.75, 1.95]} castShadow>
          <boxGeometry args={[1.4, 1, 0.9]} />
          <meshStandardMaterial color={BEAM_ORANGE} roughness={0.5} />
        </mesh>
      </group>
      <BayLabel code="A1" state="transfer" selected={selected} height={0.55} />
    </group>
  );
}

const hoverCursor = {
  onPointerOver: (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    document.body.style.cursor = "pointer";
  },
  onPointerOut: () => {
    document.body.style.cursor = "";
  },
};

/** Wrap a click so it does not fall through to bays behind, and ignores orbit drags. */
function stop(fn: () => void) {
  return (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (e.delta > 5) return; // pointer moved: this was an orbit drag, not a click
    fn();
  };
}

/** Wrapped pallet of cartons. */
function PalletMesh() {
  return (
    <group position={[0, 0.04, 0]}>
      <mesh position={[0, 0.07, 0]} castShadow>
        <boxGeometry args={[1.2, 0.14, 1]} />
        <meshStandardMaterial color="#c9a46a" roughness={0.9} />
      </mesh>
      {[0, 1].flatMap((ix) =>
        [0, 1].flatMap((iz) =>
          [0, 1].map((iy) => (
            <mesh key={`${ix}${iz}${iy}`} position={[-0.29 + ix * 0.58, 0.35 + iy * 0.41, -0.24 + iz * 0.48]} castShadow>
              <boxGeometry args={[0.56, 0.4, 0.46]} />
              <meshStandardMaterial color="#d8a35a" roughness={0.85} />
            </mesh>
          )),
        ),
      )}
      <mesh position={[0, 0.56, 0]}>
        <boxGeometry args={[1.2, 0.84, 1]} />
        <meshStandardMaterial color="#ffffff" transparent opacity={0.18} roughness={0.2} />
      </mesh>
    </group>
  );
}

/** Storage bay: coloured floor tile, rack frame, and a pallet when occupied. */
export function StorageBay({ location, selected, onSelect }: { location: Location; selected: boolean; onSelect: () => void }) {
  const [x, , z] = bayPosition(location.code);
  const occupied = !!location.pallet;
  const uprights: [number, number][] = [
    [-0.75, -0.65],
    [0.75, -0.65],
    [-0.75, 0.65],
    [0.75, 0.65],
  ];
  return (
    <group position={[x, 0, z]} onClick={stop(onSelect)} {...hoverCursor}>
      <mesh position={[0, 0.02, 0]} receiveShadow>
        <boxGeometry args={[CELL - 0.18, 0.04, CELL - 0.18]} />
        <meshStandardMaterial color={occupied ? bayColors.occupied : bayColors.free} roughness={0.7} />
      </mesh>
      {uprights.map(([dx, dz]) => (
        <mesh key={`${dx}${dz}`} position={[dx, 0.9, dz]} castShadow>
          <boxGeometry args={[0.08, 1.8, 0.08]} />
          <meshStandardMaterial color={STEEL_BLUE} metalness={0.4} roughness={0.5} />
        </mesh>
      ))}
      {[-0.65, 0.65].map((dz) => (
        <mesh key={dz} position={[0, 1.72, dz]} castShadow>
          <boxGeometry args={[1.58, 0.1, 0.08]} />
          <meshStandardMaterial color={BEAM_ORANGE} metalness={0.3} roughness={0.5} />
        </mesh>
      ))}
      {occupied && <PalletMesh />}
      <BayLabel code={location.code} state={occupied ? "occupied" : "free"} selected={selected} height={2.05} local />
    </group>
  );
}

/** Text label in the DOM above each bay, so state is never conveyed by colour alone. */
function BayLabel({
  code,
  state,
  selected,
  height,
  local = false,
}: {
  code: string;
  state: "free" | "occupied" | "transfer";
  selected: boolean;
  height: number;
  local?: boolean;
}) {
  const [x, , z] = local ? [0, 0, 0] : bayPosition(code);
  const text = state === "transfer" ? "TRANSFER" : state === "occupied" ? "OCC" : "FREE";
  return (
    <Html position={[x, height, z]} center zIndexRange={[10, 0]}>
      <div className={classes.label} data-state={state} data-selected={selected || undefined} aria-hidden>
        {code}
        <small>{text}</small>
      </div>
    </Html>
  );
}

/** Square outline on the floor around the selected bay. */
export function SelectionRing({ code }: { code: string | null }) {
  if (!code) return null;
  const [x, , z] = bayPosition(code);
  return (
    <mesh position={[x, 0.06, z]} rotation={[-Math.PI / 2, 0, Math.PI / 4]}>
      <ringGeometry args={[1.0, 1.12, 4, 1]} />
      <meshBasicMaterial color={bayColors.selected} />
    </mesh>
  );
}

/**
 * The shuttle parks beside the bay of its last operation (from the API) and glides
 * there when that changes. With frameloop="demand" frames are only drawn while it moves.
 */
export function Shuttle({ at, reduceMotion }: { at: string | null; reduceMotion: boolean }) {
  const ref = useRef<THREE.Group>(null);
  const invalidate = useThree((s) => s.invalidate);
  const target = useMemo(() => {
    const [x, , z] = bayPosition(at ?? "A1");
    return new THREE.Vector3(x + 0.75, 0, z - 0.85);
  }, [at]);
  const [initial] = useState(() => target.clone());

  useFrame(() => {
    const g = ref.current;
    if (!g) return;
    if (reduceMotion) {
      g.position.copy(target);
      return;
    }
    const d = g.position.distanceTo(target);
    if (d > 0.01) {
      g.position.lerp(target, 0.08);
      invalidate();
    }
  });

  return (
    <group ref={ref} position={initial} scale={0.7}>
      <mesh position={[0, 0.17, 0]} castShadow>
        <boxGeometry args={[1.1, 0.22, 0.9]} />
        <meshStandardMaterial color={bayColors.transfer} roughness={0.5} />
      </mesh>
      <mesh position={[0, 0.3, 0]} castShadow>
        <boxGeometry args={[0.9, 0.04, 0.7]} />
        <meshStandardMaterial color="#2b3236" />
      </mesh>
    </group>
  );
}
