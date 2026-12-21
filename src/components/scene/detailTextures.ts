import * as THREE from "three";
import type { FurnitureMaterialRole } from "@/engine/furniture/catalog";
import { createRng, hashString } from "@/engine/generation/rng";

/**
 * Near-white tiling detail maps (grain, weave, scratches, pitting) multiplied
 * over the models' vertex colours and reused as bump maps. One map repeats
 * per meter, matching the box-projected UVs from meshKit.
 */

const SIZE = 256;

type Painter = (ctx: CanvasRenderingContext2D, random: () => number) => void;

const grey = (value: number, alpha = 1): string => `rgba(${value},${value},${value},${alpha})`;

const speckle = (
  ctx: CanvasRenderingContext2D,
  random: () => number,
  count: number,
  size: number,
): void => {
  for (let i = 0; i < count; i++) {
    ctx.fillStyle = grey(random() < 0.5 ? 120 : 255, 0.25);
    ctx.fillRect(random() * SIZE, random() * SIZE, 1 + random() * size, 1 + random() * size);
  }
};

const PAINTERS: Record<FurnitureMaterialRole, Painter> = {
  wood: (ctx, random) => {
    for (let i = 0; i < 260; i++) {
      const y = random() * SIZE;
      ctx.strokeStyle = grey(120 + Math.floor(random() * 90), 0.45);
      ctx.lineWidth = 0.5 + random() * 2;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(
        SIZE * 0.33,
        y + random() * 8 - 4,
        SIZE * 0.66,
        y + random() * 8 - 4,
        SIZE,
        y,
      );
      ctx.stroke();
    }
    speckle(ctx, random, 700, 1);
  },
  fabric: (ctx, random) => {
    for (let i = 0; i < SIZE; i += 3) {
      ctx.fillStyle = grey(150, 0.3);
      ctx.fillRect(i, 0, 1, SIZE);
      ctx.fillRect(0, i, SIZE, 1);
    }
    speckle(ctx, random, 5000, 2);
  },
  metal: (ctx, random) => {
    for (let i = 0; i < 90; i++) {
      ctx.strokeStyle = grey(random() < 0.6 ? 150 : 255, 0.35);
      ctx.lineWidth = 0.5 + random();
      const x = random() * SIZE;
      const y = random() * SIZE;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + random() * 30 - 15, y + random() * 8 - 4);
      ctx.stroke();
    }
    // Rust blooms: clusters of small flecks rather than solid discs.
    for (let i = 0; i < 14; i++) {
      const x = random() * SIZE;
      const y = random() * SIZE;
      for (let k = 0; k < 40; k++) {
        ctx.fillStyle = `rgba(120,72,36,${0.08 + random() * 0.22})`;
        const spread = random() * 14;
        const a = random() * Math.PI * 2;
        ctx.fillRect(x + Math.cos(a) * spread, y + Math.sin(a) * spread * 1.6, 2, 2);
      }
    }
    speckle(ctx, random, 900, 1);
  },
  stone: (ctx, random) => {
    for (let i = 0; i < 420; i++) {
      ctx.fillStyle = grey(120 + Math.floor(random() * 135), 0.25);
      ctx.beginPath();
      ctx.arc(random() * SIZE, random() * SIZE, 1 + random() * 11, 0, Math.PI * 2);
      ctx.fill();
    }
    speckle(ctx, random, 3000, 2);
  },
};

export function detailTexture(role: FurnitureMaterialRole): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("2D canvas context unavailable");
  ctx.fillStyle = grey(238);
  ctx.fillRect(0, 0, SIZE, SIZE);
  const rng = createRng(hashString(`detail-${role}`));
  PAINTERS[role](ctx, () => rng.next());
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/** Soft radial falloff used as the alpha of furniture contact shadows. */
export function contactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("2D canvas context unavailable");
  const gradient = ctx.createRadialGradient(32, 32, 8, 32, 32, 32);
  gradient.addColorStop(0, "#ffffff");
  gradient.addColorStop(0.55, "#999999");
  gradient.addColorStop(1, "#000000");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(canvas);
}
