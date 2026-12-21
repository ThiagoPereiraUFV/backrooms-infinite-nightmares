import * as THREE from "three";
import { mergeBufferGeometries } from "three-stdlib";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { createRng, hashString } from "@/engine/generation/rng";

/**
 * Small modelling toolkit for the game's procedural models. Parts are painted
 * with vertex colours, so a model with many finishes (wood, brass, rubber)
 * still costs one draw call per instanced type. UVs are box-projected in
 * meters when the model is built, so detail textures keep one texel density.
 */

export type Vec3 = [number, number, number];

export interface Placement {
  at?: Vec3;
  /** Euler XYZ rotation in radians, applied before `at`. */
  rot?: Vec3;
  scale?: Vec3;
}

const UP = new THREE.Vector3(0, 1, 0);

/** Deterministic pseudo-noise in [-1, 1]; equal positions give equal values, so seams stay closed. */
const noise3 = (x: number, y: number, z: number, seed: number): number =>
  (Math.sin(x * 12.9 + y * 4.1 + seed) +
    Math.sin(y * 17.3 + z * 6.7 + seed * 2.3) +
    Math.sin(z * 14.7 + x * 8.9 + seed * 3.1)) /
  3;

/** Roughens a surface by pushing each vertex along its direction from the part's own origin. */
export const roughen = <T extends THREE.BufferGeometry>(
  geometry: T,
  amount: number,
  seed: number,
  frequency = 1,
): T => {
  const position = geometry.getAttribute("position");
  const v = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    v.fromBufferAttribute(position, i);
    const n = noise3(v.x * frequency, v.y * frequency, v.z * frequency, seed);
    v.multiplyScalar(1 + n * amount);
    position.setXYZ(i, v.x, v.y, v.z);
  }
  geometry.computeVertexNormals();
  return geometry;
};

export class MeshKit {
  private readonly parts: THREE.BufferGeometry[] = [];
  readonly rng;

  constructor(seedKey: string) {
    this.rng = createRng(hashString(seedKey));
  }

  /** Adds any geometry, painted a flat colour. The geometry is consumed. */
  add(geometry: THREE.BufferGeometry, color: string, placement: Placement = {}): void {
    const part = geometry.index ? geometry.toNonIndexed() : geometry;
    if (part !== geometry) geometry.dispose();
    const { at = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1] } = placement;
    part.applyMatrix4(
      new THREE.Matrix4().compose(
        new THREE.Vector3(...at),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)),
        new THREE.Vector3(...scale),
      ),
    );
    const c = new THREE.Color(color);
    const count = part.getAttribute("position").count;
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) colors.set([c.r, c.g, c.b], i * 3);
    part.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    part.clearGroups();
    this.parts.push(part);
  }

  /** Box with sharp edges, centred on `at`. */
  box(size: Vec3, color: string, placement: Placement = {}): void {
    this.add(new THREE.BoxGeometry(...size), color, placement);
  }

  /** Box with rounded edges that catch light; `radius` is clamped to the thinnest side. */
  rbox(size: Vec3, radius: number, color: string, placement: Placement = {}): void {
    const r = Math.min(radius, Math.min(...size) * 0.45);
    this.add(new RoundedBoxGeometry(size[0], size[1], size[2], 1, r), color, placement);
  }

  /** Upright (Y axis) cylinder or cone, centred on `at`. */
  cyl(
    radiusTop: number,
    radiusBottom: number,
    height: number,
    color: string,
    placement: Placement = {},
    segments = 10,
  ): void {
    this.add(
      new THREE.CylinderGeometry(radiusTop, radiusBottom, height, segments),
      color,
      placement,
    );
  }

  /** Tapered rod between two points — legs, limbs, braces, wires. */
  rod(from: Vec3, to: Vec3, r0: number, color: string, r1 = r0, segments = 7): void {
    const a = new THREE.Vector3(...from);
    const dir = new THREE.Vector3(...to).sub(a);
    const geometry = new THREE.CylinderGeometry(r1, r0, dir.length(), segments);
    geometry.applyQuaternion(
      new THREE.Quaternion().setFromUnitVectors(UP, dir.clone().normalize()),
    );
    const mid = a.addScaledVector(dir, 0.5);
    this.add(geometry, color, { at: [mid.x, mid.y, mid.z] });
  }

  /** Ellipsoid with the given radii. */
  ball(radii: Vec3, color: string, placement: Placement = {}, detail = 10): void {
    const geometry = new THREE.SphereGeometry(1, detail, Math.max(5, Math.round(detail * 0.7)));
    geometry.scale(...radii);
    this.add(geometry, color, placement);
  }

  /** Surface of revolution from a [radius, height] profile, listed bottom to top. */
  lathe(
    profile: [number, number][],
    color: string,
    placement: Placement = {},
    segments = 14,
  ): void {
    const points = profile.map(([r, y]) => new THREE.Vector2(r, y));
    this.add(new THREE.LatheGeometry(points, segments), color, placement);
  }

  torus(
    radius: number,
    tube: number,
    color: string,
    placement: Placement = {},
    segments = 18,
    arc = Math.PI * 2,
  ): void {
    this.add(new THREE.TorusGeometry(radius, tube, 6, segments, arc), color, placement);
  }

  /**
   * Merges every part into one geometry. `ground` > 0 darkens vertex colours
   * near y = 0 (baked contact occlusion) over that many meters.
   */
  build(ground = 0): THREE.BufferGeometry {
    const merged = mergeBufferGeometries(this.parts);
    if (!merged) throw new Error("MeshKit: merge failed");
    for (const part of this.parts) part.dispose();
    this.parts.length = 0;

    const position = merged.getAttribute("position");
    const normal = merged.getAttribute("normal");
    const color = merged.getAttribute("color");
    const uv = merged.getAttribute("uv");
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i);
      const y = position.getY(i);
      const z = position.getZ(i);
      const nx = Math.abs(normal.getX(i));
      const ny = Math.abs(normal.getY(i));
      const nz = Math.abs(normal.getZ(i));
      if (nx >= ny && nx >= nz) uv.setXY(i, z, y);
      else if (ny >= nz) uv.setXY(i, x, z);
      else uv.setXY(i, x, y);
      if (ground > 0) {
        const ao = 0.55 + 0.45 * THREE.MathUtils.clamp(y / ground, 0, 1);
        color.setXYZ(i, color.getX(i) * ao, color.getY(i) * ao, color.getZ(i) * ao);
      }
    }
    merged.computeBoundingBox();
    merged.computeBoundingSphere();
    return merged;
  }
}
