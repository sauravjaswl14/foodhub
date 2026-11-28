"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { ContactShadows } from "@react-three/drei";
import { Component, useMemo, useRef, type ReactNode } from "react";
import * as THREE from "three";

/** Mutable control object – GSAP tweens these numbers, the render loop reads them (no React re-renders). */
export type BurgerControl = { intro: number; explode: number };

const N = 6;
const REST = [0.25, 0.8, 1.09, 1.2, 1.38, 1.5]; // resting y of each layer
const SPREAD = [0, 0.45, 0.9, 1.35, 1.85, 2.5]; // extra y when exploded
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const easeOutBack = (t: number) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};

function Lettuce() {
  const geo = useMemo(() => {
    const g = new THREE.RingGeometry(0.15, 1.78, 72, 4);
    const p = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const y = p.getY(i);
      const r = Math.hypot(x, y);
      const a = Math.atan2(y, x);
      p.setZ(i, Math.sin(a * 9) * 0.1 * (r / 1.78) + Math.sin(a * 17) * 0.03);
    }
    g.computeVertexNormals();
    return g;
  }, []);
  return (
    <mesh geometry={geo} rotation={[-Math.PI / 2, 0, 0]}>
      <meshStandardMaterial color="#6fbf4a" roughness={0.55} side={THREE.DoubleSide} />
    </mesh>
  );
}

function TopBun() {
  const seeds = useMemo(() => {
    const out: { pos: [number, number, number]; rot: [number, number, number] }[] = [];
    const o = new THREE.Object3D();
    const count = 26;
    for (let k = 0; k < count; k++) {
      const theta = k * 2.399963;
      const polar = ((k + 0.6) / count) * 1.05;
      const R = 1.57;
      const p = new THREE.Vector3(
        Math.sin(polar) * Math.cos(theta) * R,
        Math.cos(polar) * R * 0.85,
        Math.sin(polar) * Math.sin(theta) * R,
      );
      o.position.copy(p);
      o.lookAt(p.clone().multiplyScalar(2));
      o.rotateZ(theta);
      out.push({ pos: [p.x, p.y, p.z], rot: [o.rotation.x, o.rotation.y, o.rotation.z] });
    }
    return out;
  }, []);

  return (
    <group>
      <mesh scale={[1, 0.85, 1]}>
        <sphereGeometry args={[1.58, 56, 28, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color="#e2a044" roughness={0.45} side={THREE.DoubleSide} />
      </mesh>
      {seeds.map((s, i) => (
        <mesh key={i} position={s.pos} rotation={s.rot} scale={[1.3, 0.45, 0.7]}>
          <sphereGeometry args={[0.07, 10, 8]} />
          <meshStandardMaterial color="#fff3d1" roughness={0.4} />
        </mesh>
      ))}
    </group>
  );
}

function Burger({ ctl, reduced }: { ctl: BurgerControl; reduced: boolean }) {
  const root = useRef<THREE.Group>(null);
  const layers = useRef<(THREE.Group | null)[]>([]);
  const spin = useRef(0);

  useFrame((state, dt) => {
    const g = root.current;
    if (!g) return;
    const { intro, explode } = ctl;
    if (!reduced) spin.current += dt * 0.35;

    g.rotation.y = spin.current + state.pointer.x * 0.5 + explode * 0.9;
    g.rotation.x = THREE.MathUtils.lerp(g.rotation.x, -state.pointer.y * 0.12 + 0.12, 0.08);
    const s = 1 - explode * 0.2;
    g.scale.setScalar(s);
    g.position.y = -1.55 + explode * 0.25;

    for (let i = 0; i < N; i++) {
      const lg = layers.current[i];
      if (!lg) continue;
      // each layer starts falling slightly after the previous one
      const local = clamp01(intro * (N + 1.5) - i);
      const drop = (1 - easeOutBack(local)) * 9;
      lg.position.y = REST[i] + SPREAD[i] * explode + drop;
      lg.rotation.y = explode * (i % 2 ? 0.9 : -0.9) * (i / N);
      lg.visible = local > 0;
    }
  });

  const set = (i: number) => (el: THREE.Group | null) => {
    layers.current[i] = el;
  };

  return (
    <group ref={root}>
      <group ref={set(0)}>
        <mesh>
          <cylinderGeometry args={[1.48, 1.32, 0.5, 56]} />
          <meshStandardMaterial color="#d9923b" roughness={0.5} />
        </mesh>
      </group>
      <group ref={set(1)}>
        <mesh>
          <cylinderGeometry args={[1.58, 1.58, 0.52, 56]} />
          <meshStandardMaterial color="#4a2a1c" roughness={0.8} />
        </mesh>
      </group>
      <group ref={set(2)}>
        <mesh rotation={[0, Math.PI / 4, 0]}>
          <boxGeometry args={[2.7, 0.09, 2.7]} />
          <meshStandardMaterial color="#ffc83d" roughness={0.35} />
        </mesh>
      </group>
      <group ref={set(3)}>
        <mesh>
          <cylinderGeometry args={[1.38, 1.38, 0.14, 48]} />
          <meshStandardMaterial color="#d6342c" roughness={0.3} />
        </mesh>
      </group>
      <group ref={set(4)}>
        <Lettuce />
      </group>
      <group ref={set(5)}>
        <TopBun />
      </group>
    </group>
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

export default function BurgerScene({ ctl, reduced = false }: { ctl: BurgerControl; reduced?: boolean }) {
  return (
    <Boundary
      fallback={
        <div className="grid h-full w-full place-items-center text-[10rem]" role="img" aria-label="A burger">
          🍔
        </div>
      }
    >
      <Canvas
        dpr={[1, 2]}
        camera={{ position: [0, 0.8, 10], fov: 34 }}
        gl={{ antialias: true, alpha: true }}
        aria-label="Interactive 3D burger"
      >
        <ambientLight intensity={0.9} />
        <directionalLight position={[4, 6, 5]} intensity={2.3} color="#fff1d6" />
        <directionalLight position={[-5, 2, -3]} intensity={0.9} color="#ffd9a0" />
        <pointLight position={[0, -2, 4]} intensity={8} color="#ff9a5a" distance={12} />
        <Burger ctl={ctl} reduced={reduced} />
        <ContactShadows position={[0, -2.35, 0]} opacity={0.35} scale={9} blur={2.6} far={4} color="#10281c" />
      </Canvas>
    </Boundary>
  );
}
