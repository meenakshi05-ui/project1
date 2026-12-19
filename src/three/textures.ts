import * as THREE from "three";
import { StylePreference } from "../types";

export interface StylePalette {
  wall: number;
  wallTop: number;
  floorWood: string;
  floorWoodGrain: string;
  floorStone: string;
  floorStoneLine: string;
  accent: number;
  metal: number;
  fabric: number;
  sofa: number;
  trim: number;
  door: number;
  exteriorBase: number;
  grassTint: number;
}

export const STYLE_PALETTES: Record<StylePreference, StylePalette> = {
  Modern: {
    wall: 0xf4f1eb,
    wallTop: 0x3b3d3b,
    floorWood: "#C7A680",
    floorWoodGrain: "#B39068",
    floorStone: "#EAE6DF",
    floorStoneLine: "#D4CEC3",
    accent: 0xb05e29,
    metal: 0x4b5154,
    fabric: 0xd9d2c7,
    sofa: 0x5c6662,
    trim: 0x383a38,
    door: 0x7c4f2b,
    exteriorBase: 0xd8d3c8,
    grassTint: 0x8ea382,
  },
  Minimalist: {
    wall: 0xf8f7f4,
    wallTop: 0xc2bdb4,
    floorWood: "#DFCFB8",
    floorWoodGrain: "#D2BFA3",
    floorStone: "#F2F0EC",
    floorStoneLine: "#E2DED6",
    accent: 0x8d8374,
    metal: 0x8c8a85,
    fabric: 0xedeae4,
    sofa: 0xc9c3b8,
    trim: 0xb9b3a9,
    door: 0xb89c7e,
    exteriorBase: 0xe3dfd8,
    grassTint: 0x9cae92,
  },
  Traditional: {
    wall: 0xf3ead9,
    wallTop: 0x61442c,
    floorWood: "#9E6E43",
    floorWoodGrain: "#855931",
    floorStone: "#E8DAC3",
    floorStoneLine: "#CEBC9E",
    accent: 0xa64e24,
    metal: 0xc59a3f,
    fabric: 0xd9b38c,
    sofa: 0x7e3f2b,
    trim: 0x5a3b24,
    door: 0x5e3419,
    exteriorBase: 0xd4c7b3,
    grassTint: 0x7e996f,
  },
  Luxury: {
    wall: 0xf0ede8,
    wallTop: 0x262523,
    floorWood: "#6A4E38",
    floorWoodGrain: "#523A27",
    floorStone: "#EAE6E0",
    floorStoneLine: "#B9A98C",
    accent: 0xc39947,
    metal: 0xd0a957,
    fabric: 0xe4ddd2,
    sofa: 0x2e3633,
    trim: 0x252422,
    door: 0x3b2718,
    exteriorBase: 0xcfc9be,
    grassTint: 0x6f8769,
  },
};

export function createWoodFloorTexture(
  baseHex: string,
  grainHex: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 512);

  const plankCount = 8;
  const plankH = 512 / plankCount;
  for (let i = 0; i < plankCount; i++) {
    const y = i * plankH;
    // Slight plank tone shift
    ctx.fillStyle = i % 2 === 0 ? "rgba(255,255,255,0.035)" : "rgba(0,0,0,0.035)";
    ctx.fillRect(0, y, 512, plankH);

    // Fine wood grain streaks
    ctx.strokeStyle = grainHex;
    ctx.globalAlpha = 0.25;
    for (let g = 0; g < 6; g++) {
      ctx.beginPath();
      const gy = y + ((g + 0.5) / 6) * plankH;
      ctx.moveTo(0, gy);
      ctx.bezierCurveTo(170, gy + Math.sin(i + g) * 3, 340, gy - Math.cos(i + g) * 3, 512, gy);
      ctx.lineWidth = 1 + (g % 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // Plank seam
    ctx.strokeStyle = "rgba(40,28,18,0.22)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();

    // Staggered vertical end joint
    const jointX = ((i * 197 + 90) % 440) + 36;
    ctx.beginPath();
    ctx.moveTo(jointX, y);
    ctx.lineTo(jointX, y + plankH);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createTileFloorTexture(
  baseHex: string,
  lineHex: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle marble veining
  ctx.strokeStyle = lineHex;
  ctx.globalAlpha = 0.25;
  for (let v = 0; v < 10; v++) {
    ctx.beginPath();
    const sx = (v * 63) % 512;
    ctx.moveTo(sx, 0);
    ctx.quadraticCurveTo(sx + 60, 220, sx - 20, 512);
    ctx.lineWidth = 1.2 + (v % 3) * 0.5;
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // Grid grout lines
  ctx.strokeStyle = lineHex;
  ctx.lineWidth = 2;
  const step = 128;
  for (let i = 0; i <= 512; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createGroundCompassTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const c = size / 2;

  ctx.clearRect(0, 0, size, size);

  // Subtle radial drafting ground disc
  const grad = ctx.createRadialGradient(c, c, 80, c, c, 495);
  grad.addColorStop(0, "rgba(232,226,216,0.5)");
  grad.addColorStop(0.75, "rgba(232,226,216,0.28)");
  grad.addColorStop(1, "rgba(232,226,216,0)");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(c, c, 500, 0, Math.PI * 2);
  ctx.fill();

  // Concentric drafting circles
  ctx.strokeStyle = "rgba(130, 120, 106, 0.36)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(c, c, 420, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = "rgba(130, 120, 106, 0.2)";
  ctx.setLineDash([8, 8]);
  ctx.beginPath();
  ctx.arc(c, c, 452, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // 8 directional lines & labels
  const labels = [
    { text: "NORTH", deg: 0, main: true, color: "#B05E29" },
    { text: "NE", deg: 45, main: false, color: "#4D5550" },
    { text: "EAST", deg: 90, main: true, color: "#343A36" },
    { text: "SE", deg: 135, main: false, color: "#4D5550" },
    { text: "SOUTH", deg: 180, main: true, color: "#343A36" },
    { text: "SW", deg: 225, main: false, color: "#4D5550" },
    { text: "WEST", deg: 270, main: true, color: "#343A36" },
    { text: "NW", deg: 315, main: false, color: "#4D5550" },
  ];

  // North is -Z in Three.js world (top of canvas texture when mapped flat on XZ)
  labels.forEach((lbl) => {
    const rad = ((lbl.deg - 90) * Math.PI) / 180;
    const x1 = c + Math.cos(rad) * 395;
    const y1 = c + Math.sin(rad) * 395;
    const x2 = c + Math.cos(rad) * 432;
    const y2 = c + Math.sin(rad) * 432;

    ctx.strokeStyle = lbl.deg === 0 ? "#B05E29" : "rgba(110,102,90,0.45)";
    ctx.lineWidth = lbl.main ? 3 : 1.8;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    const tx = c + Math.cos(rad) * 468;
    const ty = c + Math.sin(rad) * 468;
    ctx.fillStyle = lbl.color;
    ctx.font = lbl.main ? "700 28px 'IBM Plex Mono', monospace" : "600 20px 'IBM Plex Mono', monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(lbl.text, tx, ty);
  });

  // North triangle marker
  ctx.fillStyle = "#B05E29";
  ctx.beginPath();
  ctx.moveTo(c, c - 442);
  ctx.lineTo(c - 13, c - 420);
  ctx.lineTo(c + 13, c - 420);
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createSoftContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const grad = ctx.createRadialGradient(128, 128, 30, 128, 128, 124);
  grad.addColorStop(0, "rgba(25,22,18,0.28)");
  grad.addColorStop(0.65, "rgba(25,22,18,0.1)");
  grad.addColorStop(1, "rgba(25,22,18,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
