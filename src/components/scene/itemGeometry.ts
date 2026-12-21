import * as THREE from "three";
import { MeshKit } from "./meshKit";

/**
 * Pickup models, one geometry and material per item type for the whole game,
 * centred on the origin so they spin about their middle. Slightly oversized
 * so they can be spotted from a few meters away. Never disposed.
 */

const BUILDERS: Record<string, (kit: MeshKit) => void> = {
  // Spring-loaded auto-injector.
  adrenaline: (kit) => {
    kit.cyl(0.042, 0.042, 0.2, "#d8b31e", {}, 16);
    kit.cyl(0.0428, 0.0428, 0.09, "#e8e4d6", { at: [0, -0.01, 0] }, 16);
    kit.cyl(0.0432, 0.0432, 0.022, "#b3261e", { at: [0, 0.005, 0] }, 16);
    kit.cyl(0.046, 0.046, 0.045, "#2b5f8a", { at: [0, 0.122, 0] }, 16);
    kit.cyl(0.02, 0.026, 0.018, "#2b5f8a", { at: [0, 0.152, 0] }, 12);
    kit.cyl(0.036, 0.03, 0.04, "#e06a1c", { at: [0, -0.12, 0] }, 16);
    kit.cyl(0.015, 0.012, 0.02, "#222222", { at: [0, -0.15, 0] }, 10);
    kit.box([0.012, 0.1, 0.012], "#9fc7d8", { at: [0, 0.035, 0.04] });
  },
  // A roll of gauze with its tail unwound and a red cross on the band.
  bandage: (kit) => {
    const gauze = "#e6e0cc";
    kit.lathe(
      [
        [0.028, -0.065],
        [0.09, -0.065],
        [0.098, -0.055],
        [0.098, 0.055],
        [0.09, 0.065],
        [0.028, 0.065],
        [0.028, -0.065],
      ],
      gauze,
      { rot: [Math.PI / 2, 0, 0] },
      22,
    );
    for (const radius of [0.045, 0.062, 0.079]) {
      for (const z of [-0.0655, 0.0655])
        kit.torus(radius, 0.0022, "#b9b29c", { at: [0, 0, z] }, 22);
    }
    kit.box([0.12, 0.006, 0.12], gauze, { at: [0.06, -0.096, 0] });
    kit.box([0.04, 0.006, 0.115], "#d8d1bb", { at: [0.135, -0.104, 0], rot: [0, 0, -0.45] });
    kit.box([0.022, 0.008, 0.07], "#b3261e", { at: [0, 0.098, 0] });
    kit.box([0.07, 0.008, 0.022], "#b3261e", { at: [0, 0.0985, 0] });
  },
  // Aluminium torch: knurled grip, flared head, lens and push switch.
  flashlight: (kit) => {
    const body = "#35383b";
    kit.cyl(0.04, 0.04, 0.2, body, { at: [0, -0.04, 0] }, 18);
    kit.cyl(0.046, 0.046, 0.035, "#c9a227", { at: [0, -0.155, 0] }, 18);
    for (let i = 0; i < 7; i++) {
      kit.torus(0.041, 0.0042, "#1d1f21", {
        at: [0, -0.11 + i * 0.022, 0],
        rot: [Math.PI / 2, 0, 0],
      });
    }
    kit.cyl(0.072, 0.042, 0.07, body, { at: [0, 0.095, 0] }, 18);
    kit.cyl(0.075, 0.075, 0.035, "#c9a227", { at: [0, 0.147, 0] }, 18);
    kit.cyl(0.062, 0.062, 0.006, "#fff3bd", { at: [0, 0.166, 0] }, 18);
    kit.box([0.022, 0.045, 0.014], "#b3261e", { at: [0, 0.015, 0.043] });
  },
};

const material = (emissive: string, roughness: number, metalness: number): THREE.Material =>
  new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness,
    metalness,
    emissive,
    emissiveIntensity: 0.22,
  });

export const ITEM_MATERIALS: Record<string, THREE.Material> = {
  adrenaline: material("#8a5a10", 0.35, 0.1),
  bandage: material("#5c584a", 0.95, 0),
  flashlight: material("#4a3e10", 0.4, 0.35),
};

const cache = new Map<string, THREE.BufferGeometry>();

export function itemGeometry(defId: string): THREE.BufferGeometry | undefined {
  const cached = cache.get(defId);
  if (cached) return cached;
  const builder = BUILDERS[defId];
  if (!builder) return undefined;
  const kit = new MeshKit(defId);
  builder(kit);
  const geometry = kit.build();
  cache.set(defId, geometry);
  return geometry;
}
