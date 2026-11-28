import { Component, useEffect, useRef, useState, type ReactNode } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { SegmentedControl, Text } from "@mantine/core";
import { useReducedMotion } from "@mantine/hooks";
import * as THREE from "three";

import type { Location } from "../../api/types";
import { hasWebGL } from "./layout";
import { Floor, SelectionRing, Shuttle, StorageBay, TransferPoint } from "./parts";
import classes from "./Warehouse3D.module.css";

const VIEWS = {
  iso: new THREE.Vector3(-8.2, 10.8, 12.2),
  top: new THREE.Vector3(0, 19, 0.01),
};
type View = keyof typeof VIEWS;
const TARGET = new THREE.Vector3(0, 0, 0.6);

/** Moves the camera to the chosen preset; the user can orbit freely afterwards. */
function CameraRig({ view, reduceMotion }: { view: View; reduceMotion: boolean }) {
  const { camera, invalidate } = useThree();
  const goal = useRef<THREE.Vector3 | null>(null);

  useEffect(() => {
    goal.current = VIEWS[view].clone();
    if (reduceMotion) {
      camera.position.copy(goal.current);
      goal.current = null;
    }
    invalidate();
  }, [view, reduceMotion, camera, invalidate]);

  useFrame(() => {
    if (!goal.current) return;
    camera.position.lerp(goal.current, 0.1);
    camera.lookAt(TARGET);
    if (camera.position.distanceTo(goal.current) < 0.05) goal.current = null;
    invalidate();
  });
  return null;
}

interface Props {
  locations: Location[];
  shuttleAt: string | null;
  selected: string | null;
  onSelect: (code: string) => void;
}

function Scene({ locations, shuttleAt, selected, onSelect, view, reduceMotion }: Props & { view: View; reduceMotion: boolean }) {
  return (
    <>
      <hemisphereLight args={["#ffffff", "#8a9399", 1.6]} />
      <directionalLight
        position={[-8, 16, 10]}
        intensity={1.6}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-10}
        shadow-camera-right={10}
        shadow-camera-top={10}
        shadow-camera-bottom={-10}
      />
      <Floor />
      {locations.map((loc) =>
        loc.kind === "TRANSFER" ? (
          <TransferPoint key={loc.code} selected={selected === loc.code} onSelect={() => onSelect(loc.code)} />
        ) : (
          <StorageBay key={loc.code} location={loc} selected={selected === loc.code} onSelect={() => onSelect(loc.code)} />
        ),
      )}
      <SelectionRing code={selected} />
      <Shuttle at={shuttleAt} reduceMotion={reduceMotion} />
      <OrbitControls
        makeDefault
        target={TARGET}
        enableDamping
        maxPolarAngle={Math.PI / 2.15}
        minDistance={7}
        maxDistance={32}
      />
      <CameraRig view={view} reduceMotion={reduceMotion} />
    </>
  );
}

/** If WebGL fails mid-session the plan grid is still there, so show a short notice instead of crashing. */
class SceneErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? <Unavailable /> : this.props.children;
  }
}

function Unavailable() {
  return (
    <div className={classes.fallback}>
      <Text size="sm" c="dimmed" maw={320}>
        The 3D view is not available on this device. The plan view shows the same floor and works everywhere.
      </Text>
    </div>
  );
}

export default function Warehouse3D(props: Props) {
  const reduceMotion = useReducedMotion() ?? false;
  const [view, setView] = useState<View>("iso");
  const [supported] = useState(hasWebGL);

  return (
    <div
      className={classes.stage}
      data-testid="warehouse-3d"
      role="region"
      aria-label="3D view of the warehouse floor. The plan view has the same bays for keyboard and screen reader use."
    >
      {supported ? (
        <SceneErrorBoundary>
          <SegmentedControl
            className={classes.camera}
            size="xs"
            value={view}
            onChange={(v) => setView(v as View)}
            data={[
              { value: "iso", label: "Isometric" },
              { value: "top", label: "Top-down" },
            ]}
            aria-label="Camera"
          />
          <Canvas
            shadows
            frameloop="demand"
            dpr={[1, 2]}
            camera={{ position: VIEWS.iso.toArray(), fov: 38, near: 0.1, far: 200 }}
            onPointerMissed={() => (document.body.style.cursor = "")}
          >
            <Scene {...props} view={view} reduceMotion={reduceMotion} />
          </Canvas>
          <span className={classes.hint}>drag to orbit · scroll or pinch to zoom · click a bay</span>
        </SceneErrorBoundary>
      ) : (
        <Unavailable />
      )}
    </div>
  );
}
