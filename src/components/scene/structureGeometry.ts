import * as THREE from "three";
import { mergeBufferGeometries } from "three-stdlib";
import { CELL_SIZE, PILLAR_SCALE } from "@/config/constants";
import type { SurfaceStyle } from "@/engine/generation/levelProfile";

/**
 * True-size wall blocks and pillars, standing on y = 0 and centred on their
 * cell. UVs run 0..1 across each face so the level's surface painters map as
 * they were drawn; vertex colours shade the trim.
 */

const SKIRTED: ReadonlySet<SurfaceStyle> = new Set([
  "dampWallpaper",
  "officeDrywall",
  "hotelPaper",
]);

const paint = (geometry: THREE.BufferGeometry, shade: number): THREE.BufferGeometry => {
  const part = geometry.index ? geometry.toNonIndexed() : geometry;
  if (part !== geometry) geometry.dispose();
  const count = part.getAttribute("position").count;
  part.setAttribute("color", new THREE.BufferAttribute(new Float32Array(count * 3).fill(shade), 3));
  part.clearGroups();
  return part;
};

const slab = (width: number, height: number, y: number, shade: number): THREE.BufferGeometry => {
  const geometry = new THREE.BoxGeometry(width, height, width);
  geometry.translate(0, y + height / 2, 0);
  return paint(geometry, shade);
};

/**
 * Rock face: a subdivided side displaced outwards, pinned to zero at its
 * border so neighbouring blocks, floor and ceiling meet without gaps. The
 * bulge stays below PLAYER_RADIUS so the camera never enters it.
 */
const rockFace = (
  width: number,
  height: number,
  turn: number,
  bulge = 0.3,
): THREE.BufferGeometry => {
  const grid = new THREE.PlaneGeometry(width, height, 6, 5);
  const position = grid.getAttribute("position");
  for (let i = 0; i < position.count; i++) {
    const u = position.getX(i) / width + 0.5;
    const v = position.getY(i) / height + 0.5;
    const pin = Math.min(1, Math.sin(Math.PI * u) * Math.sin(Math.PI * v) * 1.8);
    // Uneven lumps: two incommensurate waves, so neighbouring vertices differ sharply.
    const bumps =
      0.55 + 0.3 * Math.sin(u * 23 + v * 11 + turn * 2.1) + 0.15 * Math.sin(u * 41 - v * 29 + turn);
    position.setZ(i, Math.max(0, pin) * bumps * bulge);
  }
  // Un-index before computing normals, so every facet catches light on its own.
  const geometry = grid.toNonIndexed();
  grid.dispose();
  geometry.computeVertexNormals();
  geometry.translate(0, height / 2, width / 2);
  geometry.rotateY((turn * Math.PI) / 2);
  const face = paint(geometry, 1);
  // Bake shade into the relief (hollows dark, ridges light): under flat ambient
  // light the facets alone would barely show.
  const vertices = face.getAttribute("position");
  const colors = face.getAttribute("color");
  for (let i = 0; i < vertices.count; i++) {
    const out = turn % 2 ? vertices.getX(i) : vertices.getZ(i);
    const depth = THREE.MathUtils.clamp((Math.abs(out) - width / 2) / bulge, 0, 1);
    const tone = 0.6 + depth * 0.65;
    colors.setXYZ(i, tone, tone, tone);
  }
  return face;
};

const merge = (parts: THREE.BufferGeometry[]): THREE.BufferGeometry => {
  const merged = mergeBufferGeometries(parts);
  if (!merged) throw new Error("structureGeometry: merge failed");
  for (const part of parts) part.dispose();
  return merged;
};

const buildWall = (style: SurfaceStyle, height: number): THREE.BufferGeometry => {
  if (style === "bareRock") {
    return merge([0, 1, 2, 3].map((turn) => rockFace(CELL_SIZE, height, turn)));
  }
  const parts = [slab(CELL_SIZE, height, 0, 1)];
  if (SKIRTED.has(style)) {
    // Skirting board with a thinner cap moulding.
    parts.push(slab(CELL_SIZE + 0.04, 0.13, 0, 0.55), slab(CELL_SIZE + 0.025, 0.025, 0.13, 0.75));
  }
  return merge(parts);
};

const buildPillar = (style: SurfaceStyle, height: number): THREE.BufferGeometry => {
  const size = CELL_SIZE * PILLAR_SCALE;
  if (style === "bareRock") {
    const inner = size - 0.4;
    return merge([0, 1, 2, 3].map((turn) => rockFace(inner, height, turn, 0.2)));
  }
  // Chamfered shaft (an 8-sided prism) between a plinth and a capital that
  // together fill the collision footprint.
  const half = (size - 0.08) / 2;
  const cut = 0.1;
  const outline = new THREE.Shape(
    (
      [
        [-half + cut, -half],
        [half - cut, -half],
        [half, -half + cut],
        [half, half - cut],
        [half - cut, half],
        [-half + cut, half],
        [-half, half - cut],
        [-half, -half + cut],
      ] as const
    ).map(([x, y]) => new THREE.Vector2(x, y)),
  );
  const shaft = new THREE.ExtrudeGeometry(outline, { depth: height, bevelEnabled: false });
  shaft.rotateX(-Math.PI / 2);
  // Extrude UVs are in meters; rescale to match the walls' one-tile-per-face mapping.
  const uv = shaft.getAttribute("uv");
  const position = shaft.getAttribute("position");
  const normal = shaft.getAttribute("normal");
  for (let i = 0; i < uv.count; i++) {
    const along =
      Math.abs(normal.getX(i)) > Math.abs(normal.getZ(i)) ? position.getZ(i) : position.getX(i);
    uv.setXY(i, along / size + 0.5, position.getY(i) / height);
  }
  return merge([
    paint(shaft, 1),
    slab(size, 0.18, 0, 0.7),
    slab(size, 0.14, height - 0.14, 0.82),
    slab(size - 0.04, 0.05, height - 0.19, 0.9),
  ]);
};

const cache = new Map<string, THREE.BufferGeometry>();

const cached = (key: string, build: () => THREE.BufferGeometry): THREE.BufferGeometry => {
  let geometry = cache.get(key);
  if (!geometry) {
    geometry = build();
    cache.set(key, geometry);
  }
  return geometry;
};

export const wallGeometry = (style: SurfaceStyle, height: number): THREE.BufferGeometry =>
  cached(`wall-${style}-${height}`, () => buildWall(style, height));

export const pillarGeometry = (style: SurfaceStyle, height: number): THREE.BufferGeometry =>
  cached(`pillar-${style}-${height}`, () => buildPillar(style, height));
