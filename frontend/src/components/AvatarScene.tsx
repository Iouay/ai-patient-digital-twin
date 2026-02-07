import { Canvas, useFrame } from "@react-three/fiber";
import { Environment, Html } from "@react-three/drei";
import { useMemo, useRef, useState } from "react";
import * as THREE from "three";
import type { ScenarioKey } from "../sim/engine";
import HumanGLB from "./HumanGLB";

type Props = {
  winner?: ScenarioKey;
  selected: ScenarioKey;
  onSelect: (s: ScenarioKey) => void;

  // ✅ menu déroulant A/B/NONE
  onOpenMenu: (s: ScenarioKey) => void;

  labelA?: string;
  labelB?: string;
  labelN?: string;
};

function Avatar({
  scenario,
  position,
  selected,
  winner,
  onSelect,
  modelUrl,
}: {
  scenario: ScenarioKey;
  position: [number, number, number];
  selected: boolean;
  winner: boolean;
  onSelect: (s: ScenarioKey) => void;
  modelUrl: string;
}) {
  const ref = useRef<THREE.Group>(null);
  const [hovered, setHovered] = useState(false);

  const color = useMemo(() => {
    if (scenario === "A") return new THREE.Color("#2563EB"); // blue
    if (scenario === "B") return new THREE.Color("#16A34A"); // green
    return new THREE.Color("#DC2626"); // red
  }, [scenario]);

  useFrame((state, delta) => {
    if (!ref.current) return;
    ref.current.rotation.y += delta * 0.35;
    ref.current.position.y = position[1] + Math.sin(state.clock.elapsedTime * 1.1) * 0.06;

    const target = selected ? 1.08 : hovered ? 1.03 : 1.0;
    ref.current.scale.lerp(new THREE.Vector3(target, target, target), 0.12);
  });

  const showRing = winner || selected || hovered;

  return (
    <group
      ref={ref}
      position={position}
      onPointerOver={() => setHovered(true)}
      onPointerOut={() => setHovered(false)}
      onClick={() => onSelect(scenario)}
    >
      {showRing && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -1.05, 0]}>
          <ringGeometry args={[0.55, 0.78, 64]} />
          <meshBasicMaterial color={color} transparent opacity={winner ? 0.9 : hovered ? 0.55 : 0.4} />
        </mesh>
      )}

      <HumanGLB url={modelUrl} scale={0.9} position={[0, -1.0, 0]} rotation={[0, Math.PI, 0]} />

      <Html position={[0, -1.25, 0]} center>
        <div
          style={{
            padding: "6px 10px",
            borderRadius: 12,
            background: "rgba(255,255,255,0.85)",
            border: winner ? `1px solid ${color.getStyle()}` : "1px solid rgba(17,24,39,0.12)",
            color: "#111827",
            fontSize: 12,
            fontWeight: 900,
            backdropFilter: "blur(8px)",
            whiteSpace: "nowrap",
            boxShadow: "0 10px 24px rgba(17,24,39,0.10)",
          }}
        >
          {scenario === "A" ? "Slot A" : scenario === "B" ? "Slot B" : "Slot NONE"}
          {winner ? " • Recommended" : ""}
        </div>
      </Html>
    </group>
  );
}

export default function AvatarScene({
  winner,
  selected,
  onSelect,
  onOpenMenu,
  labelA = "Treatment A ▾",
  labelB = "Treatment B ▾",
  labelN = "No Treatment ▾",
}: Props) {
  const modelUrl = "/models/model/humanbody.glb";

  return (
    <div style={{ width: "100%" }}>
      <div style={{ height: 520, width: "100%", borderRadius: 18, overflow: "hidden" }}>
        <Canvas camera={{ position: [0, 2.2, 10], fov: 45 }}>
          <ambientLight intensity={1.5} />
          <directionalLight position={[6, 8, 4]} intensity={2.2} />
          <directionalLight position={[-6, 6, -4]} intensity={1.4} />
          <Environment preset="city" />

          {/* ✅ sol beige */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -1.1, 0]}>
            <planeGeometry args={[50, 50]} />
            <meshStandardMaterial color="#EFE6D6" />
          </mesh>

          <Avatar scenario="A" position={[-3.2, -0.05, 0]} selected={selected === "A"} winner={winner === "A"} onSelect={onSelect} modelUrl={modelUrl} />
          <Avatar scenario="B" position={[0, -0.05, 0]} selected={selected === "B"} winner={winner === "B"} onSelect={onSelect} modelUrl={modelUrl} />
          <Avatar scenario="NONE" position={[3.2, -0.05, 0]} selected={selected === "NONE"} winner={winner === "NONE"} onSelect={onSelect} modelUrl={modelUrl} />
        </Canvas>
      </div>

      {/* ✅ boutons sous les humains */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12, marginTop: 10 }}>
        <button style={btnStyle} onClick={() => onOpenMenu("A")}>{labelA}</button>
        <button style={btnStyle} onClick={() => onOpenMenu("B")}>{labelB}</button>
        <button style={btnStyle} onClick={() => onOpenMenu("NONE")}>{labelN}</button>
      </div>
    </div>
  );
}

const btnStyle: React.CSSProperties = {
  padding: "10px 12px",
  borderRadius: 12,
  border: "1px solid rgba(17,24,39,0.12)",
  background: "rgba(255,255,255,0.88)",
  color: "#111827",
  fontWeight: 950,
  cursor: "pointer",
  boxShadow: "0 10px 24px rgba(17,24,39,0.10)",
};
