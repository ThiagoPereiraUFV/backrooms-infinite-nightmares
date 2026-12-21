import * as THREE from "three";
import { mergeBufferGeometries } from "three-stdlib";
import { MeshKit, roughen, type Vec3 } from "./meshKit";

/**
 * One geometry + one fixed material pair per entity silhouette for the whole
 * game — same flyweight pattern as furniture/features, never disposed.
 * Deliberately **not** level-tinted (PLAN-4 §9.3): a level's flavor comes from
 * *which* entities its spawn table lists. Creatures face +Z and stand on y = 0.
 *
 * Each geometry has two groups: the lit body, and unlit "glow" parts (eyes,
 * teeth) that stay visible in pitch darkness.
 */

interface Creature {
  body: MeshKit;
  glow: MeshKit;
}

const signs = [-1, 1] as const;

/** Bony limb through a list of joints, with a swelling at each inner joint. */
const limb = (kit: MeshKit, joints: Vec3[], radii: number[], color: string): void => {
  for (let i = 0; i < joints.length - 1; i++) {
    kit.rod(joints[i], joints[i + 1], radii[i], color, radii[i + 1]);
    if (i > 0) {
      const r = radii[i] * 1.18;
      kit.ball([r, r, r], color, { at: joints[i] }, 7);
    }
  }
};

/** Lumpy organic mass. */
const flesh = (
  kit: MeshKit,
  radii: Vec3,
  color: string,
  at: Vec3,
  rot: Vec3 = [0, 0, 0],
  lumps = 0.07,
): void => {
  const geometry = roughen(new THREE.SphereGeometry(1, 16, 12), lumps, at[1] * 7 + radii[0], 3);
  geometry.scale(...radii);
  geometry.computeVertexNormals();
  kit.add(geometry, color, { at, rot });
};

const fingers = (kit: MeshKit, at: Vec3, length: number, color: string): void => {
  for (const spread of [-1, 0, 1]) {
    const knuckle: Vec3 = [at[0] + spread * 0.022, at[1] - length * 0.6, at[2] + 0.02];
    limb(
      kit,
      [at, knuckle, [knuckle[0] + spread * 0.008, at[1] - length, at[2] + 0.07]],
      [0.013, 0.01, 0.002],
      color,
    );
  }
};

interface HumanoidStyle {
  skin: string;
  height: number;
  /** Shoulder half-width. */
  shoulder: number;
  armDrop: number;
  hunch: number;
}

const humanoid = (kit: MeshKit, { skin, height, shoulder, armDrop, hunch }: HumanoidStyle) => {
  const hip = height * 0.49;
  const chest = height * 0.73;
  const neck = height * 0.83;
  for (const s of signs) {
    limb(
      kit,
      [
        [s * 0.1, hip, 0],
        [s * 0.12, height * 0.27, 0.05],
        [s * 0.13, 0.06, -0.01],
      ],
      [0.075, 0.048, 0.028],
      skin,
    );
    flesh(kit, [0.055, 0.035, 0.13], skin, [s * 0.13, 0.035, 0.06]);
    const wrist: Vec3 = [s * (shoulder + 0.07), armDrop, hunch + 0.06];
    limb(
      kit,
      [
        [s * shoulder, chest + 0.08, hunch * 0.8],
        [s * (shoulder + 0.09), (chest + armDrop) / 2 + 0.05, hunch * 0.4],
        wrist,
      ],
      [0.052, 0.036, 0.02],
      skin,
    );
    fingers(kit, wrist, 0.2, skin);
  }
  flesh(kit, [0.15, 0.12, 0.1], skin, [0, hip + 0.03, 0]);
  limb(
    kit,
    [
      [0, hip, 0],
      [0, (hip + chest) / 2, hunch * 0.4],
      [0, chest, hunch * 0.7],
    ],
    [0.11, 0.085, 0.13],
    skin,
  );
  flesh(kit, [shoulder, 0.19, 0.12], skin, [0, chest + 0.02, hunch * 0.8], [0.15, 0, 0]);
  // Ribs showing under thin skin.
  for (const s of signs) {
    for (let i = 0; i < 4; i++) {
      kit.rod(
        [s * 0.012, chest + 0.05 - i * 0.055, hunch * 0.8 + 0.125 - i * 0.008],
        [s * (shoulder - 0.05 - i * 0.012), chest + 0.01 - i * 0.055, hunch * 0.8 + 0.07],
        0.012,
        skin,
        0.006,
      );
    }
  }
  kit.rod([0, chest + 0.12, hunch * 0.8], [0, neck + 0.04, hunch], 0.055, skin, 0.042);
};

const BUILDERS: Record<string, (creature: Creature) => void> = {
  // Gaunt, near-black figure with pinprick eyes.
  wanderer: ({ body, glow }) => {
    const skin = "#1b1414";
    humanoid(body, { skin, height: 1.8, shoulder: 0.2, armDrop: 0.66, hunch: 0.09 });
    flesh(body, [0.1, 0.14, 0.11], skin, [0, 1.62, 0.11], [0.2, 0, 0]);
    for (const s of signs) {
      flesh(body, [0.028, 0.02, 0.015], "#000000", [s * 0.04, 1.64, 0.212], [0, 0, 0], 0);
      glow.ball([0.009, 0.007, 0.006], "#ff3b2a", { at: [s * 0.04, 1.64, 0.226] }, 7);
    }
  },

  // Humanoid on all fours with canine features and matted hair.
  hound: ({ body, glow }) => {
    const hide = "#5a463a";
    const hair = "#17110d";
    flesh(body, [0.2, 0.21, 0.3], hide, [0, 0.55, 0.2], [-0.2, 0, 0]);
    flesh(body, [0.14, 0.13, 0.28], hide, [0, 0.52, -0.18], [0.1, 0, 0]);
    flesh(body, [0.16, 0.16, 0.18], hide, [0, 0.49, -0.4]);
    for (let i = 0; i < 9; i++) {
      const z = 0.36 - i * 0.1;
      const y = 0.75 - Math.abs(z - 0.18) * 0.26;
      body.ball([0.025, 0.03, 0.03], hide, { at: [0, y, z] }, 7);
    }
    for (const s of signs) {
      // Front limbs are long arms; rear limbs are folded legs.
      const hand: Vec3 = [s * 0.25, 0.035, 0.44];
      limb(body, [[s * 0.16, 0.6, 0.3], [s * 0.3, 0.33, 0.22], hand], [0.065, 0.042, 0.026], hide);
      const foot: Vec3 = [s * 0.2, 0.035, -0.45];
      limb(
        body,
        [[s * 0.11, 0.48, -0.4], [s * 0.27, 0.34, -0.2], [s * 0.21, 0.19, -0.52], foot],
        [0.085, 0.052, 0.035, 0.026],
        hide,
      );
      for (const paw of [hand, foot]) {
        for (const spread of [-1, 0, 1]) {
          body.rod(paw, [paw[0] + spread * 0.04, 0.008, paw[2] + 0.11], 0.016, "#2b211b", 0.003);
        }
      }
      body.cyl(0.001, 0.045, 0.13, hide, { at: [s * 0.09, 0.8, 0.5], rot: [-0.3, 0, -s * 0.4] });
      body.ball([0.028, 0.02, 0.015], "#050303", { at: [s * 0.055, 0.69, 0.622] }, 7);
      glow.ball([0.012, 0.009, 0.008], "#ffb347", { at: [s * 0.055, 0.69, 0.634] }, 7);
    }
    limb(
      body,
      [
        [0, 0.6, 0.38],
        [0, 0.68, 0.5],
      ],
      [0.09, 0.075],
      hide,
    );
    flesh(body, [0.12, 0.115, 0.13], hide, [0, 0.68, 0.52]);
    flesh(body, [0.07, 0.04, 0.14], hide, [0, 0.645, 0.68], [0.08, 0, 0]);
    flesh(body, [0.055, 0.025, 0.12], "#3b2a24", [0, 0.56, 0.66], [0.3, 0, 0]);
    body.ball([0.03, 0.02, 0.02], "#100a08", { at: [0, 0.66, 0.815] }, 7);
    for (const s of signs) {
      for (let i = 0; i < 4; i++) {
        glow.cyl(0.008, 0.001, 0.035, "#b9ac8c", { at: [s * 0.04, 0.598, 0.79 - i * 0.04] }, 5);
      }
    }
    // Lank hair hanging from the scalp and spine.
    for (let i = 0; i < 110; i++) {
      const z = 0.55 - body.rng.next() * 0.75;
      const x = (body.rng.next() - 0.5) * 0.26;
      const y = (z > 0.42 ? 0.79 : 0.76 - Math.abs(z - 0.15) * 0.25) - Math.abs(x) * 0.3;
      body.rod(
        [x, y, z],
        [x * 1.7, y - 0.12 - body.rng.next() * 0.2, z - 0.05],
        0.006,
        hair,
        0.001,
        3,
      );
    }
  },

  // Big furred moth: segmented abdomen, feathered antennae, scalloped wings.
  deathmoth: ({ body, glow }) => moth(body, glow, 1, "#8b7d66", "#4a3f33", "#d8c890"),

  // Tall, stooped, wearing a skin that does not fit.
  skinStealer: ({ body, glow }) => {
    const skin = "#a5796a";
    humanoid(body, { skin, height: 2.1, shoulder: 0.23, armDrop: 0.7, hunch: 0.1 });
    flesh(body, [0.12, 0.165, 0.125], "#b48b7c", [0, 1.95, 0.13], [0.15, 0, 0.12]);
    for (const s of signs) {
      flesh(body, [0.032, 0.024, 0.02], "#120706", [s * 0.047, 1.97, 0.24], [0, 0, s * 0.3], 0);
      glow.ball([0.007, 0.007, 0.006], "#d8d0c0", { at: [s * 0.045, 1.97, 0.258] }, 6);
      // Loose flaps of skin.
      flesh(body, [0.07, 0.19, 0.022], "#8f5f54", [s * 0.19, 1.4, 0.13], [0.1, 0, s * 0.25], 0.2);
      flesh(body, [0.035, 0.11, 0.02], "#8f5f54", [s * 0.08, 0.9, 0.09], [0, 0, -s * 0.15], 0.2);
    }
    flesh(body, [0.038, 0.062, 0.02], "#2a0d0b", [0, 1.875, 0.238], [0.15, 0, 0.1], 0.1);
    // Stitched seam down the front.
    for (let i = 0; i < 9; i++) {
      body.rod(
        [-0.025, 1.62 - i * 0.055, 0.205 - i * 0.008],
        [0.025, 1.6 - i * 0.055, 0.205 - i * 0.008],
        0.004,
        "#3a1a16",
      );
    }
  },

  // A barely-there dark shape; what you see is the eyes and the grin.
  smiler: ({ body, glow }) => {
    const dark = "#050505";
    body.lathe(
      [
        [0, 0.05],
        [0.26, 0.1],
        [0.15, 0.55],
        [0.2, 1.05],
        [0.22, 1.35],
        [0.1, 1.5],
        [0, 1.55],
      ],
      dark,
      { scale: [1, 1, 0.55] },
      18,
    );
    flesh(body, [0.19, 0.22, 0.13], dark, [0, 1.73, 0]);
    // Overlong arms that trail almost to the floor.
    for (const s of signs) {
      const wrist: Vec3 = [s * 0.34, 0.45, 0.1];
      limb(body, [[s * 0.17, 1.38, 0], [s * 0.33, 0.95, -0.02], wrist], [0.045, 0.03, 0.016], dark);
      fingers(body, wrist, 0.3, dark);
    }
    for (const s of signs) {
      glow.ball([0.036, 0.047, 0.012], "#fffbe8", { at: [s * 0.078, 1.8, 0.13] }, 10);
      glow.ball([0.008, 0.012, 0.004], "#000000", { at: [s * 0.072, 1.795, 0.143] }, 6);
    }
    const teeth = 15;
    for (let i = 0; i < teeth; i++) {
      const t = (i / (teeth - 1)) * 2 - 1;
      const x = t * 0.135;
      const y = 1.655 + t * t * 0.07;
      const z = 0.135 - t * t * 0.045;
      const gape = 0.026 * (1 - t * t * 0.7);
      glow.cyl(0.0075, 0.001, gape, "#f4efdc", { at: [x, y + gape / 2 + 0.003, z] }, 5);
      glow.cyl(0.001, 0.0075, gape, "#e8e0c8", { at: [x, y - gape / 2 - 0.003, z] }, 5);
    }
  },

  // Eel-like deep-water predator with an underslung jaw.
  aquaticThing: ({ body, glow }) => {
    const back = "#16312f";
    const belly = "#5c7a72";
    const spine: Vec3[] = [];
    for (let i = 0; i <= 12; i++) {
      const z = 0.55 - i * 0.17;
      spine.push([Math.sin(i * 0.55) * 0.14, 0.47 - i * 0.014, z]);
    }
    for (let i = 0; i < 12; i++) {
      const r0 = 0.32 * Math.pow(1 - i / 13, 0.8);
      const r1 = 0.32 * Math.pow(1 - (i + 1) / 13, 0.8);
      body.rod(spine[i], spine[i + 1], r0, back, r1, 14);
      body.ball([r1, r1, r1], back, { at: spine[i + 1] }, 12);
      // Dorsal fin membrane and ribs.
      body.cyl(0.002, 0.09, 0.22 - i * 0.012, "#2f5a50", {
        at: [spine[i][0], spine[i][1] + r0 + 0.06 - i * 0.004, spine[i][2] - 0.06],
        rot: [-0.55, 0, 0],
        scale: [0.12, 1, 1],
      });
      if (i < 7) {
        body.ball([r0 * 0.75, r0 * 0.5, 0.12], belly, {
          at: [spine[i][0], spine[i][1] - r0 * 0.58, spine[i][2] - 0.06],
        });
      }
    }
    const tail = spine[12];
    for (const s of signs) {
      body.cyl(0.002, 0.11, 0.34, "#2f5a50", {
        at: [tail[0], tail[1] + s * 0.14, tail[2] - 0.07],
        rot: [s > 0 ? -0.7 : -Math.PI + 0.7, 0, 0],
        scale: [0.12, 1, 1],
      });
      // Pectoral fins.
      body.cyl(0.01, 0.17, 0.5, "#2f5a50", {
        at: [s * 0.45, 0.28, 0.2],
        rot: [0.5, 0, s * 2.0],
        scale: [1, 1, 0.1],
      });
    }
    flesh(body, [0.3, 0.24, 0.36], back, [0, 0.52, 0.72], [-0.12, 0, 0], 0.04);
    flesh(body, [0.25, 0.09, 0.34], belly, [0, 0.24, 0.76], [0.22, 0, 0], 0.04);
    flesh(body, [0.19, 0.09, 0.24], "#170708", [0, 0.36, 0.84], [0, 0, 0], 0);
    for (let i = 0; i < 13; i++) {
      const a = -1.35 + (i / 12) * 2.7;
      const x = Math.sin(a) * 0.21;
      const z = 0.78 + Math.cos(a) * 0.29;
      glow.cyl(
        0.001,
        0.015,
        0.09 - (i % 2) * 0.03,
        "#8fa89c",
        { at: [x, 0.4, z], rot: [Math.PI, 0, 0] },
        5,
      );
      glow.cyl(
        0.001,
        0.013,
        0.07 + (i % 2) * 0.02,
        "#7d968a",
        { at: [x * 0.94, 0.33, z - 0.01] },
        5,
      );
    }
    for (const s of signs) {
      body.ball([0.055, 0.055, 0.04], "#0a1514", { at: [s * 0.21, 0.62, 0.9] });
      glow.ball([0.03, 0.03, 0.022], "#8fe8d8", { at: [s * 0.228, 0.625, 0.93] }, 8);
    }
  },

  // Cave moth: darker, leaner and longer-winged than the deathmoth.
  caveDweller: ({ body, glow }) => {
    moth(body, glow, 1.15, "#4d4236", "#2b241d", "#c9772e");
    for (const s of signs) {
      // Barbed mouthparts and hooked forelegs.
      limb(
        body,
        [
          [s * 0.04, 0.66, 0.3],
          [s * 0.1, 0.6, 0.45],
          [s * 0.02, 0.55, 0.5],
        ],
        [0.018, 0.012, 0.002],
        "#1a1410",
      );
    }
  },
};

/** Moth flying with its thorax at y ≈ 0.7. `span` scales the wings. */
function moth(
  body: MeshKit,
  glow: MeshKit,
  span: number,
  fur: string,
  dark: string,
  eye: string,
): void {
  flesh(body, [0.11, 0.11, 0.15], fur, [0, 0.7, 0.05], [0, 0, 0], 0.16);
  flesh(body, [0.08, 0.075, 0.08], dark, [0, 0.71, 0.22], [0, 0, 0], 0.1);
  for (let i = 0; i < 6; i++) {
    const r = 0.085 - i * 0.012;
    flesh(body, [r, r, 0.06], i % 2 ? dark : fur, [0, 0.68 - i * i * 0.004, -0.11 - i * 0.065]);
  }
  for (const s of signs) {
    body.ball([0.036, 0.036, 0.036], "#0c0806", { at: [s * 0.055, 0.73, 0.27] });
    glow.ball([0.012, 0.012, 0.008], eye, { at: [s * 0.062, 0.737, 0.303] }, 6);
    // Feathered antennae.
    const tip: Vec3 = [s * 0.22, 0.92, 0.42];
    const root: Vec3 = [s * 0.03, 0.77, 0.26];
    body.rod(root, tip, 0.006, dark, 0.002);
    for (let i = 1; i < 8; i++) {
      const t = i / 8;
      const at: Vec3 = [
        root[0] + (tip[0] - root[0]) * t,
        root[1] + (tip[1] - root[1]) * t,
        root[2] + (tip[2] - root[2]) * t,
      ];
      for (const side of signs) {
        body.rod(at, [at[0] + side * 0.035, at[1], at[2] - 0.02], 0.003, fur, 0.001, 3);
      }
    }
    for (let i = 0; i < 3; i++) {
      limb(
        body,
        [
          [s * 0.07, 0.63, 0.13 - i * 0.09],
          [s * 0.2, 0.57, 0.17 - i * 0.12],
          [s * 0.22, 0.42, 0.18 - i * 0.15],
        ],
        [0.014, 0.01, 0.003],
        dark,
      );
    }
    wing(
      body,
      s,
      span,
      0.09,
      [
        [0, 0.02],
        [0.3, 0.3],
        [0.62, 0.36],
        [0.66, 0.2],
        [0.55, 0.06],
        [0.5, -0.02],
        [0.36, -0.02],
        [0.22, -0.08],
        [0, -0.06],
      ],
      fur,
      dark,
    );
    wing(
      body,
      s,
      span,
      -0.04,
      [
        [0, 0],
        [0.3, -0.02],
        [0.42, -0.14],
        [0.36, -0.22],
        [0.3, -0.3],
        [0.2, -0.28],
        [0.1, -0.33],
        [0, -0.1],
      ],
      dark,
      fur,
    );
  }
}

/** Flat scalloped wing (both faces) with veins and an eye spot, raised in a shallow V. */
function wing(
  kit: MeshKit,
  side: number,
  span: number,
  z: number,
  outline: [number, number][],
  color: string,
  vein: string,
): void {
  const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x * span, y * span)));
  const lift = 0.28;
  const root: Vec3 = [side * 0.06, 0.74, z];
  // Outline points are (outward, forward); this maps them onto the raised wing plane.
  const point = ([x, y]: [number, number], above = 0): Vec3 => [
    root[0] + side * x * span * Math.cos(lift),
    root[1] + x * span * Math.sin(lift) + above,
    root[2] + y * span,
  ];
  const sheet = new THREE.ExtrudeGeometry(shape, { depth: 0.006, bevelEnabled: false });
  sheet.rotateX(Math.PI / 2);
  if (side < 0) {
    sheet.scale(-1, 1, 1);
    // Mirroring flips the winding, which would light the wrong face.
    const position = sheet.getAttribute("position");
    const uv = sheet.getAttribute("uv");
    for (let i = 0; i < position.count; i += 3) {
      for (const attribute of [position, uv]) {
        const item = attribute.itemSize;
        const values = attribute.array;
        for (let k = 0; k < item; k++) {
          const a = (i + 1) * item + k;
          const b = (i + 2) * item + k;
          [values[a], values[b]] = [values[b], values[a]];
        }
      }
    }
    sheet.computeVertexNormals();
  }
  sheet.rotateZ(side * lift);
  kit.add(sheet, color, { at: root });
  for (const i of [1, 2, 3, 4, 5]) {
    const end = outline[i % outline.length];
    kit.rod(
      point(outline[0], 0.008),
      point([end[0] * 0.92, end[1] * 0.92], 0.008),
      0.006,
      vein,
      0.002,
      4,
    );
  }
  const spot: [number, number] = [outline[2][0] * 0.65, outline[2][1] * 0.6];
  kit.ball([0.055 * span, 0.008, 0.045 * span], vein, {
    at: point(spot, 0.004),
    rot: [0, 0, side * lift],
  });
  kit.ball([0.025 * span, 0.01, 0.022 * span], "#c9a45a", {
    at: point(spot, 0.006),
    rot: [0, 0, side * lift],
  });
}

/** A slight self-glow keeps silhouettes readable through fog without flattening their colour. */
const skinMaterial = (emissive: string, roughness: number): THREE.Material =>
  new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness,
    emissive,
    emissiveIntensity: 0.35,
  });

const GLOW = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });

const MATERIALS: Record<string, THREE.Material[]> = {
  wanderer: [skinMaterial("#2a0606", 0.85), GLOW],
  hound: [skinMaterial("#1c0d05", 0.8), GLOW],
  deathmoth: [skinMaterial("#2a2414", 0.95), GLOW],
  skinStealer: [skinMaterial("#220806", 0.6), GLOW],
  smiler: [new THREE.MeshBasicMaterial({ vertexColors: true }), GLOW],
  aquaticThing: [skinMaterial("#082220", 0.3), GLOW],
  caveDweller: [skinMaterial("#1e1408", 0.9), GLOW],
};

/** Every distinct silhouette the game renders — one fixed `InstancedMesh` per id (EntitiesField). */
export const ENTITY_APPEARANCE_IDS: readonly string[] = Object.keys(MATERIALS);

const geometryCache = new Map<string, THREE.BufferGeometry>();

export function entityGeometry(appearanceId: string): THREE.BufferGeometry {
  const cached = geometryCache.get(appearanceId);
  if (cached) return cached;
  const builder = BUILDERS[appearanceId];
  if (!builder) throw new Error(`entityGeometry: unknown appearance id "${appearanceId}"`);
  const creature = { body: new MeshKit(appearanceId), glow: new MeshKit(`${appearanceId}-glow`) };
  builder(creature);
  const parts = [creature.body.build(), creature.glow.build()];
  const merged = mergeBufferGeometries(parts, true);
  if (!merged) throw new Error(`entityGeometry: merge failed for "${appearanceId}"`);
  for (const part of parts) part.dispose();
  merged.computeBoundingBox();
  geometryCache.set(appearanceId, merged);
  return merged;
}

export function entityMaterial(appearanceId: string): THREE.Material[] {
  return MATERIALS[appearanceId] ?? MATERIALS.wanderer;
}

/** Every appearance id used by the catalog has a builder — checked once at module init in dev. */
if (process.env.NODE_ENV !== "production") {
  for (const id of Object.keys(MATERIALS)) {
    if (!BUILDERS[id]) throw new Error(`Missing entity geometry builder: "${id}"`);
  }
}
