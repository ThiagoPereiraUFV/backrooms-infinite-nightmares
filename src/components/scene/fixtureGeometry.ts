import * as THREE from "three";
import { CELL_SIZE } from "@/config/constants";
import type { LightingMode } from "@/engine/generation/levelProfile";
import { MeshKit } from "./meshKit";

/**
 * Ceiling light fixtures, hanging downward from y = 0 (the ceiling). The
 * fixture material is unlit, so vertex colours are brightness multipliers of
 * the level's light colour: 1 glows, dark values read as housing.
 */

const LIT = "#ffffff";
const HOUSING = "#4c4c4c";
const EDGE = "#7a7a7a";
const signs = [-1, 1] as const;

const troffer = (kit: MeshKit): void => {
  const w = CELL_SIZE * 0.55;
  const d = CELL_SIZE * 0.3;
  for (const s of signs) {
    kit.box([w, 0.05, 0.06], HOUSING, { at: [0, -0.025, s * (d / 2 - 0.03)] });
    kit.box([0.06, 0.05, d - 0.12], HOUSING, { at: [s * (w / 2 - 0.03), -0.025, 0] });
  }
  kit.box([w - 0.12, 0.008, d - 0.12], "#c4c4c4", { at: [0, -0.008, 0] });
  for (const z of [-0.3, 0, 0.3]) {
    kit.cyl(0.035, 0.035, w - 0.24, LIT, { at: [0, -0.04, z], rot: [0, 0, Math.PI / 2] }, 10);
    for (const s of signs) {
      kit.box([0.05, 0.05, 0.09], EDGE, { at: [s * (w / 2 - 0.09), -0.04, z] });
    }
  }
  // Louvres across the tubes.
  for (let i = 1; i < 9; i++) {
    kit.box([0.012, 0.014, d - 0.12], EDGE, { at: [-w / 2 + (w * i) / 9, -0.082, 0] });
  }
  kit.box([w - 0.12, 0.014, 0.012], EDGE, { at: [0, -0.082, 0] });
};

const caged = (kit: MeshKit): void => {
  kit.cyl(0.2, 0.22, 0.05, HOUSING, { at: [0, -0.025, 0] }, 16);
  kit.cyl(0.09, 0.09, 0.07, EDGE, { at: [0, -0.08, 0] }, 12);
  kit.lathe(
    [
      [0, -0.34],
      [0.08, -0.32],
      [0.12, -0.25],
      [0.11, -0.18],
      [0.07, -0.11],
      [0.06, -0.1],
    ],
    LIT,
    {},
    14,
  );
  for (let i = 0; i < 3; i++) {
    kit.torus(
      0.16,
      0.009,
      HOUSING,
      { at: [0, -0.2, 0], rot: [0, (i * Math.PI) / 3, 0], scale: [1, 1.15, 1] },
      20,
    );
  }
  for (const [y, r] of [
    [-0.07, 0.12],
    [-0.2, 0.16],
    [-0.31, 0.12],
  ]) {
    kit.torus(r, 0.009, HOUSING, { at: [0, y, 0], rot: [Math.PI / 2, 0, 0] }, 20);
  }
};

const emergency = (kit: MeshKit): void => {
  kit.rbox([0.62, 0.14, 0.2], 0.03, HOUSING, { at: [0, -0.07, 0] });
  for (const s of signs) {
    kit.cyl(0.02, 0.02, 0.07, EDGE, { at: [s * 0.18, -0.16, 0] });
    kit.cyl(0.1, 0.075, 0.09, HOUSING, { at: [s * 0.18, -0.2, 0.02], rot: [0.55, 0, 0] }, 14);
    kit.ball([0.082, 0.045, 0.082], LIT, { at: [s * 0.18, -0.24, 0.047], rot: [0.55, 0, 0] });
  }
  kit.box([0.1, 0.02, 0.012], LIT, { at: [0, -0.08, 0.101] });
};

const BUILDERS: Record<LightingMode, (kit: MeshKit) => void> = {
  fluorescentPanels: troffer,
  cagedIndustrial: caged,
  emergencyOnly: emergency,
  // Never rendered: such levels generate no lights.
  none: troffer,
};

const cache = new Map<LightingMode, THREE.BufferGeometry>();

export function fixtureGeometry(mode: LightingMode): THREE.BufferGeometry {
  const cached = cache.get(mode);
  if (cached) return cached;
  const kit = new MeshKit(mode);
  BUILDERS[mode](kit);
  const geometry = kit.build();
  cache.set(mode, geometry);
  return geometry;
}
