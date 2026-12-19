import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { ChevronDown, ChevronUp, Compass, Tag, X } from "lucide-react";
import { TranslationPack } from "../i18n";
import {
  CameraPreset,
  Direction,
  RoomFurniturePlacement,
  RoomSlotItem,
  StylePreference,
} from "../types";
import { buildPlanterGroup, buildRoomItemGroup } from "../three/furniture";
import {
  STYLE_PALETTES,
  createGroundCompassTexture,
  createSoftContactShadowTexture,
  createTileFloorTexture,
  createWoodFloorTexture,
} from "../three/textures";

interface RoomInterior3DViewerProps {
  t: TranslationPack;
  roomSlot: RoomSlotItem;
  roomDirection: Direction;
  style: StylePreference;
  placements: RoomFurniturePlacement[];
  isAiGenerated: boolean;
  roomPhotoUrl?: string | null;
}

interface ProjectedItemLabel {
  id: string;
  item: string;
  zone: string;
  status: "ideal" | "neutral" | "attention";
  x: number;
  y: number;
  visible: boolean;
}

const _vec3 = new THREE.Vector3();
const _targetPos = new THREE.Vector3();
const _targetLook = new THREE.Vector3();

function disposeHierarchy(obj: THREE.Object3D) {
  obj.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.geometry) mesh.geometry.dispose();
    if (mesh.material) {
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      mats.forEach((m) => {
        const std = m as THREE.MeshStandardMaterial;
        if (std.map) std.map.dispose();
        m.dispose();
      });
    }
  });
}

function getRoomCameraGoal(
  preset: CameraPreset,
  spanX: number,
  spanZ: number
): { pos: [number, number, number]; target: [number, number, number] } {
  const m = Math.max(spanX, spanZ);
  switch (preset) {
    case "top":
      return { pos: [0.01, m * 1.55, 0.1], target: [0, 0.5, 0] };
    case "front":
      return { pos: [0, m * 0.42, m * 1.45], target: [0, 0.85, 0] };
    case "side":
      return { pos: [m * 1.45, m * 0.46, 0], target: [0, 0.85, 0] };
    case "iso":
    default:
      return { pos: [m * 0.96, m * 0.88, m * 1.08], target: [0, 0.65, 0] };
  }
}

export function RoomInterior3DViewer({
  t,
  roomSlot,
  roomDirection,
  style,
  placements,
  isAiGenerated,
  roomPhotoUrl,
}: RoomInterior3DViewerProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglError, setWebglError] = useState(false);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>("iso");
  const [dockOpen, setDockOpen] = useState(true);
  const [wallHeightScale, setWallHeightScale] = useState(0.68);
  const [showZones, setShowZones] = useState(true);
  const [showLabels, setShowLabels] = useState(true);
  const [selectedItem, setSelectedItem] = useState<string | null>(null);
  const [labels, setLabels] = useState<ProjectedItemLabel[]>([]);

  const selectedPlacement = useMemo(
    () => placements.find((p) => p.item === selectedItem) || null,
    [placements, selectedItem]
  );

  // Room interior dimensions nicely scaled per room type
  const roomDims = useMemo(() => {
    switch (roomSlot.roomType) {
      case "hall":
        return { w: 10.5, d: 8.8 };
      case "master_bedroom":
        return { w: 9.2, d: 8.2 };
      case "kitchen":
        return { w: 7.8, d: 7.2 };
      case "pooja":
        return { w: 6.2, d: 6.2 };
      case "bathroom":
        return { w: 6.5, d: 6.2 };
      default:
        return { w: 8.4, d: 7.6 };
    }
  }, [roomSlot.roomType]);

  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const modelGroupRef = useRef<THREE.Group | null>(null);
  const wallMeshesRef = useRef<THREE.Mesh[]>([]);
  const pickersRef = useRef<THREE.Object3D[]>([]);
  const anchorsRef = useRef<
    Array<{ id: string; item: string; zone: string; status: "ideal" | "neutral" | "attention"; pos: THREE.Vector3 }>
  >([]);
  const requestRenderRef = useRef<() => void>(() => {});
  const animRef = useRef({
    wallScale: 0.68,
    currentWallScale: 0.68,
    cameraActive: false,
    showLabels: true,
  });

  useEffect(() => {
    animRef.current.wallScale = wallHeightScale;
    requestRenderRef.current();
  }, [wallHeightScale]);

  useEffect(() => {
    animRef.current.showLabels = showLabels;
    if (!showLabels) setLabels([]);
    else requestRenderRef.current();
  }, [showLabels]);

  useEffect(() => {
    const goal = getRoomCameraGoal(cameraPreset, roomDims.w, roomDims.d);
    _targetPos.set(...goal.pos);
    _targetLook.set(...goal.target);
    animRef.current.cameraActive = true;
    requestRenderRef.current();
  }, [cameraPreset, roomDims.w, roomDims.d]);

  // Mount Three.js renderer ONCE
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const glProbe = document.createElement("canvas").getContext("webgl2");
    if (!glProbe) {
      setWebglError(true);
      return;
    }
    const ext = glProbe.getExtension("WEBGL_debug_renderer_info");
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : glProbe.RENDERER;
    const gpuStr = String(glProbe.getParameter(param));
    glProbe.getExtension("WEBGL_lose_context")?.loseContext();
    const isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpuStr);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: "high-performance",
      });
    } catch {
      setWebglError(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth || 800, container.clientHeight || 600);
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xefece6);
    scene.fog = new THREE.Fog(0xefece6, 32, 74);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(
      40,
      (container.clientWidth || 800) / Math.max(1, container.clientHeight || 600),
      0.2,
      120
    );
    camera.position.set(10, 9, 11);
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.minDistance = 4.5;
    controls.maxDistance = 32;
    controls.maxPolarAngle = Math.PI * 0.48;
    controls.target.set(0, 0.65, 0);
    controlsRef.current = controls;

    scene.add(new THREE.HemisphereLight(0xf6f8fc, 0xcac1b3, 1.0));
    const keyLight = new THREE.DirectionalLight(0xfff1dc, 1.65);
    keyLight.position.set(10, 18, 12);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(2048, 2048);
      keyLight.shadow.camera.left = -10;
      keyLight.shadow.camera.right = 10;
      keyLight.shadow.camera.top = 10;
      keyLight.shadow.camera.bottom = -10;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xd7e3f2, 0.52);
    rimLight.position.set(-12, 9, -10);
    scene.add(rimLight);

    const groundGeo = new THREE.PlaneGeometry(90, 90);
    const groundMat = new THREE.MeshStandardMaterial({ color: 0xe9e5dd, roughness: 0.95 });
    const groundMesh = new THREE.Mesh(groundGeo, groundMat);
    groundMesh.rotation.x = -Math.PI / 2;
    groundMesh.position.y = -0.22;
    groundMesh.receiveShadow = true;
    scene.add(groundMesh);

    const modelGroup = new THREE.Group();
    scene.add(modelGroup);
    modelGroupRef.current = modelGroup;

    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let disposed = false;
    let lastTime = performance.now();

    function projectLabels() {
      if (!animRef.current.showLabels || !container || !cameraRef.current) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (!w || !h) return;
      const out: ProjectedItemLabel[] = [];
      anchorsRef.current.forEach((anc) => {
        _vec3.copy(anc.pos);
        _vec3.project(cameraRef.current!);
        const visible =
          _vec3.z > -1 && _vec3.z < 1 && _vec3.x >= -1.04 && _vec3.x <= 1.04 && _vec3.y >= -1.04 && _vec3.y <= 1.04;
        out.push({
          id: anc.id,
          item: anc.item,
          zone: anc.zone,
          status: anc.status,
          x: ((_vec3.x + 1) / 2) * w,
          y: ((-_vec3.y + 1) / 2) * h,
          visible,
        });
      });
      setLabels(out);
    }

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || !gl.fenceSync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function stepAndRender() {
      if (disposed) return;
      renderDirty = false;
      const now = performance.now();
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      let needsMore = false;
      const s = animRef.current;

      const nextWall = THREE.MathUtils.damp(s.currentWallScale, s.wallScale, 10, dt);
      if (Math.abs(nextWall - s.wallScale) > 0.01) needsMore = true;
      s.currentWallScale = Math.abs(nextWall - s.wallScale) <= 0.01 ? s.wallScale : nextWall;
      wallMeshesRef.current.forEach((wm) => {
        const fullH = (wm.userData.fullHeight as number) || 2.8;
        const scaledH = Math.max(0.32, fullH * s.currentWallScale);
        wm.scale.y = scaledH / fullH;
        wm.position.y = scaledH / 2;
      });

      if (s.cameraActive) {
        camera.position.x = THREE.MathUtils.damp(camera.position.x, _targetPos.x, 7, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _targetPos.y, 7, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _targetPos.z, 7, dt);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, _targetLook.x, 7, dt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, _targetLook.y, 7, dt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, _targetLook.z, 7, dt);
        if (camera.position.distanceTo(_targetPos) > 0.08 || controls.target.distanceTo(_targetLook) > 0.05) {
          needsMore = true;
        } else {
          s.cameraActive = false;
        }
      }

      controls.update();
      renderer.render(scene, camera);
      projectLabels();

      const done = () => {
        renderBusy = false;
        if (!disposed && (renderDirty || needsMore)) requestRender();
      };
      if (isSoftwareGl) afterDraw(done);
      else done();
    }

    function requestRender() {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(stepAndRender);
    }

    requestRenderRef.current = requestRender;
    controls.addEventListener("start", () => {
      animRef.current.cameraActive = false;
    });
    controls.addEventListener("change", () => requestRender());

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downPos = { x: 0, y: 0 };
    const onPointerDown = (e: PointerEvent) => {
      downPos = { x: e.clientX, y: e.clientY };
    };
    const onPointerUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y) > 6) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(pickersRef.current, true);
      if (hits.length > 0) {
        let obj: THREE.Object3D | null = hits[0].object;
        while (obj && !obj.userData.itemName) obj = obj.parent;
        setSelectedItem(obj?.userData.itemName || null);
      } else {
        setSelectedItem(null);
      }
    };
    renderer.domElement.addEventListener("pointerdown", onPointerDown);
    renderer.domElement.addEventListener("pointerup", onPointerUp);

    const resizeObserver = new ResizeObserver(() => {
      if (!container || disposed) return;
      const w = container.clientWidth || 800;
      const h = Math.max(1, container.clientHeight || 600);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    });
    resizeObserver.observe(container);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError(true);
    };
    const onContextRestored = () => {
      setWebglError(false);
      requestRender();
    };
    renderer.domElement.addEventListener("webglcontextlost", onContextLost);
    renderer.domElement.addEventListener("webglcontextrestored", onContextRestored);

    if (!isSoftwareGl) renderer.compile(scene, camera);
    requestRender();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener("pointerdown", onPointerDown);
      renderer.domElement.removeEventListener("pointerup", onPointerUp);
      renderer.domElement.removeEventListener("webglcontextlost", onContextLost);
      renderer.domElement.removeEventListener("webglcontextrestored", onContextRestored);
      controls.dispose();
      envTex.dispose();
      if (modelGroupRef.current) disposeHierarchy(modelGroupRef.current);
      groundGeo.dispose();
      groundMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) container.removeChild(renderer.domElement);
    };
  }, []);

  // Build individual room + Vastu-positioned composite furniture
  useEffect(() => {
    const group = modelGroupRef.current;
    const renderer = rendererRef.current;
    if (!group || !renderer) return;

    while (group.children.length > 0) {
      const child = group.children[0];
      disposeHierarchy(child);
      group.remove(child);
    }
    wallMeshesRef.current = [];
    pickersRef.current = [];
    anchorsRef.current = [];

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const palette = STYLE_PALETTES[style];
    const isWood =
      roomSlot.roomType === "bedroom" ||
      roomSlot.roomType === "master_bedroom" ||
      roomSlot.roomType === "study" ||
      roomSlot.roomType === "office";

    const floorTex = isWood
      ? createWoodFloorTexture(palette.floorWood, palette.floorWoodGrain, maxAniso)
      : createTileFloorTexture(palette.floorStone, palette.floorStoneLine, maxAniso);
    const compassTex = createGroundCompassTexture(maxAniso);
    const shadowTex = createSoftContactShadowTexture();

    const { w: spanX, d: spanZ } = roomDims;
    const wallH = 2.8;
    const wallT = 0.22;

    // Ground compass ring
    const cRadius = Math.max(spanX, spanZ) * 1.48;
    const compassPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(cRadius * 2, cRadius * 2),
      new THREE.MeshBasicMaterial({
        map: compassTex,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    );
    compassPlane.rotation.x = -Math.PI / 2;
    compassPlane.position.y = -0.18;
    group.add(compassPlane);

    // Contact shadow
    const contact = new THREE.Mesh(
      new THREE.PlaneGeometry(spanX * 1.38, spanZ * 1.38),
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.55,
      })
    );
    contact.rotation.x = -Math.PI / 2;
    contact.position.y = -0.19;
    group.add(contact);

    // Base plinth
    const plinth = new THREE.Mesh(
      new THREE.BoxGeometry(spanX + 0.85, 0.26, spanZ + 0.85),
      new THREE.MeshStandardMaterial({ color: palette.exteriorBase, roughness: 0.88 })
    );
    plinth.position.y = -0.13;
    plinth.receiveShadow = true;
    plinth.castShadow = true;
    group.add(plinth);

    // Interior floor surface
    const floorMesh = new THREE.Mesh(
      new THREE.BoxGeometry(spanX, 0.06, spanZ),
      new THREE.MeshStandardMaterial({
        map: floorTex,
        roughness: isWood ? 0.6 : 0.36,
        metalness: 0.05,
      })
    );
    floorMesh.position.y = 0.03;
    floorMesh.receiveShadow = true;
    group.add(floorMesh);

    // Subtle 3x3 Vastu quadrant lines on floor when Zones toggled on
    if (showZones) {
      const lineMat = new THREE.MeshBasicMaterial({
        color: 0xb05e29,
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
      });
      [-spanX / 6, spanX / 6].forEach((lx) => {
        const lm = new THREE.Mesh(new THREE.PlaneGeometry(0.035, spanZ - 0.1), lineMat);
        lm.rotation.x = -Math.PI / 2;
        lm.position.set(lx, 0.066, 0);
        group.add(lm);
      });
      [-spanZ / 6, spanZ / 6].forEach((lz) => {
        const lm = new THREE.Mesh(new THREE.PlaneGeometry(spanX - 0.1, 0.035), lineMat);
        lm.rotation.x = -Math.PI / 2;
        lm.position.set(0, 0.066, lz);
        group.add(lm);
      });
      // Soft green tint on NE sacred corner
      const nePatch = new THREE.Mesh(
        new THREE.PlaneGeometry(spanX / 3, spanZ / 3),
        new THREE.MeshBasicMaterial({
          color: 0x2e8b8b,
          transparent: true,
          opacity: 0.07,
          depthWrite: false,
        })
      );
      nePatch.rotation.x = -Math.PI / 2;
      nePatch.position.set(spanX / 3, 0.062, -spanZ / 3);
      group.add(nePatch);
      // Soft earth tint on SW heavy corner
      const swPatch = new THREE.Mesh(
        new THREE.PlaneGeometry(spanX / 3, spanZ / 3),
        new THREE.MeshBasicMaterial({
          color: 0x7e644d,
          transparent: true,
          opacity: 0.08,
          depthWrite: false,
        })
      );
      swPatch.rotation.x = -Math.PI / 2;
      swPatch.position.set(-spanX / 3, 0.062, spanZ / 3);
      group.add(swPatch);
    }

    // Perimeter cutaway walls
    const wallMat = new THREE.MeshStandardMaterial({ color: palette.wall, roughness: 0.82 });
    const wallCapMat = new THREE.MeshStandardMaterial({ color: palette.wallTop, roughness: 0.55, metalness: 0.1 });
    const addWall = (w: number, d: number, x: number, z: number) => {
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(w, wallH, d),
        [wallMat, wallMat, wallCapMat, wallMat, wallMat, wallMat]
      );
      m.userData.fullHeight = wallH;
      const scaledH = Math.max(0.32, wallH * animRef.current.currentWallScale);
      m.scale.y = scaledH / wallH;
      m.position.set(x, scaledH / 2, z);
      m.castShadow = true;
      m.receiveShadow = true;
      group.add(m);
      wallMeshesRef.current.push(m);
    };

    addWall(spanX + wallT, wallT, 0, -spanZ / 2); // North
    addWall(spanX + wallT, wallT, 0, spanZ / 2); // South
    addWall(wallT, spanZ + wallT, spanX / 2, 0); // East
    addWall(wallT, spanZ + wallT, -spanX / 2, 0); // West

    // East wall morning sunlight window accent
    const winGlass = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 1.15, 2.2),
      new THREE.MeshPhysicalMaterial({
        color: 0xaed4e6,
        roughness: 0.08,
        transparent: true,
        opacity: 0.58,
      })
    );
    winGlass.position.set(spanX / 2, 1.45, -spanZ * 0.15);
    group.add(winGlass);

    // Subtle interior door frame on North wall
    const doorFrame = new THREE.Mesh(
      new THREE.BoxGeometry(1.35, 2.1, 0.28),
      new THREE.MeshStandardMaterial({ color: palette.door, roughness: 0.5 })
    );
    doorFrame.position.set(-spanX * 0.18, 1.05, -spanZ / 2);
    group.add(doorFrame);

    // Decorative corner plant
    const plant = buildPlanterGroup(palette);
    plant.scale.setScalar(0.72);
    plant.position.set(spanX / 2 - 0.55, 0.06, -spanZ / 2 + 0.55);
    group.add(plant);

    const statusTint: Record<"ideal" | "neutral" | "attention", number> = {
      ideal: 0x2d6a4f,
      neutral: 0xa46218,
      attention: 0xa43030,
    };

    // Place every selected room item at its exact Vastu coordinates & facing angle
    placements.forEach((pl) => {
      const fx = -spanX / 2 + Math.max(0.12, Math.min(0.88, pl.x)) * spanX;
      const fz = -spanZ / 2 + Math.max(0.12, Math.min(0.88, pl.z)) * spanZ;
      const itemGroup = buildRoomItemGroup(pl.item, palette);
      itemGroup.position.set(fx, 0.06, fz);
      itemGroup.rotation.y = (pl.rotationDeg * Math.PI) / 180;
      itemGroup.userData.itemName = pl.item;
      itemGroup.traverse((c) => {
        c.userData.itemName = pl.item;
      });
      group.add(itemGroup);
      pickersRef.current.push(itemGroup);

      // Floor status ring beneath each placed item
      const isSel = selectedItem === pl.item;
      if (showZones || isSel) {
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(0.75, isSel ? 0.96 : 0.85, 28),
          new THREE.MeshBasicMaterial({
            color: isSel ? 0xb05e29 : statusTint[pl.status],
            side: THREE.DoubleSide,
            transparent: true,
            opacity: isSel ? 0.72 : 0.35,
            depthWrite: false,
          })
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(fx, 0.072, fz);
        group.add(ring);
      }

      anchorsRef.current.push({
        id: `${pl.item}-${pl.x}-${pl.z}`,
        item: pl.item,
        zone: pl.directionZone,
        status: pl.status,
        pos: new THREE.Vector3(fx, 1.55, fz),
      });
    });

    requestRenderRef.current();
  }, [roomSlot.roomType, roomDims, style, placements, showZones, selectedItem]);

  if (webglError) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-canvas p-8 text-center">
        <div>
          <Compass className="w-10 h-10 text-accent mx-auto mb-3" />
          <p className="text-sm font-medium text-ink">{t.viewer.webglFallback}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#EFECE6]">
      <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

      {/* Projected 2D labels for each furniture item */}
      {showLabels && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          {labels.map(
            (lbl) =>
              lbl.visible && (
                <button
                  key={lbl.id}
                  type="button"
                  onClick={() => setSelectedItem(lbl.item)}
                  className={`pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 px-2 py-0.5 rounded text-[10px] font-medium whitespace-nowrap cursor-pointer border transition-colors ${
                    selectedItem === lbl.item
                      ? "bg-accent text-white border-accent shadow-sm"
                      : "bg-surface/94 text-ink border-line shadow-[0_2px_6px_rgba(0,0,0,0.08)]"
                  }`}
                  style={{ left: `${lbl.x}px`, top: `${lbl.y}px` }}
                >
                  <span>{lbl.item}</span>
                  <span className="ml-1 font-mono opacity-65">{lbl.zone}</span>
                </button>
              )
          )}
        </div>
      )}

      {/* Subtle Room Header Readout */}
      <div className="pointer-events-none absolute top-16 left-4 flex items-center gap-2 text-xs">
        <span className="bg-surface/94 border border-line rounded-lg px-3 py-1.5 shadow-[0_2px_10px_rgba(0,0,0,0.05)] text-ink font-medium">
          {roomSlot.label}
          <span className="mx-1.5 text-line">·</span>
          <span className="text-ink-muted">{t.directions[roomDirection]}</span>
          <span className="mx-1.5 text-line">·</span>
          <span className="text-accent">
            {isAiGenerated ? "AI Vastu Placement" : "Live Vastu Placement"}
          </span>
        </span>
      </div>

      {/* Reference uploaded room photo thumbnail in corner when available */}
      {roomPhotoUrl && (
        <div className="hidden sm:block absolute bottom-24 right-4 z-20 bg-surface border border-line rounded-xl p-1.5 shadow-[0_8px_22px_rgba(29,33,30,0.12)] w-28">
          <img
            src={roomPhotoUrl}
            alt={roomSlot.label}
            className="w-full h-18 object-cover rounded-lg"
            referrerPolicy="no-referrer"
          />
          <p className="text-[10px] text-ink-muted text-center mt-1 truncate">
            Uploaded Photo
          </p>
        </div>
      )}

      {/* Selected furniture item inspector card */}
      {selectedPlacement && (
        <div className="absolute bottom-24 left-4 z-20 w-[268px] bg-surface border border-line rounded-xl shadow-[0_10px_28px_rgba(29,33,30,0.12)] p-3.5 text-xs">
          <div className="flex items-start justify-between gap-2 mb-1">
            <div>
              <h3 className="text-sm font-semibold text-ink">{selectedPlacement.item}</h3>
              <p className="text-[11px] font-mono text-ink-muted mt-0.5">
                {t.directions[selectedPlacement.direction]} ({selectedPlacement.directionZone})
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSelectedItem(null)}
              className="text-ink-muted hover:text-ink cursor-pointer"
              aria-label="Close"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <p
            className="text-[11px] font-semibold mb-1.5"
            style={{
              color:
                selectedPlacement.status === "ideal"
                  ? "#2D6A4F"
                  : selectedPlacement.status === "attention"
                    ? "#A43030"
                    : "#A46218",
            }}
          >
            {selectedPlacement.status === "ideal"
              ? t.viewer.ideal
              : selectedPlacement.status === "attention"
                ? t.viewer.attention
                : t.viewer.neutral}
          </p>
          <p className="text-xs text-ink-muted leading-relaxed">{selectedPlacement.note}</p>
        </div>
      )}

      {/* Collapsible Bottom Control Dock */}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center max-w-[94vw]">
        <button
          type="button"
          onClick={() => setDockOpen((p) => !p)}
          className="mb-1.5 inline-flex items-center gap-1 px-3 py-1 rounded-t-lg rounded-b-sm bg-surface/95 border border-line text-[11px] font-medium text-ink-muted hover:text-ink shadow-[0_2px_8px_rgba(0,0,0,0.06)] whitespace-nowrap cursor-pointer"
        >
          {dockOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
          {dockOpen ? t.viewer.hideControls : t.viewer.showControls}
        </button>

        {dockOpen && (
          <div className="bg-surface/95 border border-line rounded-xl shadow-[0_10px_28px_rgba(29,33,30,0.1)] px-3 py-2 flex flex-wrap items-center justify-center gap-3 text-xs">
            <div className="flex items-center gap-1 bg-surface-muted p-0.5 rounded-lg">
              {(["iso", "top", "front", "side"] as CameraPreset[]).map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setCameraPreset(preset)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-medium whitespace-nowrap cursor-pointer ${
                    cameraPreset === preset
                      ? "bg-white text-ink shadow-xs"
                      : "text-ink-muted hover:text-ink"
                  }`}
                >
                  {t.viewer[preset]}
                </button>
              ))}
            </div>

            <div className="hidden sm:block w-px h-5 bg-line" />

            <label className="flex items-center gap-2 text-[11px] text-ink-muted whitespace-nowrap">
              <span>{t.viewer.walls}</span>
              <input
                type="range"
                min={0.18}
                max={1.0}
                step={0.02}
                value={wallHeightScale}
                onChange={(e) => setWallHeightScale(Number(e.target.value))}
                className="w-20 accent-[#B05E29] cursor-pointer"
              />
            </label>

            <button
              type="button"
              onClick={() => setShowZones((p) => !p)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-medium whitespace-nowrap cursor-pointer ${
                showZones
                  ? "bg-ideal-soft border-ideal/30 text-ideal"
                  : "bg-white border-line text-ink-muted hover:text-ink"
              }`}
            >
              <Compass className="w-3.5 h-3.5" />
              {t.viewer.zones}
            </button>

            <button
              type="button"
              onClick={() => setShowLabels((p) => !p)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-medium whitespace-nowrap cursor-pointer ${
                showLabels
                  ? "bg-surface-muted border-line text-ink"
                  : "bg-white border-line text-ink-muted hover:text-ink"
              }`}
            >
              <Tag className="w-3.5 h-3.5" />
              {t.viewer.labels}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
