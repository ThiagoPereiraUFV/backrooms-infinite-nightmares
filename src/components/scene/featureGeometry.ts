import * as THREE from "three";
import { CELL_SIZE } from "@/config/constants";
import type { FeatureKind } from "@/engine/generation/placeFeatures";
import { MeshKit, roughen } from "./meshKit";

/**
 * One geometry per structural-feature kind for the whole game — the structural
 * twin of furnitureGeometry.ts. Every geometry is authored for `axis === 0`;
 * `ChunkMesh` rotates 90° for `axis === 1` via the instance matrix.
 *
 * `ceilingOpening` and `ceilingRun` are built with y = 0 at the *ceiling*
 * because their world height depends on the level's `ceilingHeight`.
 *
 * Vertex colours of `wallBreach` and `ceilingOpening` multiply the level's
 * wall / ceiling colour, so their broken edges match the surface around them.
 */

const signs = [-1, 1] as const;
const DOOR_HEIGHT = 2.15;
const JAMB = 0.14;

/** Frame with casings plus a panelled leaf swung open against one jamb. */
const buildDoorway = (kit: MeshKit): void => {
  const half = CELL_SIZE / 2;
  const trim = "#a89478";
  for (const side of signs) {
    kit.box([JAMB, DOOR_HEIGHT, 0.5], "#8c785e", {
      at: [side * (half - JAMB / 2), DOOR_HEIGHT / 2, 0],
    });
    for (const face of signs) {
      kit.rbox([JAMB + 0.05, DOOR_HEIGHT + JAMB, 0.05], 0.018, trim, {
        at: [side * (half - JAMB / 2 - 0.02), (DOOR_HEIGHT + JAMB) / 2, face * 0.275],
      });
      kit.rbox([0.2, 0.22, 0.065], 0.01, trim, {
        at: [side * (half - JAMB / 2 - 0.02), 0.11, face * 0.275],
      });
    }
  }
  kit.box([CELL_SIZE - JAMB * 2, JAMB, 0.5], "#8c785e", { at: [0, DOOR_HEIGHT + JAMB / 2, 0] });
  for (const face of signs) {
    kit.rbox([CELL_SIZE, JAMB + 0.05, 0.06], 0.018, trim, {
      at: [0, DOOR_HEIGHT + JAMB / 2 + 0.02, face * 0.28],
    });
    kit.rbox([CELL_SIZE, 0.04, 0.09], 0.012, trim, {
      at: [0, DOOR_HEIGHT + JAMB + 0.06, face * 0.29],
    });
  }

  // The leaf stands perpendicular to the frame, its inner face toward -X.
  const leafH = DOOR_HEIGHT - 0.04;
  const leafW = 0.95;
  const x = half - JAMB - 0.06;
  const z = 0.27 + leafW / 2;
  kit.rbox([0.045, leafH, leafW], 0.006, "#7d5f42", { at: [x, leafH / 2 + 0.012, z] });
  for (const face of signs) {
    for (const [y, h] of [
      [0.45, 0.55],
      [1.12, 0.6],
      [1.76, 0.48],
    ]) {
      for (const column of signs) {
        const pz = z + column * 0.21;
        kit.box([0.018, h, 0.3], "#634a33", { at: [x + face * 0.022, y, pz] });
        kit.rbox([0.02, h - 0.09, 0.21], 0.009, "#84664a", { at: [x + face * 0.027, y, pz] });
      }
    }
    kit.cyl(0.035, 0.035, 0.012, "#c2a35a", {
      at: [x + face * 0.035, 0.98, z + leafW / 2 - 0.09],
      rot: [0, 0, Math.PI / 2],
    });
    kit.ball([0.035, 0.032, 0.032], "#c2a35a", {
      at: [x + face * 0.072, 0.98, z + leafW / 2 - 0.09],
    });
  }
  for (const y of [0.25, 1.05, 1.9]) {
    kit.cyl(0.015, 0.015, 0.11, "#c2a35a", { at: [x, y, z - leafW / 2] });
  }
};

/**
 * Smashed drywall on both faces of the wall block: a jagged cavity with studs,
 * snapped laths, peeling edges and fallen debris. It sits just proud of the
 * wall, which fills the whole cell.
 */
const buildWallBreach = (kit: MeshKit): void => {
  const points = 17;
  const radii = Array.from({ length: points }, () => 0.62 + kit.rng.next() * 0.42);
  const ring = (grow: number) =>
    radii.map((r, i) => {
      const a = (i / points) * Math.PI * 2;
      return new THREE.Vector2(Math.cos(a) * (r + grow) * 0.95, Math.sin(a) * (r + grow));
    });
  const cy = 1.25;
  for (const face of signs) {
    const turn: [number, number, number] = [0, face > 0 ? 0 : Math.PI, 0];
    const surface = face * (CELL_SIZE / 2);
    const flat = (shape: THREE.Shape, color: string, out: number) =>
      kit.add(new THREE.ShapeGeometry(shape), color, {
        at: [0, cy, surface + face * out],
        rot: turn,
      });
    flat(new THREE.Shape(ring(0)), "#1c1a18", 0.004);
    // Crumbled plaster rim standing proud of the wall.
    const rim = new THREE.Shape(ring(0.09));
    rim.holes.push(new THREE.Path(ring(0)));
    kit.add(new THREE.ExtrudeGeometry(rim, { depth: 0.035, bevelEnabled: false }), "#d8d4cc", {
      at: [0, cy, surface - (face < 0 ? 0.035 : 0)],
    });
    for (const x of [-0.34, 0.3]) {
      kit.box([0.09, 1.25, 0.02], "#6a5038", { at: [x, cy, surface + face * 0.014] });
    }
    for (let i = 0; i < 6; i++) {
      const broken = 0.35 + kit.rng.next() * 0.55;
      const side = i % 2 ? 1 : -1;
      kit.box([broken, 0.04, 0.012], "#8a7052", {
        at: [side * (0.6 - broken / 2), cy - 0.5 + i * 0.2, surface + face * 0.028],
        rot: [0, 0, (kit.rng.next() - 0.5) * 0.3],
      });
    }
    kit.rbox([0.34, 0.26, 0.02], 0.005, "#e8e4dc", {
      at: [-0.6, cy - 0.62, surface + face * 0.09],
      rot: [face * 0.45, 0, 0.3],
    });
    for (let i = 0; i < 14; i++) {
      const size = 0.04 + kit.rng.next() * 0.09;
      const chunk = roughen(new THREE.IcosahedronGeometry(size, 0), 0.3, i, 30);
      kit.add(chunk, i % 3 ? "#cfcbc3" : "#a89c8c", {
        at: [
          (kit.rng.next() - 0.5) * 1.4,
          size * 0.35,
          surface + face * (size + kit.rng.next() * 0.25),
        ],
        scale: [1, 0.45, 1],
        rot: [0, kit.rng.next() * 3, 0],
      });
    }
  }
};

/**
 * A missing ceiling tile: dark plenum inside a T-bar frame, a tile hanging by
 * one edge and loose wiring. y = 0 is the ceiling plane.
 */
const buildCeilingOpening = (kit: MeshKit): void => {
  const size = CELL_SIZE * 0.5;
  kit.box([size, 0.004, size], "#0b0b0b", { at: [0, -0.004, 0] });
  for (const s of signs) {
    kit.box([size + 0.1, 0.035, 0.05], "#d4d4d4", { at: [0, -0.018, (s * size) / 2] });
    kit.box([0.05, 0.035, size + 0.1], "#d4d4d4", { at: [(s * size) / 2, -0.018, 0] });
  }
  kit.box([size, 0.02, 0.025], "#8c8c8c", { at: [0, -0.014, 0.2] });
  const drop = 0.75;
  const width = size * 0.48;
  kit.rbox([width, 0.028, 0.9], 0.008, "#f0f0f0", {
    at: [-size / 4, -0.035 - Math.sin(drop) * 0.45, -size / 2 + Math.cos(drop) * 0.45],
    rot: [drop, 0, 0],
  });
  for (const [x, z, length] of [
    [0.35, -0.2, 0.55],
    [0.55, 0.3, 0.35],
  ]) {
    kit.rod([x, 0, z], [x + 0.08, -length * 0.6, z + 0.05], 0.008, "#202020");
    kit.rod([x + 0.08, -length * 0.6, z + 0.05], [x + 0.02, -length, z + 0.14], 0.008, "#202020");
  }
};

/** Pipes with couplings and a rectangular duct along the X axis, on threaded-rod hangers. */
const buildCeilingRun = (kit: MeshKit): void => {
  const length = CELL_SIZE;
  const along: [number, number, number] = [0, 0, Math.PI / 2];
  const pipes = [
    { z: -0.5, y: -0.17, r: 0.09, color: "#7c4a2c" },
    { z: -0.24, y: -0.14, r: 0.055, color: "#8b9094" },
    { z: -0.08, y: -0.13, r: 0.035, color: "#a8341f" },
  ];
  for (const { z, y, r, color } of pipes) {
    kit.cyl(r, r, length, color, { at: [0, y, z], rot: along }, 12);
    for (const x of [-1.5, 0.35]) {
      kit.cyl(r * 1.3, r * 1.3, 0.07, "#5c5f60", { at: [x, y, z], rot: along }, 12);
    }
  }
  kit.box([length, 0.24, 0.46], "#9aa0a2", { at: [0, -0.19, 0.38] });
  for (let x = -1.6; x <= 1.6; x += 0.8) {
    kit.box([0.035, 0.27, 0.49], "#7c8284", { at: [x, -0.19, 0.38] });
  }
  for (const x of [-1.2, 1.2]) {
    kit.box([0.05, 0.03, 1.32], "#4a4e52", { at: [x, -0.33, 0.01] });
    for (const z of [-0.63, 0.08, 0.66]) {
      kit.cyl(0.009, 0.009, 0.33, "#4a4e52", { at: [x, -0.165, z] });
    }
  }
};

const BUILDERS: Record<FeatureKind, (kit: MeshKit) => void> = {
  doorway: buildDoorway,
  wallBreach: buildWallBreach,
  ceilingOpening: buildCeilingOpening,
  ceilingRun: buildCeilingRun,
};

const cache = new Map<FeatureKind, THREE.BufferGeometry>();

export function featureGeometry(kind: FeatureKind): THREE.BufferGeometry {
  const cached = cache.get(kind);
  if (cached) return cached;
  const kit = new MeshKit(kind);
  BUILDERS[kind](kit);
  const geometry = kit.build(kind === "doorway" ? 0.3 : 0);
  cache.set(kind, geometry);
  return geometry;
}

/** Every FeatureKind has a builder — checked once at module init in dev. */
if (process.env.NODE_ENV !== "production") {
  const kinds: FeatureKind[] = ["doorway", "wallBreach", "ceilingOpening", "ceilingRun"];
  for (const kind of kinds) {
    if (!BUILDERS[kind]) throw new Error(`Missing feature geometry builder: "${kind}"`);
  }
}
