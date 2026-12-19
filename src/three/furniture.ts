import * as THREE from "three";
import { StylePalette } from "./textures";

function makeMat(color: number, roughness = 0.7, metalness = 0.05) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

function addBox(
  group: THREE.Group,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  mat: THREE.Material
) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

/** Composite Bed: frame, mattress, headboard, folded duvet, 2 pillows, nightstands */
export function buildBedGroup(palette: StylePalette): THREE.Group {
  const g = new THREE.Group();
  const wood = makeMat(palette.door, 0.55, 0.05);
  const mattress = makeMat(0xf7f5f0, 0.9, 0.0);
  const duvet = makeMat(palette.accent, 0.85, 0.0);
  const pillow = makeMat(0xffffff, 0.92, 0.0);
  const metal = makeMat(palette.metal, 0.35, 0.65);

  // Frame base
  addBox(g, 1.9, 0.24, 2.05, 0, 0.12, 0, wood);
  // Mattress
  addBox(g, 1.78, 0.22, 1.92, 0, 0.35, 0.02, mattress);
  // Headboard
  addBox(g, 2.05, 0.92, 0.1, 0, 0.46, -0.98, wood);
  // Duvet folded lower 60%
  addBox(g, 1.82, 0.08, 1.15, 0, 0.49, 0.4, duvet);
  // Two pillows
  addBox(g, 0.68, 0.12, 0.38, -0.44, 0.52, -0.68, pillow);
  addBox(g, 0.68, 0.12, 0.38, 0.44, 0.52, -0.68, pillow);
  // Side nightstands + lamps
  addBox(g, 0.42, 0.44, 0.38, -1.25, 0.22, -0.78, wood);
  addBox(g, 0.42, 0.44, 0.38, 1.25, 0.22, -0.78, wood);
  const shadeMat = makeMat(0xfff4de, 0.6, 0.0);
  const lampL = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.22, 12), shadeMat);
  lampL.position.set(-1.25, 0.58, -0.78);
  g.add(lampL);
  const lampR = lampL.clone();
  lampR.position.x = 1.25;
  g.add(lampR);
  const baseL = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.05, 10), metal);
  baseL.position.set(-1.25, 0.465, -0.78);
  g.add(baseL);
  const baseR = baseL.clone();
  baseR.position.x = 1.25;
  g.add(baseR);

  return g;
}

/** Composite Sofa + Coffee Table + Rug */
export function buildSofaSetGroup(palette: StylePalette): THREE.Group {
  const g = new THREE.Group();
  const sofaMat = makeMat(palette.sofa, 0.88, 0.02);
  const cushionMat = makeMat(palette.fabric, 0.9, 0.0);
  const wood = makeMat(palette.door, 0.48, 0.05);
  const glass = new THREE.MeshPhysicalMaterial({
    color: 0xdbe6e6,
    roughness: 0.12,
    metalness: 0.1,
    transparent: true,
    opacity: 0.65,
  });
  const rug = makeMat(palette.fabric, 0.95, 0.0);

  // Subtle woven rug underneath
  addBox(g, 2.8, 0.02, 2.1, 0, 0.01, 0.45, rug);
  // Main sofa deck
  addBox(g, 2.25, 0.24, 0.86, 0, 0.19, -0.22, sofaMat);
  // 3 seat cushions
  for (let i = -1; i <= 1; i++) {
    addBox(g, 0.65, 0.12, 0.72, i * 0.67, 0.36, -0.18, sofaMat);
  }
  // Backrest & arms
  addBox(g, 2.25, 0.62, 0.16, 0, 0.46, -0.58, sofaMat);
  addBox(g, 0.16, 0.48, 0.86, -1.08, 0.35, -0.22, sofaMat);
  addBox(g, 0.16, 0.48, 0.86, 1.08, 0.35, -0.22, sofaMat);
  // Accent pillows
  addBox(g, 0.32, 0.28, 0.12, -0.82, 0.52, -0.42, cushionMat);
  addBox(g, 0.32, 0.28, 0.12, 0.82, 0.52, -0.42, cushionMat);

  // Coffee table
  addBox(g, 1.15, 0.05, 0.64, 0, 0.34, 0.82, glass);
  addBox(g, 0.96, 0.05, 0.48, 0, 0.14, 0.82, wood);
  const legPos = [
    [-0.45, 0.17, 0.58],
    [0.45, 0.17, 0.58],
    [-0.45, 0.17, 1.06],
    [0.45, 0.17, 1.06],
  ];
  legPos.forEach(([lx, ly, lz]) => addBox(g, 0.06, 0.34, 0.06, lx, ly, lz, wood));

  return g;
}

/** Composite Kitchen L-counter with stone top, sink, stove burners */
export function buildKitchenGroup(palette: StylePalette): THREE.Group {
  const g = new THREE.Group();
  const cab = makeMat(palette.wallTop, 0.62, 0.05);
  const stone = makeMat(0xebe8e2, 0.28, 0.08);
  const steel = makeMat(0x8e9396, 0.25, 0.82);
  const glassTop = makeMat(0x1f2224, 0.18, 0.4);

  // Main counter arm
  addBox(g, 2.3, 0.84, 0.65, 0, 0.42, -0.65, cab);
  addBox(g, 2.36, 0.06, 0.7, 0, 0.87, -0.64, stone);
  // Return L arm
  addBox(g, 0.65, 0.84, 1.35, 0.825, 0.42, 0.32, cab);
  addBox(g, 0.7, 0.06, 1.4, 0.825, 0.87, 0.32, stone);
  // Cooktop + 4 burners (facing East on right return)
  addBox(g, 0.5, 0.02, 0.72, 0.825, 0.91, 0.18, glassTop);
  const burnerOffsets = [
    [0.72, 0.02],
    [0.93, 0.02],
    [0.72, 0.34],
    [0.93, 0.34],
  ];
  burnerOffsets.forEach(([bx, bz]) => {
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.065, 0.015, 16), steel);
    ring.position.set(bx, 0.925, bz);
    g.add(ring);
  });
  // Sink basin + faucet
  addBox(g, 0.56, 0.03, 0.42, -0.58, 0.895, -0.64, steel);
  const faucetStem = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.025, 0.24, 10), steel);
  faucetStem.position.set(-0.58, 1.02, -0.84);
  g.add(faucetStem);

  return g;
}

/** Composite Wardrobe */
export function buildWardrobeGroup(palette: StylePalette): THREE.Group {
  const g = new THREE.Group();
  const body = makeMat(palette.door, 0.52, 0.06);
  const doorFace = makeMat(palette.wall, 0.68, 0.04);
  const metal = makeMat(palette.metal, 0.28, 0.85);

  addBox(g, 1.55, 2.0, 0.56, 0, 1.0, 0, body);
  addBox(g, 0.71, 1.84, 0.03, -0.37, 1.0, 0.29, doorFace);
  addBox(g, 0.71, 1.84, 0.03, 0.37, 1.0, 0.29, doorFace);
  // Pull handles
  addBox(g, 0.03, 0.28, 0.04, -0.07, 1.0, 0.32, metal);
  addBox(g, 0.03, 0.28, 0.04, 0.07, 1.0, 0.32, metal);
  return g;
}

/** Composite Dining Table + 4 Chairs */
export function buildDiningTableGroup(palette: StylePalette): THREE.Group {
  const g = new THREE.Group();
  const wood = makeMat(palette.door, 0.45, 0.05);
  const fabric = makeMat(palette.fabric, 0.86, 0.0);

  // Table top + 4 legs
  addBox(g, 1.55, 0.06, 0.96, 0, 0.74, 0, wood);
  [
    [-0.68, -0.38],
    [0.68, -0.38],
    [-0.68, 0.38],
    [0.68, 0.38],
  ].forEach(([lx, lz]) => addBox(g, 0.07, 0.72, 0.07, lx, 0.36, lz, wood));

  // 4 chairs
  const chairPos: Array<[number, number, number]> = [
    [-0.4, -0.66, 0],
    [0.4, -0.66, 0],
    [-0.4, 0.66, Math.PI],
    [0.4, 0.66, Math.PI],
  ];
  chairPos.forEach(([cx, cz, ry]) => {
    const cg = new THREE.Group();
    addBox(cg, 0.42, 0.05, 0.4, 0, 0.44, 0, fabric);
    addBox(cg, 0.42, 0.44, 0.05, 0, 0.66, -0.18, wood);
    addBox(cg, 0.04, 0.44, 0.04, -0.17, 0.22, -0.16, wood);
    addBox(cg, 0.04, 0.44, 0.04, 0.17, 0.22, -0.16, wood);
    addBox(cg, 0.04, 0.44, 0.04, -0.17, 0.22, 0.16, wood);
    addBox(cg, 0.04, 0.44, 0.04, 0.17, 0.22, 0.16, wood);
    cg.position.set(cx, 0, cz);
    cg.rotation.y = ry;
    g.add(cg);
  });

  return g;
}

/** Composite TV Unit */
export function buildTVUnitGroup(palette: StylePalette): THREE.Group {
  const g = new THREE.Group();
  const wood = makeMat(palette.trim, 0.5, 0.1);
  const screen = makeMat(0x1a1e21, 0.16, 0.35);
  const metal = makeMat(palette.metal, 0.3, 0.8);

  addBox(g, 1.85, 0.42, 0.42, 0, 0.21, 0, wood);
  addBox(g, 1.4, 0.8, 0.05, 0, 1.04, -0.12, screen);
  addBox(g, 0.65, 0.07, 0.1, 0, 0.46, 0.04, metal);
  return g;
}

/** Composite Study Desk + Chair + Monitor */
export function buildDeskGroup(palette: StylePalette): THREE.Group {
  const g = new THREE.Group();
  const wood = makeMat(palette.door, 0.5, 0.04);
  const metal = makeMat(palette.metal, 0.32, 0.72);
  const screen = makeMat(0x21262b, 0.22, 0.3);
  const chairMat = makeMat(palette.sofa, 0.85, 0.04);

  addBox(g, 1.35, 0.05, 0.65, 0, 0.72, 0, wood);
  addBox(g, 0.38, 0.7, 0.58, 0.46, 0.35, 0, wood);
  addBox(g, 0.05, 0.7, 0.58, -0.62, 0.35, 0, metal);
  // Monitor
  addBox(g, 0.58, 0.34, 0.03, -0.12, 1.03, -0.18, screen);
  addBox(g, 0.06, 0.14, 0.06, -0.12, 0.81, -0.18, metal);
  // Desk chair
  addBox(g, 0.46, 0.06, 0.44, -0.12, 0.44, 0.55, chairMat);
  addBox(g, 0.44, 0.46, 0.06, -0.12, 0.68, 0.76, chairMat);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.42, 10), metal);
  stem.position.set(-0.12, 0.21, 0.55);
  g.add(stem);

  return g;
}

/** Composite Bathroom Fixtures: Vanity, Toilet, Glass Shower */
export function buildBathroomGroup(palette: StylePalette): THREE.Group {
  const g = new THREE.Group();
  const ceramic = makeMat(0xf7f7f5, 0.22, 0.05);
  const cab = makeMat(palette.wallTop, 0.58, 0.08);
  const metal = makeMat(0xadb3b8, 0.2, 0.85);
  const glass = new THREE.MeshPhysicalMaterial({
    color: 0xdbe8ec,
    roughness: 0.12,
    metalness: 0.05,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });

  // Vanity + basin
  addBox(g, 0.82, 0.72, 0.48, -0.45, 0.36, -0.58, cab);
  addBox(g, 0.86, 0.05, 0.52, -0.45, 0.74, -0.58, ceramic);
  // Toilet
  addBox(g, 0.38, 0.72, 0.2, 0.42, 0.36, -0.68, ceramic);
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.14, 0.38, 14), ceramic);
  bowl.position.set(0.42, 0.19, -0.44);
  g.add(bowl);
  // Glass shower screen
  addBox(g, 0.04, 1.85, 0.9, -0.1, 0.925, 0.45, glass);
  addBox(g, 0.92, 0.06, 0.92, -0.56, 0.03, 0.45, ceramic);
  const showerHead = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.03, 12), metal);
  showerHead.position.set(-0.62, 1.82, 0.45);
  g.add(showerHead);

  return g;
}

/** Composite Pooja / Meditation Altar */
export function buildPoojaGroup(palette: StylePalette): THREE.Group {
  const g = new THREE.Group();
  const wood = makeMat(0x8e5628, 0.45, 0.08);
  const marble = makeMat(0xf8f5ef, 0.25, 0.04);
  const brass = makeMat(0xd4a441, 0.26, 0.9);
  const glow = new THREE.MeshStandardMaterial({
    color: 0xffe4ad,
    emissive: 0xffb347,
    emissiveIntensity: 0.75,
    roughness: 0.4,
  });

  addBox(g, 1.05, 0.28, 0.65, 0, 0.14, 0, marble);
  addBox(g, 0.85, 1.05, 0.08, 0, 0.8, -0.26, wood);
  addBox(g, 0.92, 0.07, 0.56, 0, 1.32, -0.04, wood);
  // Brass lamps
  [-0.25, 0.25].forEach((lx) => {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.07, 0.09, 12), brass);
    base.position.set(lx, 0.325, 0.1);
    g.add(base);
    const flame = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 10), glow);
    flame.position.set(lx, 0.4, 0.1);
    g.add(flame);
  });
  void palette;
  return g;
}

/** Composite Staircase */
export function buildStaircaseGroup(palette: StylePalette, floorHeight: number): THREE.Group {
  const g = new THREE.Group();
  const stepMat = makeMat(palette.door, 0.55, 0.05);
  const railMat = makeMat(palette.metal, 0.3, 0.8);
  const steps = 9;
  const stepH = floorHeight / steps;
  const stepD = 0.24;
  for (let i = 0; i < steps; i++) {
    addBox(g, 1.05, stepH * (i + 1), stepD, 0, (stepH * (i + 1)) / 2, -1.0 + i * stepD, stepMat);
  }
  // Sleek side railing bar
  const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.35, 8), railMat);
  rail.position.set(0.56, floorHeight * 0.56, -0.04);
  rail.rotation.x = Math.atan2(steps * stepD, floorHeight);
  g.add(rail);
  return g;
}

/** Architectural exterior courtyard planter shrub */
export function buildPlanterGroup(palette: StylePalette): THREE.Group {
  const g = new THREE.Group();
  const potMat = makeMat(0xc8bcae, 0.82, 0.02);
  const soilMat = makeMat(0x4a3b2f, 0.96, 0.0);
  const leafMat = makeMat(palette.grassTint, 0.78, 0.0);

  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.24, 0.45, 12), potMat);
  pot.position.y = 0.225;
  pot.castShadow = true;
  pot.receiveShadow = true;
  g.add(pot);

  const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.04, 12), soilMat);
  soil.position.y = 0.44;
  g.add(soil);

  // Layered organic canopy clusters
  const c1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32, 1), leafMat);
  c1.position.set(0, 0.78, 0);
  c1.castShadow = true;
  g.add(c1);

  const c2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.22, 1), leafMat);
  c2.position.set(0.14, 1.05, 0.08);
  c2.castShadow = true;
  g.add(c2);

  return g;
}

/** Composite Refrigerator */
export function buildFridgeGroup(palette: StylePalette): THREE.Group {
  const g = new THREE.Group();
  const steel = makeMat(0xcfd4d7, 0.28, 0.72);
  const trim = makeMat(palette.metal, 0.35, 0.65);
  addBox(g, 0.85, 1.85, 0.76, 0, 0.925, 0, steel);
  // Door seam + handles
  addBox(g, 0.86, 0.03, 0.04, 0, 1.28, 0.39, trim);
  addBox(g, 0.04, 0.42, 0.05, 0.3, 1.52, 0.41, trim);
  addBox(g, 0.04, 0.56, 0.05, 0.3, 0.88, 0.41, trim);
  return g;
}

/** Composite Wall/Floor Mirror */
export function buildMirrorGroup(palette: StylePalette): THREE.Group {
  const g = new THREE.Group();
  const frame = makeMat(palette.door, 0.42, 0.15);
  const glass = new THREE.MeshPhysicalMaterial({
    color: 0xd9eef5,
    roughness: 0.05,
    metalness: 0.92,
    clearcoat: 1.0,
  });
  addBox(g, 0.95, 1.55, 0.08, 0, 0.95, -0.04, frame);
  addBox(g, 0.82, 1.42, 0.05, 0, 0.95, 0.02, glass);
  addBox(g, 0.98, 0.14, 0.24, 0, 0.07, 0.02, frame);
  return g;
}

/** Composite Glass Aquarium on cabinet stand */
export function buildAquariumGroup(palette: StylePalette): THREE.Group {
  const g = new THREE.Group();
  const stand = makeMat(palette.door, 0.5, 0.08);
  const water = new THREE.MeshPhysicalMaterial({
    color: 0x5ab5c9,
    roughness: 0.1,
    metalness: 0.05,
    transparent: true,
    opacity: 0.62,
  });
  const cap = makeMat(palette.trim, 0.4, 0.3);
  const gravel = makeMat(0xc5b89d, 0.95, 0.0);
  addBox(g, 1.15, 0.72, 0.48, 0, 0.36, 0, stand);
  addBox(g, 1.08, 0.08, 0.42, 0, 0.76, 0, gravel);
  addBox(g, 1.1, 0.56, 0.44, 0, 1.08, 0, water);
  addBox(g, 1.14, 0.06, 0.48, 0, 1.38, 0, cap);
  return g;
}

/** Composite Shoe Rack */
export function buildShoeRackGroup(palette: StylePalette): THREE.Group {
  const g = new THREE.Group();
  const wood = makeMat(palette.door, 0.55, 0.06);
  const metal = makeMat(palette.metal, 0.35, 0.65);
  addBox(g, 1.1, 0.05, 0.36, 0, 0.78, 0, wood);
  addBox(g, 1.1, 0.04, 0.34, 0, 0.48, 0, metal);
  addBox(g, 1.1, 0.04, 0.34, 0, 0.2, 0, metal);
  [
    [-0.51, -0.15],
    [0.51, -0.15],
    [-0.51, 0.15],
    [0.51, 0.15],
  ].forEach(([lx, lz]) => addBox(g, 0.05, 0.78, 0.05, lx, 0.39, lz, wood));
  return g;
}

/** Composite Standalone Accent Chair */
export function buildChairGroup(palette: StylePalette): THREE.Group {
  const g = new THREE.Group();
  const fabric = makeMat(palette.sofa, 0.88, 0.02);
  const wood = makeMat(palette.door, 0.5, 0.06);
  addBox(g, 0.56, 0.08, 0.54, 0, 0.42, 0, fabric);
  addBox(g, 0.56, 0.48, 0.08, 0, 0.68, -0.23, fabric);
  addBox(g, 0.07, 0.22, 0.46, -0.26, 0.52, 0, wood);
  addBox(g, 0.07, 0.22, 0.46, 0.26, 0.52, 0, wood);
  [
    [-0.22, -0.2],
    [0.22, -0.2],
    [-0.22, 0.2],
    [0.22, 0.2],
  ].forEach(([lx, lz]) => addBox(g, 0.05, 0.4, 0.05, lx, 0.2, lz, wood));
  return g;
}

/** Composite Side Table + Lamp */
export function buildSideTableGroup(palette: StylePalette): THREE.Group {
  const g = new THREE.Group();
  const wood = makeMat(palette.door, 0.5, 0.08);
  const shade = makeMat(0xfff1d6, 0.65, 0.0);
  const brass = makeMat(palette.metal, 0.25, 0.82);
  addBox(g, 0.56, 0.52, 0.48, 0, 0.26, 0, wood);
  addBox(g, 0.48, 0.14, 0.03, 0, 0.36, 0.245, makeMat(palette.wall, 0.7, 0.02));
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 0.18, 12), brass);
  stem.position.y = 0.61;
  g.add(stem);
  const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.19, 0.26, 14), shade);
  lamp.position.y = 0.8;
  g.add(lamp);
  return g;
}

/** Composite Split AC Wall Unit */
export function buildACUnitGroup(palette: StylePalette): THREE.Group {
  const g = new THREE.Group();
  const body = makeMat(0xf4f4f2, 0.32, 0.12);
  const vent = makeMat(0x2a2f33, 0.45, 0.4);
  // Subtle pedestal pillar indicator so it floats cleanly on wall height
  const back = makeMat(palette.wallTop, 0.75, 0.02);
  addBox(g, 1.05, 0.32, 0.28, 0, 2.0, -0.05, body);
  addBox(g, 0.94, 0.06, 0.04, 0, 1.88, 0.09, vent);
  addBox(g, 0.06, 1.86, 0.06, 0, 0.93, -0.16, back);
  return g;
}

/** Composite Storage Cabinet */
export function buildCabinetGroup(palette: StylePalette): THREE.Group {
  const g = new THREE.Group();
  const body = makeMat(palette.door, 0.52, 0.06);
  const face = makeMat(palette.wall, 0.65, 0.04);
  const metal = makeMat(palette.metal, 0.28, 0.82);
  addBox(g, 1.45, 0.95, 0.52, 0, 0.475, 0, body);
  addBox(g, 0.66, 0.82, 0.03, -0.35, 0.48, 0.27, face);
  addBox(g, 0.66, 0.82, 0.03, 0.35, 0.48, 0.27, face);
  addBox(g, 0.04, 0.18, 0.04, -0.08, 0.52, 0.3, metal);
  addBox(g, 0.04, 0.18, 0.04, 0.08, 0.52, 0.3, metal);
  return g;
}

/** Composite Stove Counter Unit */
export function buildStoveGroup(palette: StylePalette): THREE.Group {
  const g = new THREE.Group();
  const cab = makeMat(palette.wallTop, 0.6, 0.05);
  const stone = makeMat(0xebe8e2, 0.26, 0.08);
  const hob = makeMat(0x1f2224, 0.18, 0.42);
  const steel = makeMat(0x8e9396, 0.25, 0.82);
  addBox(g, 1.35, 0.84, 0.68, 0, 0.42, 0, cab);
  addBox(g, 1.4, 0.06, 0.72, 0, 0.87, 0, stone);
  addBox(g, 0.84, 0.03, 0.52, 0, 0.91, 0, hob);
  [
    [-0.22, -0.12],
    [0.22, -0.12],
    [-0.22, 0.12],
    [0.22, 0.12],
  ].forEach(([bx, bz]) => {
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.07, 0.02, 16), steel);
    ring.position.set(bx, 0.935, bz);
    g.add(ring);
  });
  return g;
}

/** Composite Sink Counter Unit */
export function buildSinkGroup(palette: StylePalette): THREE.Group {
  const g = new THREE.Group();
  const cab = makeMat(palette.wallTop, 0.6, 0.05);
  const stone = makeMat(0xf4f2ee, 0.24, 0.06);
  const steel = makeMat(0x9ca2a6, 0.22, 0.85);
  addBox(g, 1.15, 0.82, 0.62, 0, 0.41, 0, cab);
  addBox(g, 1.2, 0.06, 0.66, 0, 0.85, 0, stone);
  addBox(g, 0.62, 0.04, 0.44, 0, 0.885, 0, steel);
  const faucet = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 0.26, 10), steel);
  faucet.position.set(0, 1.01, -0.2);
  g.add(faucet);
  return g;
}

/** Composite Brass Lamp Pair */
export function buildBrassLampsGroup(): THREE.Group {
  const g = new THREE.Group();
  const brass = makeMat(0xd4a441, 0.22, 0.9);
  const glow = new THREE.MeshStandardMaterial({
    color: 0xffe4ad,
    emissive: 0xffb347,
    emissiveIntensity: 0.85,
    roughness: 0.4,
  });
  [-0.22, 0.22].forEach((lx) => {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 0.06, 14), brass);
    base.position.set(lx, 0.03, 0);
    g.add(base);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, 0.62, 12), brass);
    stem.position.set(lx, 0.36, 0);
    g.add(stem);
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.05, 0.07, 14), brass);
    bowl.position.set(lx, 0.69, 0);
    g.add(bowl);
    const flame = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 10), glow);
    flame.position.set(lx, 0.76, 0);
    g.add(flame);
  });
  return g;
}

/** Universal item -> 3D Group dispatcher for individual Room 3D viewer */
export function buildRoomItemGroup(itemName: string, palette: StylePalette): THREE.Group {
  const k = itemName.toLowerCase();
  if (k.includes("bed")) return buildBedGroup(palette);
  if (k.includes("sofa")) return buildSofaSetGroup(palette);
  if (k.includes("wardrobe") || k.includes("almirah") || k.includes("cupboard")) {
    return buildWardrobeGroup(palette);
  }
  if (k.includes("tv")) return buildTVUnitGroup(palette);
  if (k.includes("desk")) return buildDeskGroup(palette);
  if (k.includes("table") && k.includes("side")) return buildSideTableGroup(palette);
  if (k.includes("table")) return buildDiningTableGroup(palette);
  if (k.includes("chair")) return buildChairGroup(palette);
  if (k.includes("fridge") || k.includes("refrigerator")) return buildFridgeGroup(palette);
  if (k.includes("mirror")) return buildMirrorGroup(palette);
  if (k.includes("aquarium") || k.includes("water") || k.includes("fountain")) {
    return buildAquariumGroup(palette);
  }
  if (k.includes("shoe")) return buildShoeRackGroup(palette);
  if (k.includes("ac") || k.includes("air condition")) return buildACUnitGroup(palette);
  if (k.includes("pooja") || k.includes("altar") || k.includes("temple")) {
    return buildPoojaGroup(palette);
  }
  if (k.includes("lamp") || k.includes("diya")) return buildBrassLampsGroup();
  if (k.includes("stove") || k.includes("cooktop") || k.includes("oven")) {
    return buildStoveGroup(palette);
  }
  if (k.includes("sink") || k.includes("basin")) return buildSinkGroup(palette);
  if (k.includes("cabinet") || k.includes("storage") || k.includes("shelf")) {
    return buildCabinetGroup(palette);
  }
  return buildCabinetGroup(palette);
}

