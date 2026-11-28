"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { Component, useMemo, useRef, type ReactNode } from "react";
import * as THREE from "three";

const SPAN = 36; // world width that scrolls past and wraps

function Wheel({ x, speed }: { x: number; speed: number }) {
  const ref = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    if (ref.current) ref.current.rotation.z -= dt * speed;
  });
  return (
    <group position={[x, 0.42, 0]}>
      <group ref={ref}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.42, 0.42, 0.22, 28]} />
          <meshStandardMaterial color="#121212" roughness={0.9} />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.2, 0.2, 0.26, 16]} />
          <meshStandardMaterial color="#d8d8d0" metalness={0.6} roughness={0.3} />
        </mesh>
        {/* a spoke so the spin is visible */}
        <mesh>
          <boxGeometry args={[0.7, 0.05, 0.27]} />
          <meshStandardMaterial color="#8a8a82" />
        </mesh>
      </group>
    </group>
  );
}

function Scooter({ brand, reduced }: { brand: string; reduced: boolean }) {
  const body = useRef<THREE.Group>(null);
  useFrame((s) => {
    if (!body.current || reduced) return;
    const t = s.clock.elapsedTime;
    body.current.position.y = Math.sin(t * 9) * 0.015;
    body.current.rotation.z = Math.sin(t * 2.2) * 0.012;
  });
  const sp = reduced ? 0 : 14;
  return (
    <group ref={body} position={[0, 0, 0]}>
      <Wheel x={-1.05} speed={sp} />
      <Wheel x={1.15} speed={sp} />
      {/* floor board + body */}
      <mesh position={[0.1, 0.62, 0]}>
        <boxGeometry args={[1.9, 0.18, 0.62]} />
        <meshStandardMaterial color="#f3f5e6" roughness={0.4} />
      </mesh>
      <mesh position={[-0.85, 0.95, 0]} rotation={[0, 0, 0.18]}>
        <boxGeometry args={[0.85, 0.7, 0.68]} />
        <meshStandardMaterial color="#f3f5e6" roughness={0.4} />
      </mesh>
      {/* front shield + handlebar */}
      <mesh position={[0.95, 1.1, 0]} rotation={[0, 0, -0.18]}>
        <boxGeometry args={[0.16, 1.0, 0.62]} />
        <meshStandardMaterial color="#f3f5e6" roughness={0.4} />
      </mesh>
      <mesh position={[0.82, 1.62, 0]}>
        <boxGeometry args={[0.12, 0.1, 0.95]} />
        <meshStandardMaterial color="#10281c" />
      </mesh>
      <mesh position={[0.88, 1.5, 0]}>
        <sphereGeometry args={[0.11, 12, 10]} />
        <meshStandardMaterial color="#ffe27a" emissive="#ffe27a" emissiveIntensity={0.9} />
      </mesh>
      {/* seat */}
      <mesh position={[-0.35, 1.0, 0]}>
        <boxGeometry args={[0.95, 0.16, 0.5]} />
        <meshStandardMaterial color="#1b1b1b" roughness={0.8} />
      </mesh>
      {/* delivery box in the tenant's brand colour */}
      <mesh position={[-1.25, 1.55, 0]}>
        <boxGeometry args={[0.95, 0.85, 0.9]} />
        <meshStandardMaterial color={brand} roughness={0.45} />
      </mesh>
      <mesh position={[-1.25, 2.0, 0]}>
        <boxGeometry args={[1.0, 0.1, 0.95]} />
        <meshStandardMaterial color="#10281c" roughness={0.6} />
      </mesh>
      {/* rider */}
      <mesh position={[-0.2, 1.65, 0]} rotation={[0, 0, -0.15]}>
        <capsuleGeometry args={[0.24, 0.6, 6, 12]} />
        <meshStandardMaterial color="#10281c" roughness={0.7} />
      </mesh>
      <mesh position={[0.05, 2.4, 0]}>
        <sphereGeometry args={[0.24, 20, 16]} />
        <meshStandardMaterial color="#f0c9a0" roughness={0.6} />
      </mesh>
      <mesh position={[0.05, 2.5, 0]}>
        <sphereGeometry args={[0.27, 20, 12, 0, Math.PI * 2, 0, Math.PI / 1.9]} />
        <meshStandardMaterial color={brand} roughness={0.35} />
      </mesh>
      <mesh position={[0.45, 1.45, 0.0]} rotation={[0, 0, 0.9]}>
        <capsuleGeometry args={[0.09, 0.62, 4, 8]} />
        <meshStandardMaterial color="#10281c" roughness={0.7} />
      </mesh>
    </group>
  );
}

/** Road dashes, parallax skyline and speed streaks, all scrolling left and wrapping. */
function World({ reduced }: { reduced: boolean }) {
  const dashes = useRef<THREE.Group>(null);
  const near = useRef<THREE.Group>(null);
  const far = useRef<THREE.Group>(null);

  const buildings = useMemo(() => {
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const make = (count: number, z: number, hMin: number, hMax: number, palette: string[]) =>
      Array.from({ length: count }, (_, i) => ({
        x: (i / count) * SPAN - SPAN / 2,
        h: hMin + rnd() * (hMax - hMin),
        w: 1.4 + rnd() * 1.6,
        z,
        c: palette[Math.floor(rnd() * palette.length)],
      }));
    return {
      near: make(11, -4.2, 1.6, 4.4, ["#1c3f2d", "#245039", "#2c5e44"]),
      far: make(14, -8, 3, 8, ["#17352a", "#1b3c2f", "#205040"]),
    };
  }, []);

  useFrame((_, dt) => {
    if (reduced) return;
    const wrap = (g: THREE.Group | null, speed: number) => {
      if (!g) return;
      g.position.x -= dt * speed;
      if (g.position.x < -SPAN / 2) g.position.x += SPAN;
    };
    wrap(dashes.current, 9);
    wrap(near.current, 3.2);
    wrap(far.current, 1.4);
  });

  const repeat = (list: typeof buildings.near) => [...list, ...list.map((b) => ({ ...b, x: b.x + SPAN }))];

  return (
    <>
      {/* road */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
        <planeGeometry args={[60, 8]} />
        <meshStandardMaterial color="#0c1f16" roughness={1} />
      </mesh>
      <group ref={dashes}>
        {Array.from({ length: 16 }, (_, i) => (
          <mesh key={i} position={[(i / 16) * SPAN - SPAN / 2, 0.01, 1.7]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[1.2, 0.12]} />
            <meshBasicMaterial color="#ffe27a" />
          </mesh>
        ))}
      </group>
      <group ref={near}>
        {repeat(buildings.near).map((b, i) => (
          <mesh key={i} position={[b.x, b.h / 2, b.z]}>
            <boxGeometry args={[b.w, b.h, 1.4]} />
            <meshStandardMaterial color={b.c} roughness={0.9} />
          </mesh>
        ))}
      </group>
      <group ref={far}>
        {repeat(buildings.far).map((b, i) => (
          <mesh key={i} position={[b.x, b.h / 2, b.z]}>
            <boxGeometry args={[b.w * 1.3, b.h, 1.6]} />
            <meshStandardMaterial color={b.c} roughness={1} />
          </mesh>
        ))}
      </group>
    </>
  );
}

class Boundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

export default function ScooterScene({ brand = "#ff5a1f", reduced = false }: { brand?: string; reduced?: boolean }) {
  return (
    <Boundary
      fallback={
        <div className="grid h-full w-full place-items-center text-[8rem]" role="img" aria-label="A delivery scooter">
          🛵
        </div>
      }
    >
      <Canvas dpr={[1, 2]} camera={{ position: [3.2, 2.4, 7.2], fov: 38 }} gl={{ antialias: true, alpha: true }} aria-label="3D delivery scooter driving through the city">
        <ambientLight intensity={0.85} />
        <directionalLight position={[5, 8, 6]} intensity={2.2} color="#fff1d6" />
        <pointLight position={[-4, 3, 3]} intensity={10} color={brand} distance={14} />
        <Scooter brand={brand} reduced={reduced} />
        <World reduced={reduced} />
        <CameraRig reduced={reduced} />
      </Canvas>
    </Boundary>
  );
}

function CameraRig({ reduced }: { reduced: boolean }) {
  useFrame((s) => {
    if (reduced) return;
    s.camera.position.x = 3.2 + s.pointer.x * 0.8;
    s.camera.position.y = 2.4 + s.pointer.y * 0.4;
    s.camera.lookAt(0, 1.2, 0);
  });
  return null;
}
