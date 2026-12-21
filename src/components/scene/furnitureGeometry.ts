import * as THREE from "three";
import {
  FURNITURE_CATALOG,
  furnitureRegistry,
  type FurnitureDef,
} from "@/engine/furniture/catalog";
import { MeshKit, roughen, type Vec3 } from "./meshKit";

/**
 * One geometry per furniture type for the whole game (flyweight). Each stands
 * on y = 0, faces +Z and always fits inside the catalog's collision footprint,
 * so what the player sees is exactly what blocks them (enforced by
 * modelGeometry.test.ts). Stackable pieces reach exactly `height`. Never
 * disposed per chunk.
 */

const OAK = "#8a5a32";
const OAK_DARK = "#5c3a1f";
const BRASS = "#b08d3c";
const STEEL = "#8b9094";
const STEEL_DARK = "#4a4e52";
const RUBBER = "#161616";
const CHROME = "#c9ced2";

const signs = [-1, 1] as const;

type Builder = (def: FurnitureDef, kit: MeshKit) => void;

const chair: Builder = ({ halfX, halfZ, height }, kit) => {
  const seatY = 0.45;
  const lx = halfX - 0.04;
  const lz = halfZ - 0.045;
  for (const sx of signs) {
    kit.rod([sx * lx, 0, lz], [sx * (lx - 0.015), seatY, lz - 0.02], 0.018, OAK, 0.027);
    // Back legs run on up into the back posts, raked backwards.
    kit.rod([sx * lx, 0, -lz], [sx * (lx - 0.01), seatY, -lz + 0.03], 0.02, OAK, 0.028);
    kit.rod(
      [sx * (lx - 0.01), seatY, -lz + 0.03],
      [sx * (lx - 0.02), height - 0.03, -lz],
      0.028,
      OAK,
      0.02,
    );
    kit.rod([sx * (lx - 0.006), 0.17, lz - 0.008], [sx * lx, 0.17, -lz + 0.012], 0.012, OAK_DARK);
    kit.rbox([0.03, 0.055, lz * 2 - 0.06], 0.008, OAK_DARK, {
      at: [sx * (lx - 0.015), seatY - 0.03, 0],
    });
  }
  kit.rod([-lx, 0.17, 0], [lx, 0.17, 0], 0.012, OAK_DARK);
  kit.rbox([halfX * 2 - 0.04, 0.035, halfZ * 2 - 0.03], 0.015, OAK, { at: [0, seatY, 0.005] });
  kit.rbox([halfX * 2 - 0.1, 0.03, halfZ * 2 - 0.11], 0.015, "#6e3b32", {
    at: [0, seatY + 0.028, 0.015],
  });
  kit.rbox([halfX * 2 - 0.05, 0.09, 0.03], 0.012, OAK, { at: [0, height - 0.06, -lz + 0.002] });
  for (const x of [-0.09, 0, 0.09]) {
    kit.rbox([0.04, height - seatY - 0.12, 0.012], 0.005, OAK, {
      at: [x, (height + seatY - 0.1) / 2, -lz + 0.012],
      rot: [-0.06, 0, 0],
    });
  }
};

const table: Builder = ({ halfX, halfZ, height }, kit) => {
  const top = 0.045;
  for (const sx of signs) {
    for (const sz of signs) {
      const x = sx * (halfX - 0.09);
      const z = sz * (halfZ - 0.09);
      kit.rod([x, 0, z], [x, height - top, z], 0.025, OAK_DARK, 0.042, 9);
    }
    kit.box([halfX * 2 - 0.2, 0.09, 0.025], OAK_DARK, {
      at: [0, height - top - 0.045, sx * (halfZ - 0.09)],
    });
    kit.box([0.025, 0.09, halfZ * 2 - 0.2], OAK_DARK, {
      at: [sx * (halfX - 0.09), height - top - 0.045, 0],
    });
  }
  // Top made of separate boards so the joints read at close range.
  const boards = 5;
  const width = (halfZ * 2) / boards;
  for (let i = 0; i < boards; i++) {
    kit.rbox([halfX * 2, top, width - 0.003], 0.008, i % 2 ? "#865630" : OAK, {
      at: [0, height - top / 2, -halfZ + width * (i + 0.5)],
    });
  }
};

const couch: Builder = ({ halfX, halfZ, height }, kit) => {
  const fabric = "#7d6a54";
  const cushion = "#8a765d";
  for (const sx of signs) {
    for (const sz of signs) {
      kit.cyl(0.035, 0.022, 0.09, OAK_DARK, {
        at: [sx * (halfX - 0.1), 0.045, sz * (halfZ - 0.1)],
      });
    }
    // Rolled arm: a slab with a cylinder along its top and a turned front cap.
    const x = sx * (halfX - 0.11);
    kit.rbox([0.2, 0.42, halfZ * 2 - 0.02], 0.04, fabric, { at: [x, 0.3, 0] });
    kit.cyl(
      0.11,
      0.11,
      halfZ * 2 - 0.04,
      fabric,
      { at: [x, 0.51, 0], rot: [Math.PI / 2, 0, 0] },
      14,
    );
    kit.torus(0.07, 0.008, "#665642", { at: [x, 0.51, halfZ - 0.022] });
  }
  kit.rbox([halfX * 2 - 0.36, 0.2, halfZ * 2 - 0.06], 0.03, fabric, { at: [0, 0.19, 0] });
  kit.rbox([halfX * 2 - 0.36, height - 0.18, 0.18], 0.06, fabric, {
    at: [0, (height + 0.1) / 2 - 0.02, -halfZ + 0.11],
  });
  const seat = (halfX * 2 - 0.42) / 3;
  for (let i = 0; i < 3; i++) {
    const x = -halfX + 0.21 + seat * (i + 0.5);
    const sag = i === 1 ? 0.018 : 0;
    kit.rbox([seat - 0.012, 0.15, 0.6], 0.06, cushion, { at: [x, 0.36 - sag, 0.13] });
    kit.rbox([seat - 0.02, 0.36, 0.17], 0.08, cushion, {
      at: [x, 0.6, -halfZ + 0.27],
      rot: [-0.16, 0, 0],
    });
  }
};

const bed: Builder = ({ halfX, halfZ, height }, kit) => {
  for (const sx of signs) {
    for (const sz of signs) {
      kit.cyl(0.035, 0.025, 0.12, OAK_DARK, {
        at: [sx * (halfX - 0.1), 0.06, sz * (halfZ - 0.1)],
      });
    }
  }
  kit.rbox([halfX * 2 - 0.08, 0.16, halfZ * 2 - 0.04], 0.015, OAK_DARK, { at: [0.02, 0.2, 0] });
  kit.rbox([halfX * 2 - 0.12, 0.19, halfZ * 2 - 0.07], 0.06, "#d8d2c2", { at: [0.02, 0.37, 0] });
  // Duvet draping over the foot two thirds, plus a turned-back sheet.
  kit.rbox([halfX * 1.35, 0.1, halfZ * 2 - 0.02], 0.045, "#7c4a46", { at: [0.3, 0.45, 0] });
  kit.rbox([0.16, 0.04, halfZ * 2 - 0.02], 0.02, "#e6e1d4", { at: [-0.36, 0.5, 0] });
  for (const sz of signs) {
    kit.ball([0.2, 0.065, 0.29], "#e9e5da", {
      at: [-halfX + 0.34, 0.51, sz * 0.34],
      rot: [0, sz * 0.06, 0],
    });
  }
  // Panelled headboard at -X; its top is the piece's height.
  kit.rbox([0.07, height - 0.05, halfZ * 2], 0.015, OAK, {
    at: [-halfX + 0.035, (height - 0.05) / 2 + 0.05, 0],
  });
  for (const sz of signs) {
    kit.rbox([0.02, 0.2, halfZ - 0.14], 0.008, OAK_DARK, {
      at: [-halfX + 0.072, height - 0.16, (sz * halfZ) / 2],
    });
  }
};

/** A wide chest of drawers. */
const drawer: Builder = ({ halfX, halfZ, height }, kit) => {
  for (const sx of signs) {
    for (const sz of signs) {
      kit.cyl(0.04, 0.02, 0.1, OAK_DARK, {
        at: [sx * (halfX - 0.07), 0.05, sz * (halfZ - 0.07)],
      });
    }
  }
  kit.rbox([halfX * 2 - 0.04, height - 0.14, halfZ * 2 - 0.06], 0.01, OAK, {
    at: [0, (height - 0.14) / 2 + 0.1, -0.02],
  });
  kit.rbox([halfX * 2, 0.04, halfZ * 2], 0.012, OAK_DARK, { at: [0, height - 0.02, 0] });
  const rows = 4;
  const rowHeight = (height - 0.2) / rows;
  for (let i = 0; i < rows; i++) {
    const y = 0.13 + rowHeight * (i + 0.5);
    // One drawer left slightly open.
    const pull = i === 2 ? 0.015 : 0;
    kit.rbox([halfX * 2 - 0.12, rowHeight - 0.025, 0.025], 0.008, "#94653b", {
      at: [0, y, halfZ - 0.05 + pull],
    });
    for (const sx of signs) {
      kit.ball([0.022, 0.022, 0.016], BRASS, { at: [sx * halfX * 0.45, y, halfZ - 0.034 + pull] });
    }
  }
};

/** Four-drawer steel filing cabinet. */
const cabinet: Builder = ({ halfX, halfZ, height }, kit) => {
  const paint = "#8f8f80";
  kit.rbox([halfX * 2, height - 0.03, halfZ * 2 - 0.05], 0.012, paint, {
    at: [0, (height - 0.03) / 2 + 0.03, -0.025],
  });
  kit.box([halfX * 2 - 0.06, 0.03, halfZ * 2 - 0.1], RUBBER, { at: [0, 0.015, -0.03] });
  const rowHeight = (height - 0.08) / 4;
  for (let i = 0; i < 4; i++) {
    const y = 0.055 + rowHeight * (i + 0.5);
    kit.rbox([halfX * 2 - 0.035, rowHeight - 0.018, 0.03], 0.008, "#999989", {
      at: [0, y, halfZ - 0.04],
    });
    kit.rbox([0.16, 0.022, 0.025], 0.008, CHROME, {
      at: [0, y + rowHeight * 0.18, halfZ - 0.013],
    });
    kit.box([0.11, 0.05, 0.006], CHROME, { at: [0, y - rowHeight * 0.08, halfZ - 0.022] });
    kit.box([0.095, 0.036, 0.006], "#e4ddc4", { at: [0, y - rowHeight * 0.08, halfZ - 0.019] });
  }
  kit.cyl(0.012, 0.012, 0.012, CHROME, {
    at: [halfX - 0.05, height - 0.07, halfZ - 0.022],
    rot: [Math.PI / 2, 0, 0],
  });
};

const BOOK_COLORS = ["#6d2b26", "#2d4a5c", "#3c5236", "#8a6a2f", "#4b3a55", "#c3b497", "#2b2b2b"];

const bookshelf: Builder = ({ halfX, halfZ, height }, kit) => {
  for (const sx of signs) {
    kit.rbox([0.035, height - 0.05, halfZ * 2 - 0.01], 0.008, OAK, {
      at: [sx * (halfX - 0.022), (height - 0.05) / 2, -0.005],
    });
  }
  kit.box([halfX * 2 - 0.08, height - 0.06, 0.012], OAK_DARK, {
    at: [0, (height - 0.06) / 2, -halfZ + 0.012],
  });
  kit.rbox([halfX * 2, 0.05, halfZ * 2], 0.015, OAK, { at: [0, height - 0.025, 0] });
  kit.box([halfX * 2 - 0.08, 0.07, 0.02], OAK_DARK, { at: [0, 0.035, halfZ - 0.04] });
  const shelves = 5;
  const gap = (height - 0.13) / shelves;
  for (let i = 0; i < shelves; i++) {
    const y = 0.085 + i * gap;
    kit.rbox([halfX * 2 - 0.07, 0.025, halfZ * 2 - 0.04], 0.006, OAK, { at: [0, y, -0.005] });
    let x = -halfX + 0.055;
    while (x < halfX - 0.12) {
      const thick = 0.022 + kit.rng.next() * 0.03;
      const tall = gap * (0.55 + kit.rng.next() * 0.3);
      const color = BOOK_COLORS[Math.floor(kit.rng.next() * BOOK_COLORS.length)];
      // Gaps and leaning books break up the rows.
      if (kit.rng.next() < 0.14) {
        x += 0.07;
        continue;
      }
      const deep = 0.17 + kit.rng.next() * 0.06;
      kit.box([thick - 0.003, tall, deep], color, {
        at: [x + thick / 2, y + 0.0125 + tall / 2, halfZ - 0.05 - deep / 2],
      });
      kit.box([thick - 0.004, 0.012, 0.004], "#c8b470", {
        at: [x + thick / 2, y + tall * 0.75, halfZ - 0.049],
      });
      x += thick;
    }
  }
};

const crate: Builder = ({ halfX, halfZ, height }, kit) => {
  const pine = ["#a57c4c", "#97703f", "#ad8658"];
  const t = 0.022;
  kit.box([halfX * 2 - 0.07, height - 0.07, halfZ * 2 - 0.07], "#4a3720", {
    at: [0, height / 2, 0],
  });
  const boards = 4;
  const boardH = (height - 0.02) / boards;
  for (let i = 0; i < boards; i++) {
    const y = 0.01 + boardH * (i + 0.5);
    for (const s of signs) {
      kit.rbox([halfX * 2 - 0.02, boardH - 0.012, t], 0.004, pine[(i + 1 + s) % 3], {
        at: [0, y, s * (halfZ - 0.025)],
      });
      kit.rbox([t, boardH - 0.012, halfZ * 2 - 0.05], 0.004, pine[(i + 2 + s) % 3], {
        at: [s * (halfX - 0.025), y, 0],
      });
    }
  }
  for (const sx of signs) {
    for (const sz of signs) {
      kit.rbox([0.06, height, 0.06], 0.008, "#80592f", {
        at: [sx * (halfX - 0.03), height / 2, sz * (halfZ - 0.03)],
      });
    }
    const length = Math.hypot(halfX * 2 - 0.14, height - 0.14);
    kit.box([length, 0.055, 0.012], "#80592f", {
      at: [0, height / 2, sx * (halfZ - 0.008)],
      rot: [0, 0, sx * Math.atan2(height - 0.14, halfX * 2 - 0.14)],
    });
  }
  const lid = (halfZ * 2 - 0.12) / 3;
  for (let i = 0; i < 3; i++) {
    kit.rbox([halfX * 2 - 0.12, t, lid - 0.01], 0.004, pine[i], {
      at: [0, height - t / 2 - 0.002, -halfZ + 0.06 + lid * (i + 0.5)],
    });
  }
  for (const s of signs) {
    kit.box([halfX * 2 - 0.08, t, 0.06], "#80592f", {
      at: [0, height - t / 2, s * (halfZ - 0.03)],
    });
    kit.box([0.06, t, halfZ * 2 - 0.08], "#80592f", {
      at: [s * (halfX - 0.03), height - t / 2, 0],
    });
  }
};

/** 200 L steel drum with rolling hoops, rim chimes and bung caps. */
const barrel: Builder = ({ halfX, height }, kit) => {
  const r = halfX - 0.025;
  const blue = "#2f5266";
  kit.lathe(
    [
      [0, 0.015],
      [r - 0.01, 0.015],
      [r, 0],
      [r + 0.008, 0.02],
      [r, 0.04],
      [r, height * 0.31],
      [r + 0.018, height * 0.33],
      [r, height * 0.35],
      [r, height * 0.64],
      [r + 0.018, height * 0.66],
      [r, height * 0.68],
      [r, height - 0.04],
      [r + 0.008, height - 0.02],
      [r, height],
      [r - 0.012, height - 0.002],
      [r - 0.016, height - 0.025],
      [0, height - 0.025],
    ],
    blue,
    {},
    20,
  );
  kit.torus(r + 0.001, 0.006, "#7a4426", { at: [0, 0.05, 0], rot: [Math.PI / 2, 0, 0] }, 20);
  kit.cyl(0.04, 0.04, 0.012, STEEL_DARK, { at: [0.13, height - 0.02, 0.05] });
  kit.cyl(0.022, 0.022, 0.012, STEEL_DARK, { at: [-0.12, height - 0.02, -0.07] });
  kit.box([0.18, 0.2, 0.004], "#c9c3a8", { at: [0, height * 0.49, r - 0.001] });
  kit.box([0.14, 0.04, 0.004], "#a8341f", { at: [0, height * 0.54, r + 0.001] });
};

/** Lengths of flanged pipe racked on two steel stands. */
const pipeStack: Builder = ({ halfX, halfZ, height }, kit) => {
  const radius = 0.11;
  for (const sx of signs) {
    const x = sx * (halfX - 0.08);
    for (const sz of signs) {
      kit.box([0.05, height, 0.04], STEEL_DARK, { at: [x, height / 2, sz * (halfZ - 0.02)] });
    }
    for (let i = 0; i < 3; i++) {
      kit.box([0.05, 0.035, halfZ * 2], STEEL_DARK, { at: [x, 0.09 + i * 0.31, 0] });
    }
  }
  const colors = ["#7c4a2c", "#75787a", "#6a3d28"];
  for (let i = 0; i < 3; i++) {
    for (const sz of signs) {
      const y = 0.108 + i * 0.31 + radius;
      const z = sz * (radius + 0.012);
      const color = colors[(i + (sz > 0 ? 1 : 0)) % 3];
      const length = halfX * 2 - 0.02;
      const along: Vec3 = [0, 0, Math.PI / 2];
      const tube = new THREE.CylinderGeometry(radius, radius, length, 14, 1, true);
      kit.add(tube, color, { at: [0, y, z], rot: along });
      for (const end of signs) {
        const x = end * (length / 2 - 0.012);
        kit.torus(radius - 0.006, 0.016, color, { at: [x, y, z], rot: [0, Math.PI / 2, 0] }, 14);
        kit.cyl(radius - 0.02, radius - 0.02, 0.008, "#0d0b0a", {
          at: [x * 0.985, y, z],
          rot: along,
        });
      }
    }
  }
};

/** Floor standpipe topped by a gate valve and a red handwheel. */
const valveWheel: Builder = ({ halfX, height }, kit) => {
  const pipe = "#565c52";
  kit.cyl(halfX * 0.85, halfX * 0.85, 0.03, STEEL_DARK, { at: [0, 0.015, 0] }, 16);
  kit.cyl(0.055, 0.055, height - 0.3, pipe, { at: [0, (height - 0.3) / 2, 0] }, 14);
  for (const y of [0.05, 0.52, height - 0.32]) {
    kit.cyl(0.085, 0.085, 0.025, pipe, { at: [0, y, 0] }, 14);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      kit.cyl(0.009, 0.009, 0.04, STEEL, {
        at: [Math.cos(a) * 0.069, y, Math.sin(a) * 0.069],
      });
    }
  }
  kit.ball([0.085, 0.1, 0.085], pipe, { at: [0, height - 0.24, 0] });
  kit.cyl(0.035, 0.05, 0.09, pipe, { at: [0, height - 0.14, 0] });
  kit.cyl(0.012, 0.012, 0.1, CHROME, { at: [0, height - 0.06, 0] });
  const wheelY = height - 0.022;
  const r = halfX - 0.016;
  kit.torus(r, 0.014, "#9c2b1c", { at: [0, wheelY, 0], rot: [Math.PI / 2, 0, 0] }, 22);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI;
    kit.rod(
      [-Math.cos(a) * r, wheelY, -Math.sin(a) * r],
      [Math.cos(a) * r, wheelY, Math.sin(a) * r],
      0.008,
      "#9c2b1c",
    );
  }
  kit.cyl(0.028, 0.028, 0.035, "#7a1f14", { at: [0, height - 0.018, 0] });
};

/** Oil-filled distribution transformer: tank, cooling fins and ceramic bushings. */
const transformer: Builder = ({ halfX, halfZ, height }, kit) => {
  const paint = "#66705f";
  const tankH = height * 0.68;
  for (const sz of signs) {
    kit.box([halfX * 2, 0.09, 0.1], STEEL_DARK, { at: [0, 0.045, sz * halfZ * 0.55] });
  }
  kit.rbox([halfX * 1.4, tankH, halfZ * 1.5], 0.05, paint, { at: [0, tankH / 2 + 0.09, 0] });
  for (let i = 0; i < 9; i++) {
    const z = -halfZ * 0.62 + (i * halfZ * 1.24) / 8;
    for (const sx of signs) {
      kit.rbox([0.17, tankH * 0.78, 0.022], 0.008, "#5c6556", {
        at: [sx * (halfX * 0.7 + 0.085), tankH / 2 + 0.09, z],
      });
    }
  }
  const lid = tankH + 0.09;
  kit.rbox([halfX * 1.48, 0.05, halfZ * 1.58], 0.015, "#535b4e", { at: [0, lid + 0.02, 0] });
  const bushing: [number, number][] = [
    [0, 0],
    [0.07, 0],
    [0.04, 0.04],
  ];
  for (let i = 0; i < 4; i++) {
    const y = 0.07 + i * 0.05;
    bushing.push([0.075 - i * 0.008, y], [0.032, y + 0.015]);
  }
  bushing.push([0.022, 0.3], [0, 0.3]);
  for (const x of [-0.28, 0, 0.28]) {
    kit.lathe(bushing, "#7a3b24", { at: [x, lid + 0.04, -0.12] }, 12);
    kit.cyl(0.014, 0.014, height - lid - 0.34, BRASS, {
      at: [x, lid + 0.34 + (height - lid - 0.34) / 2, -0.12],
    });
  }
  // Oil conservator with its feed pipe.
  kit.cyl(0.12, 0.12, 0.7, paint, { at: [0, lid + 0.22, 0.26], rot: [0, 0, Math.PI / 2] }, 16);
  for (const sx of signs) {
    kit.box([0.04, 0.12, 0.1], STEEL_DARK, { at: [sx * 0.25, lid + 0.09, 0.26] });
  }
  const face = halfZ * 0.75 + 0.004;
  kit.box([0.26, 0.16, 0.008], CHROME, { at: [0.12, lid * 0.68, face] });
  kit.cyl(
    0.1,
    0.1,
    0.008,
    "#e0b21c",
    { at: [-0.2, lid * 0.68, face], rot: [Math.PI / 2, 0, 0] },
    3,
  );
  kit.box([0.014, 0.07, 0.008], RUBBER, { at: [-0.2, lid * 0.68, face + 0.006] });
  kit.cyl(0.025, 0.035, 0.09, BRASS, { at: [0.3, 0.2, face + 0.03], rot: [Math.PI / 2, 0, 0] });
};

const electricalPanel: Builder = ({ halfX, halfZ, height }, kit) => {
  const paint = "#9a9d98";
  const body = height - 0.18;
  kit.box([halfX * 2 - 0.04, 0.06, halfZ * 2 - 0.06], STEEL_DARK, { at: [0, 0.03, -0.01] });
  kit.rbox([halfX * 2, body, halfZ * 2 - 0.06], 0.012, paint, {
    at: [0, body / 2 + 0.06, -0.025],
  });
  const front = halfZ - 0.05;
  for (const sx of signs) {
    kit.rbox([halfX - 0.025, body - 0.06, 0.018], 0.007, "#a5a8a2", {
      at: [(sx * (halfX - 0.015)) / 2, body / 2 + 0.06, front],
    });
    for (const y of [0.3, body * 0.5, body - 0.2]) {
      kit.cyl(0.012, 0.012, 0.07, STEEL_DARK, { at: [sx * (halfX - 0.018), y, front + 0.01] });
    }
    for (let i = 0; i < 5; i++) {
      kit.box([0.18, 0.012, 0.012], "#3b3e3c", {
        at: [sx * halfX * 0.5, 0.2 + i * 0.035, front + 0.011],
      });
    }
    kit.rbox([0.025, 0.14, 0.03], 0.008, RUBBER, { at: [sx * 0.05, body * 0.55, front + 0.025] });
  }
  ["#3fae4a", "#d9a520", "#c0392b"].forEach((color, i) => {
    kit.ball([0.018, 0.018, 0.014], color, { at: [-0.23 + i * 0.07, body - 0.14, front + 0.012] });
  });
  kit.box([0.17, 0.11, 0.006], "#e0b21c", { at: [halfX * 0.48, body - 0.24, front + 0.012] });
  kit.box([0.02, 0.07, 0.006], RUBBER, {
    at: [halfX * 0.48, body - 0.24, front + 0.017],
    rot: [0, 0, 0.35],
  });
  // Conduits leaving the top.
  for (const x of [-0.18, -0.06, 0.16]) {
    kit.cyl(0.028, 0.028, height - body - 0.06, STEEL, {
      at: [x, body + 0.06 + (height - body - 0.06) / 2, -0.04],
    });
    kit.cyl(0.038, 0.038, 0.025, CHROME, { at: [x, body + 0.075, -0.04] });
  }
};

/** Snack machine with a stocked, open-fronted display bay. */
const vendingMachine: Builder = ({ halfX, halfZ, height }, kit) => {
  const red = "#8e2420";
  const depth = halfZ * 2 - 0.04;
  const z = -0.02;
  const front = halfZ - 0.04;
  for (const sx of signs) {
    for (const sz of signs) {
      kit.cyl(0.025, 0.025, 0.05, RUBBER, {
        at: [sx * (halfX - 0.06), 0.025, sz * (halfZ - 0.08)],
      });
    }
    kit.rbox([0.04, height - 0.05, depth], 0.012, red, {
      at: [sx * (halfX - 0.02), height / 2 + 0.025, z],
    });
  }
  kit.rbox([halfX * 2, 0.22, depth], 0.015, red, { at: [0, height - 0.11, z] });
  kit.box([halfX * 1.7, 0.11, 0.006], "#e9e2cf", { at: [-0.01, height - 0.11, front + 0.002] });
  kit.rbox([halfX * 2, 0.56, depth], 0.015, red, { at: [0, 0.33, z] });
  kit.box([halfX * 2 - 0.08, height - 0.8, 0.04], "#15181a", {
    at: [0, (height + 0.38) / 2, -halfZ + 0.04],
  });
  // Keypad column on the right.
  const panelX = halfX - 0.13;
  kit.rbox([0.18, height - 0.83, depth], 0.008, "#2a2d30", {
    at: [panelX, (height + 0.39) / 2, z],
  });
  kit.box([0.11, 0.05, 0.006], "#6fd68a", { at: [panelX, height - 0.38, front + 0.002] });
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 3; col++) {
      kit.box([0.028, 0.028, 0.012], CHROME, {
        at: [panelX + (col - 1) * 0.038, height - 0.48 - row * 0.038, front],
      });
    }
  }
  kit.box([0.012, 0.06, 0.012], CHROME, { at: [panelX, height - 0.72, front] });
  const wrappers = ["#d9a520", "#2e6fb0", "#c0392b", "#3f8f4a", "#c9c9c9", "#7a3f8f"];
  const bayLeft = -halfX + 0.05;
  const bayWidth = panelX - 0.09 - bayLeft;
  for (let row = 0; row < 4; row++) {
    const y = 0.66 + row * 0.25;
    kit.box([bayWidth, 0.015, depth - 0.08], STEEL, { at: [bayLeft + bayWidth / 2, y, z] });
    for (let col = 0; col < 5; col++) {
      const x = bayLeft + (bayWidth * (col + 0.5)) / 5;
      kit.torus(0.028, 0.003, CHROME, { at: [x, y + 0.04, front - 0.07] }, 10);
      if (kit.rng.next() < 0.22) continue;
      const color = wrappers[Math.floor(kit.rng.next() * wrappers.length)];
      kit.rbox([0.07, 0.13, 0.04], 0.015, color, {
        at: [x, y + 0.075, front - 0.11],
        rot: [-0.08, 0, 0],
      });
    }
  }
  kit.box([halfX * 1.3, 0.13, 0.008], "#101112", { at: [-0.05, 0.27, front + 0.003] });
  kit.rbox([halfX * 1.25, 0.09, 0.012], 0.005, STEEL_DARK, { at: [-0.05, 0.26, front + 0.012] });
};

const waterCooler: Builder = ({ halfX, halfZ, height }, kit) => {
  const white = "#d6d8d4";
  const body = height * 0.66;
  kit.rbox([halfX * 1.8, body, halfZ * 1.7], 0.035, white, { at: [0, body / 2, -0.02] });
  const front = halfZ * 0.85 - 0.02;
  kit.box([halfX * 1.3, 0.2, 0.008], "#3b3f42", { at: [0, body - 0.14, front] });
  for (const [x, color] of [
    [-0.06, "#c0392b"],
    [0.06, "#2e6fb0"],
  ] as const) {
    kit.cyl(0.018, 0.018, 0.04, color, { at: [x, body - 0.09, front + 0.016] });
    kit.cyl(0.009, 0.012, 0.035, CHROME, { at: [x, body - 0.125, front + 0.016] });
  }
  kit.rbox([halfX * 1.2, 0.022, 0.06], 0.008, STEEL_DARK, { at: [0, body - 0.235, front + 0.018] });
  kit.lathe(
    [
      [0, 0],
      [0.045, 0],
      [0.045, 0.06],
      [0.09, 0.09],
    ],
    "#2f6f96",
    { at: [0, body - 0.01, -0.01] },
    18,
  );
  // Inverted 19 L bottle with its moulded ribs.
  const r = halfX * 0.86;
  const base = body + 0.08;
  const top = height;
  kit.lathe(
    [
      [0.09, base],
      [r, base + 0.05],
      [r, base + 0.11],
      [r - 0.012, base + 0.125],
      [r, base + 0.14],
      [r, base + 0.2],
      [r - 0.012, base + 0.215],
      [r, base + 0.23],
      [r, top - 0.03],
      [r - 0.03, top],
      [0, top],
    ],
    "#5fa8cc",
    { at: [0, 0, -0.01] },
    18,
  );
};

/** Brass hotel trolley: carpeted deck, casters and a squared-off top frame. */
const luggageCart: Builder = ({ halfX, halfZ, height }, kit) => {
  const x = halfX - 0.05;
  const z = halfZ - 0.05;
  for (const sx of signs) {
    for (const sz of signs) {
      kit.torus(0.052, 0.022, RUBBER, { at: [sx * (x - 0.04), 0.074, sz * (z - 0.02)] }, 14);
      kit.cyl(0.02, 0.02, 0.03, CHROME, {
        at: [sx * (x - 0.04), 0.074, sz * (z - 0.02)],
        rot: [Math.PI / 2, 0, 0],
      });
      kit.box([0.04, 0.07, 0.07], STEEL_DARK, { at: [sx * (x - 0.04), 0.12, sz * (z - 0.02)] });
      kit.rod([sx * x, 0.18, sz * z], [sx * x, height - 0.02, sz * z], 0.018, BRASS);
      kit.ball([0.025, 0.02, 0.025], BRASS, { at: [sx * x, height - 0.02, sz * z] });
    }
  }
  kit.rbox([halfX * 2, 0.06, halfZ * 2], 0.02, BRASS, { at: [0, 0.18, 0] });
  kit.rbox([halfX * 2 - 0.08, 0.02, halfZ * 2 - 0.08], 0.008, "#7a1f28", { at: [0, 0.215, 0] });
  for (const s of signs) {
    kit.rod([-x, height - 0.018, s * z], [x, height - 0.018, s * z], 0.018, BRASS);
    kit.rod([s * x, height - 0.018, -z], [s * x, height - 0.018, z], 0.018, BRASS);
  }
  kit.rod([-x, height * 0.62, z], [-x, height * 0.62, -z], 0.012, BRASS);
};

/** Broken masonry: irregular chunks, plaster flakes and bent rebar. */
const rubblePile: Builder = ({ halfX, halfZ, height }, kit) => {
  const greys = ["#77706a", "#655e56", "#8a837a", "#6e5a4c"];
  for (let i = 0; i < 34; i++) {
    const a = kit.rng.next() * Math.PI * 2;
    const d = Math.sqrt(kit.rng.next());
    const size = 0.04 + (1 - d) * 0.09 + kit.rng.next() * 0.04;
    const geometry = roughen(new THREE.IcosahedronGeometry(size, 0), 0.35, i, 30);
    // Tumble the chunk first, then rest its lowest point on the pile.
    geometry.scale(1, 0.65, 1);
    geometry.rotateX(kit.rng.next() * 3);
    geometry.rotateY(kit.rng.next() * 3);
    geometry.computeBoundingBox();
    const box = geometry.boundingBox as THREE.Box3;
    const rest = Math.min((1 - d) * height * 0.55, height - (box.max.y - box.min.y));
    kit.add(geometry, greys[i % greys.length], {
      at: [Math.cos(a) * d * (halfX - 0.18), rest - box.min.y, Math.sin(a) * d * (halfZ - 0.18)],
    });
  }
  kit.rbox([0.36, 0.05, 0.24], 0.006, "#a39c8e", { at: [0.12, 0.15, 0.1], rot: [0.3, 0.6, 0.2] });
  kit.rbox([0.5, 0.04, 0.07], 0.006, OAK_DARK, { at: [-0.08, 0.17, -0.12], rot: [0, -0.5, 0.25] });
  kit.rod([-0.2, 0.05, 0.1], [-0.05, 0.3, 0.18], 0.008, "#6b3a22");
  kit.rod([-0.05, 0.3, 0.18], [0.12, 0.34, 0.14], 0.008, "#6b3a22");
};

/** A cluster of ridged calcite cones. */
const stalagmite: Builder = ({ halfX, height }, kit) => {
  const spire = (x: number, z: number, radius: number, tall: number, seed: number) => {
    const points: THREE.Vector2[] = [];
    const steps = 14;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const ridge = 1 + 0.16 * Math.sin(i * 2.3 + seed) + 0.08 * Math.sin(i * 5.1 + seed);
      const r = i === steps ? 0 : radius * Math.pow(1 - t, 0.85) * ridge + radius * 0.06;
      points.push(new THREE.Vector2(r, t * tall));
    }
    const geometry = roughen(new THREE.LatheGeometry(points, 12), 0.05, seed, 9);
    geometry.computeBoundingBox();
    // Roughening scales radially from the base centre; keep the tip at `tall`.
    geometry.scale(1, tall / (geometry.boundingBox?.max.y ?? tall), 1);
    kit.add(geometry, seed % 2 ? "#8b7b64" : "#998870", { at: [x, 0, z] });
  };
  spire(0, 0, halfX * 0.68, height, 1);
  spire(halfX * 0.55, halfX * 0.3, halfX * 0.3, height * 0.42, 2);
  spire(-halfX * 0.5, -halfX * 0.4, halfX * 0.34, height * 0.3, 3);
  spire(-halfX * 0.35, halfX * 0.55, halfX * 0.24, height * 0.2, 4);
};

const BUILDERS: Record<string, Builder> = {
  chair,
  table,
  couch,
  bed,
  drawer,
  cabinet,
  bookshelf,
  crate,
  barrel,
  pipeStack,
  valveWheel,
  transformer,
  electricalPanel,
  vendingMachine,
  waterCooler,
  luggageCart,
  rubblePile,
  stalagmite,
};

const cache = new Map<string, THREE.BufferGeometry>();

export function furnitureGeometry(defId: string): THREE.BufferGeometry {
  const cached = cache.get(defId);
  if (cached) return cached;
  const def = furnitureRegistry.get(defId);
  const builder = BUILDERS[defId];
  if (!def || !builder) {
    throw new Error(`furnitureGeometry: unknown furniture id "${defId}"`);
  }
  const kit = new MeshKit(defId);
  builder(def, kit);
  const geometry = kit.build(0.35);
  cache.set(defId, geometry);
  return geometry;
}

/** Every catalog id has a builder — checked once at module init in dev. */
if (process.env.NODE_ENV !== "production") {
  for (const def of FURNITURE_CATALOG) {
    if (!BUILDERS[def.id]) throw new Error(`Missing furniture geometry builder: "${def.id}"`);
  }
}
