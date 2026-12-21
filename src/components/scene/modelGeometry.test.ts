import { describe, expect, it } from "vitest";
import type * as THREE from "three";
import { CELL_SIZE, PILLAR_SCALE, PLAYER_RADIUS } from "@/config/constants";
import { FURNITURE_CATALOG } from "@/engine/furniture/catalog";
import { LEVELS } from "@/engine/generation/levelProfile";
import { entityGeometry, ENTITY_APPEARANCE_IDS } from "./entityGeometry";
import { featureGeometry } from "./featureGeometry";
import { fixtureGeometry } from "./fixtureGeometry";
import { furnitureGeometry } from "./furnitureGeometry";
import { itemGeometry } from "./itemGeometry";
import { pillarGeometry, wallGeometry } from "./structureGeometry";

const triangles = (geometry: THREE.BufferGeometry) => geometry.getAttribute("position").count / 3;

const bounds = (geometry: THREE.BufferGeometry) => {
  geometry.computeBoundingBox();
  return geometry.boundingBox!;
};

const isFinite = (geometry: THREE.BufferGeometry) =>
  Array.from(geometry.getAttribute("position").array).every(Number.isFinite);

const EPSILON = 0.003;

describe("furniture models", () => {
  it.each(FURNITURE_CATALOG)("$id stays inside its collision footprint", (def) => {
    const geometry = furnitureGeometry(def.id);
    const { min, max } = bounds(geometry);
    expect(isFinite(geometry)).toBe(true);
    expect(min.x).toBeGreaterThanOrEqual(-def.halfX - EPSILON);
    expect(max.x).toBeLessThanOrEqual(def.halfX + EPSILON);
    expect(min.z).toBeGreaterThanOrEqual(-def.halfZ - EPSILON);
    expect(max.z).toBeLessThanOrEqual(def.halfZ + EPSILON);
    expect(min.y).toBeGreaterThanOrEqual(-EPSILON);
    expect(min.y).toBeLessThanOrEqual(0.02);
    expect(max.y).toBeLessThanOrEqual(def.height + 0.02);
    // Pieces stacked on top rest at `height`, so the model must reach it.
    expect(max.y).toBeGreaterThanOrEqual(def.height - 0.03);
    expect(triangles(geometry)).toBeLessThanOrEqual(8000);
  });
});

describe("other models", () => {
  it.each(ENTITY_APPEARANCE_IDS)("entity %s has a body and glow group above the floor", (id) => {
    const geometry = entityGeometry(id);
    expect(isFinite(geometry)).toBe(true);
    expect(geometry.groups).toHaveLength(2);
    expect(bounds(geometry).min.y).toBeGreaterThanOrEqual(-0.02);
    expect(triangles(geometry)).toBeLessThanOrEqual(12000);
  });

  it.each(["adrenaline", "bandage", "flashlight"])("item %s builds", (id) => {
    expect(isFinite(itemGeometry(id)!)).toBe(true);
  });

  it("returns nothing for an unknown item", () => {
    expect(itemGeometry("nope")).toBeUndefined();
  });

  it.each(["fluorescentPanels", "cagedIndustrial", "emergencyOnly"] as const)(
    "%s fixture hangs below the ceiling",
    (mode) => {
      expect(bounds(fixtureGeometry(mode)).max.y).toBeLessThanOrEqual(EPSILON);
    },
  );

  it.each(["doorway", "wallBreach", "ceilingOpening", "ceilingRun"] as const)(
    "%s feature stays lean",
    (kind) => {
      const geometry = featureGeometry(kind);
      expect(isFinite(geometry)).toBe(true);
      expect(triangles(geometry)).toBeLessThanOrEqual(4000);
    },
  );

  it("shows wall breaches outside the solid wall block", () => {
    const { min, max } = bounds(featureGeometry("wallBreach"));
    expect(max.z).toBeGreaterThan(CELL_SIZE / 2);
    expect(min.z).toBeLessThan(-CELL_SIZE / 2);
  });

  it.each(LEVELS)("level $level walls and pillars fit their cells", (profile) => {
    const { surfaceStyle, ceilingHeight } = profile;
    const wall = bounds(wallGeometry(surfaceStyle, ceilingHeight));
    const pillar = bounds(pillarGeometry(surfaceStyle, ceilingHeight));
    expect(wall.max.y).toBeCloseTo(ceilingHeight);
    expect(wall.max.x).toBeLessThan(CELL_SIZE / 2 + PLAYER_RADIUS);
    expect(pillar.max.y).toBeCloseTo(ceilingHeight);
    expect(pillar.max.x).toBeLessThanOrEqual((CELL_SIZE * PILLAR_SCALE) / 2 + EPSILON);
  });
});
