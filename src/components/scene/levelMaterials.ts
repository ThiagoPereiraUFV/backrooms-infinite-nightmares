import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { CHUNK_SIZE } from "@/config/constants";
import type { FurnitureMaterialRole } from "@/engine/furniture/catalog";
import type { LevelProfile } from "@/engine/generation/levelProfile";
import { contactShadowTexture, detailTexture } from "./detailTextures";
import { SURFACE_PAINTERS } from "./proceduralTextures";

export interface LevelMaterials {
  wall: THREE.Material;
  floor: THREE.Material;
  ceiling: THREE.Material;
  lightFixture: THREE.Material;
  furnitureWood: THREE.Material;
  furnitureFabric: THREE.Material;
  furnitureMetal: THREE.Material;
  furnitureStone: THREE.Material;
  doorFrame: THREE.Material;
  breach: THREE.Material;
  ceilingDamage: THREE.Material;
  contactShadow: THREE.Material;
}

/**
 * One material set per level, shared by every chunk (flyweight) — draw-call
 * and memory cost is constant regardless of how far the player wanders.
 * Everything created here is disposed when the level unmounts.
 */
export function useLevelMaterials(profile: LevelProfile): LevelMaterials {
  const materials = useMemo<LevelMaterials>(() => {
    const painter = SURFACE_PAINTERS[profile.surfaceStyle];
    const wallTexture = painter.wall(profile.palette, profile.decay);

    const floorTexture = painter.floor(profile.palette, profile.decay);
    floorTexture.repeat.set(CHUNK_SIZE, CHUNK_SIZE);

    const ceilingTexture = painter.ceiling(profile.palette, profile.decay);
    ceilingTexture.repeat.set(CHUNK_SIZE, CHUNK_SIZE);

    // Models carry their own colours as vertex colours; the level only grades
    // them slightly toward its accent and darkens them with decay.
    const grade = new THREE.Color("#ffffff")
      .lerp(new THREE.Color(profile.palette.accent), 0.25)
      .multiplyScalar(1 - profile.decay * 0.25);
    const surfaced = (
      role: FurnitureMaterialRole,
      roughness: number,
      metalness: number,
      bumpScale: number,
    ) => {
      const detail = detailTexture(role);
      return new THREE.MeshStandardMaterial({
        color: grade,
        vertexColors: true,
        map: detail,
        bumpMap: detail,
        bumpScale,
        roughness,
        metalness,
      });
    };

    return {
      wall: new THREE.MeshLambertMaterial({ map: wallTexture, vertexColors: true }),
      floor: new THREE.MeshLambertMaterial({ map: floorTexture }),
      ceiling: new THREE.MeshLambertMaterial({ map: ceilingTexture }),
      // Basic material: fixtures glow regardless of scene light.
      lightFixture: new THREE.MeshBasicMaterial({
        color: profile.palette.light,
        vertexColors: true,
      }),
      furnitureWood: surfaced("wood", 0.62, 0, 0.6),
      furnitureFabric: surfaced("fabric", 0.95, 0, 1.2),
      furnitureMetal: surfaced("metal", 0.45, 0.3, 0.4),
      furnitureStone: surfaced("stone", 0.9, 0, 2),
      doorFrame: surfaced("wood", 0.55, 0, 0.5),
      breach: new THREE.MeshLambertMaterial({
        color: profile.palette.wall,
        vertexColors: true,
        side: THREE.DoubleSide,
      }),
      ceilingDamage: new THREE.MeshLambertMaterial({
        color: profile.palette.ceiling,
        vertexColors: true,
      }),
      contactShadow: new THREE.MeshBasicMaterial({
        color: "#000000",
        alphaMap: contactShadowTexture(),
        transparent: true,
        opacity: 0.5,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      }),
    };
  }, [profile]);

  useEffect(() => {
    return () => {
      for (const material of Object.values(materials)) {
        const { map, alphaMap } = material as THREE.MeshStandardMaterial;
        map?.dispose();
        alphaMap?.dispose();
        material.dispose();
      }
    };
  }, [materials]);

  return materials;
}
