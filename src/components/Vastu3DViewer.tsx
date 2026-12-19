import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import {
  ChevronDown,
  ChevronUp,
  Compass,
  Layers,
  Tag,
  X,
} from "lucide-react";
import { TranslationPack } from "../i18n";
import {
  CameraPreset,
  Direction,
  FloorPlanRoom,
  VastuFormConfig,
} from "../types";
import {
  buildBathroomGroup,
  buildBedGroup,
  buildDeskGroup,
  buildDiningTableGroup,
  buildKitchenGroup,
  buildPlanterGroup,
  buildPoojaGroup,
  buildSofaSetGroup,
  buildStaircaseGroup,
  buildTVUnitGroup,
  buildWardrobeGroup,
} from "../three/furniture";
import {
  STYLE_PALETTES,
  createGroundCompassTexture,
  createSoftContactShadowTexture,
  createTileFloorTexture,
  createWoodFloorTexture,
} from "../three/textures";
import { isDoubleFloorConfig } from "../vastuLayout";

interface Vastu3DViewerProps {
  t: TranslationPack;
  config: VastuFormConfig;
  rooms: FloorPlanRoom[];
  isAiLayout: boolean;
  cameraPreset: CameraPreset;
  onCameraPresetChange: (preset: CameraPreset) => void;
  exploded: boolean;
  onExplodedChange: (exploded: boolean) => void;
  selectedRoomId: string | null;
  onSelectRoom: (roomId: string | null) => void;
  onOpenRoom3D?: (room: FloorPlanRoom) => void;
  topOffsetClass?: string;
}

interface ProjectedLabel {
  id: string;
  name: string;
  zone: string;
  x: number;
  y: number;
  visible: boolean;
  status: "ideal" | "neutral" | "attention";
}

// Reusable math helpers outside render loop
const _vec3 = new THREE.Vector3();
const _targetPos = new THREE.Vector3();
const _targetLook = new THREE.Vector3();

function disposeHierarchy(obj: THREE.Object3D) {
  obj.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.geometry) {
      mesh.geometry.dispose();
    }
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

function getCameraGoal(
  preset: CameraPreset,
  spanX: number,
  spanZ: number,
  doubleFloor: boolean,
  exploded: boolean
): { pos: [number, number, number]; target: [number, number, number] } {
  const maxSpan = Math.max(spanX, spanZ);
  const centerY = doubleFloor ? (exploded ? 4.2 : 2.6) : 1.1;
  switch (preset) {
    case "top":
      return {
        pos: [0.01, maxSpan * 1.65 + (doubleFloor && exploded ? 4 : 0), 0.1],
        target: [0, centerY * 0.6, 0],
      };
    case "front":
      return {
        pos: [0, maxSpan * 0.42 + centerY, maxSpan * 1.48],
        target: [0, centerY, 0],
      };
    case "side":
      return {
        pos: [maxSpan * 1.48, maxSpan * 0.48 + centerY, 0],
        target: [0, centerY, 0],
      };
    case "iso":
    default:
      return {
        pos: [maxSpan * 1.05, maxSpan * 0.92 + (doubleFloor ? 2.6 : 0), maxSpan * 1.18],
        target: [0, centerY * 0.85, 0],
      };
  }
}

function directionToWallPoint(
  dir: Direction,
  halfX: number,
  halfZ: number
): { x: number; z: number; ry: number } {
  switch (dir) {
    case "North":
      return { x: 0, z: -halfZ, ry: 0 };
    case "North-East":
      return { x: halfX * 0.58, z: -halfZ, ry: 0 };
    case "East":
      return { x: halfX, z: 0, ry: -Math.PI / 2 };
    case "South-East":
      return { x: halfX, z: halfZ * 0.58, ry: -Math.PI / 2 };
    case "South":
      return { x: 0, z: halfZ, ry: Math.PI };
    case "South-West":
      return { x: -halfX * 0.58, z: halfZ, ry: Math.PI };
    case "West":
      return { x: -halfX, z: 0, ry: Math.PI / 2 };
    case "North-West":
      return { x: -halfX, z: -halfZ * 0.58, ry: Math.PI / 2 };
  }
}

export function Vastu3DViewer({
  t,
  config,
  rooms,
  isAiLayout,
  cameraPreset,
  onCameraPresetChange,
  exploded,
  onExplodedChange,
  selectedRoomId,
  onSelectRoom,
  onOpenRoom3D,
  topOffsetClass = "top-4",
}: Vastu3DViewerProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglError, setWebglError] = useState(false);
  const [dockOpen, setDockOpen] = useState(true);
  const [wallHeightScale, setWallHeightScale] = useState(0.72);
  const [showZones, setShowZones] = useState(true);
  const [showLabels, setShowLabels] = useState(true);
  const [labels, setLabels] = useState<ProjectedLabel[]>([]);

  const doubleFloor = useMemo(() => isDoubleFloorConfig(config), [config]);
  const selectedRoom = useMemo(
    () => rooms.find((r) => r.id === selectedRoomId) || null,
    [rooms, selectedRoomId]
  );

  // Refs for persistent Three.js objects so React state never recreates WebGL
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const modelGroupRef = useRef<THREE.Group | null>(null);
  const floorGroupsRef = useRef<Map<number, THREE.Group>>(new Map());
  const wallMeshesRef = useRef<THREE.Mesh[]>([]);
  const roomPickersRef = useRef<THREE.Mesh[]>([]);
  const labelAnchorsRef = useRef<
    Array<{ id: string; name: string; zone: string; status: "ideal" | "neutral" | "attention"; floor: number; localPos: THREE.Vector3 }>
  >([]);
  const requestRenderRef = useRef<() => void>(() => {});
  const isSoftwareGlRef = useRef(false);

  // Mutable animation goals
  const animStateRef = useRef({
    exploded: false,
    currentExplodeGap: 0,
    wallScale: 0.72,
    currentWallScale: 0.72,
    cameraActive: false,
    showLabels: true,
    spanX: 14,
    spanZ: 18,
    doubleFloor: false,
  });

  const onSelectRoomRef = useRef(onSelectRoom);
  onSelectRoomRef.current = onSelectRoom;

  // Keep latest values in refs
  useEffect(() => {
    animStateRef.current.exploded = exploded;
    animStateRef.current.doubleFloor = doubleFloor;
    requestRenderRef.current();
  }, [exploded, doubleFloor]);

  useEffect(() => {
    animStateRef.current.wallScale = wallHeightScale;
    requestRenderRef.current();
  }, [wallHeightScale]);

  useEffect(() => {
    animStateRef.current.showLabels = showLabels;
    if (!showLabels) setLabels([]);
    else requestRenderRef.current();
  }, [showLabels]);

  useEffect(() => {
    const goal = getCameraGoal(
      cameraPreset,
      animStateRef.current.spanX,
      animStateRef.current.spanZ,
      doubleFloor,
      exploded
    );
    _targetPos.set(...goal.pos);
    _targetLook.set(...goal.target);
    animStateRef.current.cameraActive = true;
    requestRenderRef.current();
  }, [cameraPreset, doubleFloor, exploded]);

  // 1. Initialize WebGLRenderer, Scene, Lights, RoomEnvironment ONCE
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
    isSoftwareGlRef.current = isSoftwareGl;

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
    scene.fog = new THREE.Fog(0xefece6, 44, 96);
    sceneRef.current = scene;

    // Studio RoomEnvironment reflection map
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(
      40,
      (container.clientWidth || 800) / Math.max(1, container.clientHeight || 600),
      0.5,
      150
    );
    camera.position.set(19, 17, 21);
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.minDistance = 8;
    controls.maxDistance = 58;
    controls.maxPolarAngle = Math.PI * 0.48;
    controls.target.set(0, 1.2, 0);
    controlsRef.current = controls;

    // Warm/cool architectural studio lighting rig
    const hemi = new THREE.HemisphereLight(0xf6f8fc, 0xcac1b3, 0.95);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff1dc, 1.65);
    keyLight.position.set(16, 26, 18);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(2048, 2048);
      keyLight.shadow.camera.left = -18;
      keyLight.shadow.camera.right = 18;
      keyLight.shadow.camera.top = 18;
      keyLight.shadow.camera.bottom = -18;
      keyLight.shadow.camera.near = 2;
      keyLight.shadow.camera.far = 65;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xd7e3f2, 0.55);
    rimLight.position.set(-18, 12, -16);
    scene.add(rimLight);

    // Subtle ground drafting plane
    const groundGeo = new THREE.PlaneGeometry(140, 140);
    const groundMat = new THREE.MeshStandardMaterial({
      color: 0xe9e5dd,
      roughness: 0.95,
      metalness: 0.0,
    });
    const groundMesh = new THREE.Mesh(groundGeo, groundMat);
    groundMesh.rotation.x = -Math.PI / 2;
    groundMesh.position.y = -0.22;
    groundMesh.receiveShadow = true;
    scene.add(groundMesh);

    const modelGroup = new THREE.Group();
    scene.add(modelGroup);
    modelGroupRef.current = modelGroup;

    // WebGL context safety
    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError(true);
    };
    const onContextRestored = () => {
      setWebglError(false);
      requestRenderRef.current();
    };
    renderer.domElement.addEventListener("webglcontextlost", onContextLost);
    renderer.domElement.addEventListener("webglcontextrestored", onContextRestored);

    // Render-on-demand scheduler with software WebGL fence pacing
    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let disposed = false;
    let lastTime = performance.now();

    function projectLabels() {
      if (!animStateRef.current.showLabels || !container || !cameraRef.current) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (!w || !h) return;

      const out: ProjectedLabel[] = [];
      labelAnchorsRef.current.forEach((anc) => {
        const fg = floorGroupsRef.current.get(anc.floor);
        _vec3.copy(anc.localPos);
        if (fg) _vec3.y += fg.position.y;
        _vec3.project(cameraRef.current!);
        const visible = _vec3.z > -1 && _vec3.z < 1 && _vec3.x >= -1.05 && _vec3.x <= 1.05 && _vec3.y >= -1.05 && _vec3.y <= 1.05;
        out.push({
          id: anc.id,
          name: anc.name,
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
      const s = animStateRef.current;

      // Damped floor explosion separation
      const targetGap = s.doubleFloor && s.exploded ? 3.8 : 0.0;
      const nextGap = THREE.MathUtils.damp(s.currentExplodeGap, targetGap, 8, dt);
      if (Math.abs(nextGap - targetGap) > 0.02) needsMore = true;
      s.currentExplodeGap = Math.abs(nextGap - targetGap) <= 0.02 ? targetGap : nextGap;
      const f1 = floorGroupsRef.current.get(1);
      if (f1) {
        f1.position.y = 3.05 + s.currentExplodeGap;
      }

      // Damped wall cutaway height scaling
      const nextWall = THREE.MathUtils.damp(s.currentWallScale, s.wallScale, 10, dt);
      if (Math.abs(nextWall - s.wallScale) > 0.01) needsMore = true;
      s.currentWallScale = Math.abs(nextWall - s.wallScale) <= 0.01 ? s.wallScale : nextWall;
      wallMeshesRef.current.forEach((wm) => {
        const fullH = (wm.userData.fullHeight as number) || 2.6;
        const scaledH = Math.max(0.28, fullH * s.currentWallScale);
        wm.scale.y = scaledH / fullH;
        wm.position.y = scaledH / 2;
      });

      // Damped camera preset transitions
      if (s.cameraActive) {
        camera.position.x = THREE.MathUtils.damp(camera.position.x, _targetPos.x, 7, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _targetPos.y, 7, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _targetPos.z, 7, dt);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, _targetLook.x, 7, dt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, _targetLook.y, 7, dt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, _targetLook.z, 7, dt);
        const dist = camera.position.distanceTo(_targetPos);
        const tDist = controls.target.distanceTo(_targetLook);
        if (dist > 0.08 || tDist > 0.05) {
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
        if (!disposed && (renderDirty || needsMore)) {
          requestRender();
        }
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
      animStateRef.current.cameraActive = false;
    });
    controls.addEventListener("change", () => requestRender());

    // Raycasting room click picker
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };
    const onPointerUp = (e: PointerEvent) => {
      const moved = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (moved > 6) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(roomPickersRef.current, false);
      if (hits.length > 0) {
        const roomId = hits[0].object.userData.roomId as string | undefined;
        onSelectRoomRef.current(roomId ?? null);
      } else {
        onSelectRoomRef.current(null);
      }
    };
    renderer.domElement.addEventListener("pointerdown", onPointerDown);
    renderer.domElement.addEventListener("pointerup", onPointerUp);

    // Resize observer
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

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }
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
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  // 2. Rebuild procedural 3D architectural model whenever config, rooms, style, or zones change
  useEffect(() => {
    const group = modelGroupRef.current;
    const renderer = rendererRef.current;
    if (!group || !renderer) return;

    // Clean old children cleanly
    while (group.children.length > 0) {
      const child = group.children[0];
      disposeHierarchy(child);
      group.remove(child);
    }
    floorGroupsRef.current.clear();
    wallMeshesRef.current = [];
    roomPickersRef.current = [];
    labelAnchorsRef.current = [];

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const palette = STYLE_PALETTES[config.style];
    const woodTex = createWoodFloorTexture(palette.floorWood, palette.floorWoodGrain, maxAniso);
    const tileTex = createTileFloorTexture(palette.floorStone, palette.floorStoneLine, maxAniso);
    const compassTex = createGroundCompassTexture(maxAniso);
    const shadowTex = createSoftContactShadowTexture();

    // Scale house footprint cleanly to fit studio scene
    const maxInput = Math.max(20, config.length, config.width);
    const scaleFactor = 14.5 / maxInput;
    const spanX = Math.max(7.5, config.width * scaleFactor); // East-West
    const spanZ = Math.max(7.5, config.length * scaleFactor); // North-South
    animStateRef.current.spanX = spanX;
    animStateRef.current.spanZ = spanZ;

    // Ground compass rose decal
    const compassRadius = Math.max(spanX, spanZ) * 1.48;
    const compassPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(compassRadius * 2, compassRadius * 2),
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

    // Contact shadow plane directly underneath plinth
    const contactShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(spanX * 1.42, spanZ * 1.42),
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.6,
      })
    );
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = -0.19;
    group.add(contactShadow);

    // Architectural concrete foundation plinth
    const plinth = new THREE.Mesh(
      new THREE.BoxGeometry(spanX + 1.2, 0.28, spanZ + 1.2),
      new THREE.MeshStandardMaterial({ color: palette.exteriorBase, roughness: 0.88 })
    );
    plinth.position.y = -0.14;
    plinth.receiveShadow = true;
    plinth.castShadow = true;
    group.add(plinth);

    // Subtle courtyard planters at plinth corners
    const planterOffsets = [
      [-spanX / 2 - 0.35, -spanZ / 2 - 0.35],
      [spanX / 2 + 0.35, -spanZ / 2 - 0.35],
      [-spanX / 2 - 0.35, spanZ / 2 + 0.35],
      [spanX / 2 + 0.35, spanZ / 2 + 0.35],
    ];
    planterOffsets.forEach(([px, pz], idx) => {
      const p = buildPlanterGroup(palette);
      p.position.set(px, 0, pz);
      const s = 0.78 + (idx % 2) * 0.14;
      p.scale.set(s, s, s);
      group.add(p);
    });

    const floorHeight = 2.75;
    const wallThickness = 0.18;
    const wallMat = new THREE.MeshStandardMaterial({
      color: palette.wall,
      roughness: 0.82,
      metalness: 0.02,
    });
    const wallCapMat = new THREE.MeshStandardMaterial({
      color: palette.wallTop,
      roughness: 0.55,
      metalness: 0.12,
    });
    const roomWoodFloorMat = new THREE.MeshStandardMaterial({
      map: woodTex,
      roughness: 0.62,
      metalness: 0.04,
    });
    const roomTileFloorMat = new THREE.MeshStandardMaterial({
      map: tileTex,
      roughness: 0.42,
      metalness: 0.06,
    });

    const statusTint: Record<"ideal" | "neutral" | "attention", number> = {
      ideal: 0x3b8a63,
      neutral: 0xb98a4a,
      attention: 0xbd4b4b,
    };

    const floorsPresent = Array.from(new Set(rooms.map((r) => r.floor))).sort((a, b) => a - b);
    if (floorsPresent.length === 0) floorsPresent.push(0);

    floorsPresent.forEach((floorNum) => {
      const fg = new THREE.Group();
      fg.position.y = floorNum === 0 ? 0 : 3.05 + animStateRef.current.currentExplodeGap;
      group.add(fg);
      floorGroupsRef.current.set(floorNum, fg);

      // Floor slab
      const slab = new THREE.Mesh(
        new THREE.BoxGeometry(spanX + 0.18, 0.16, spanZ + 0.18),
        new THREE.MeshStandardMaterial({ color: palette.wall, roughness: 0.85 })
      );
      slab.position.y = -0.06;
      slab.castShadow = true;
      slab.receiveShadow = true;
      fg.add(slab);

      const floorRooms = rooms.filter((r) => r.floor === floorNum);
      floorRooms.forEach((room) => {
        const rw = Math.max(0.8, room.w * spanX);
        const rd = Math.max(0.8, room.d * spanZ);
        const rx = -spanX / 2 + (room.x + room.w / 2) * spanX;
        const rz = -spanZ / 2 + (room.z + room.d / 2) * spanZ;

        const isWood =
          room.roomType === "bedroom" ||
          room.roomType === "master_bedroom" ||
          room.roomType === "study" ||
          room.roomType === "office";

        const isSelected = selectedRoomId === room.id;

        // Room floor surface
        const floorMesh = new THREE.Mesh(
          new THREE.BoxGeometry(rw - 0.08, 0.04, rd - 0.08),
          isWood ? roomWoodFloorMat : roomTileFloorMat
        );
        floorMesh.position.set(rx, 0.04, rz);
        floorMesh.receiveShadow = true;
        floorMesh.userData.roomId = room.id;
        fg.add(floorMesh);
        roomPickersRef.current.push(floorMesh);

        // Vastu zone translucent overlay or selection border
        if (showZones || isSelected) {
          const tint = new THREE.Mesh(
            new THREE.PlaneGeometry(rw - 0.18, rd - 0.18),
            new THREE.MeshBasicMaterial({
              color: isSelected ? 0xb05e29 : statusTint[room.status],
              transparent: true,
              opacity: isSelected ? 0.28 : 0.11,
              depthWrite: false,
              polygonOffset: true,
              polygonOffsetFactor: -2,
              polygonOffsetUnits: -2,
            })
          );
          tint.rotation.x = -Math.PI / 2;
          tint.position.set(rx, 0.075, rz);
          fg.add(tint);
        }

        // Interior room partition walls (subtle clean architectural cut lines)
        const makeWall = (w: number, d: number, wx: number, wz: number) => {
          const m = new THREE.Mesh(
            new THREE.BoxGeometry(w, floorHeight, d),
            [wallMat, wallMat, wallCapMat, wallMat, wallMat, wallMat]
          );
          m.userData.fullHeight = floorHeight;
          const scaledH = Math.max(0.28, floorHeight * animStateRef.current.currentWallScale);
          m.scale.y = scaledH / floorHeight;
          m.position.set(wx, scaledH / 2, wz);
          m.castShadow = true;
          m.receiveShadow = true;
          fg.add(m);
          wallMeshesRef.current.push(m);
        };

        // Add subtle room dividers only on internal edges (keeps exterior crisp)
        if (room.x + room.w < 0.98) {
          makeWall(0.11, rd, rx + rw / 2, rz);
        }
        if (room.z + room.d < 0.98) {
          makeWall(rw, 0.11, rx, rz + rd / 2);
        }

        // Composite procedural furniture scaled nicely to room dimensions
        const furnScale = Math.min(0.95, Math.min(rw, rd) / 3.8);
        const wantFurn = (k: string) =>
          config.furniture.length === 0 || config.furniture.some((f) => f === k);

        const placeProp = (prop: THREE.Group, ox = 0, oz = 0, ry = 0, extraScale = 1) => {
          prop.scale.setScalar(furnScale * extraScale);
          prop.position.set(rx + ox * rw, 0.06, rz + oz * rd);
          prop.rotation.y = ry;
          fg.add(prop);
        };

        if (room.roomType === "master_bedroom" || room.roomType === "bedroom") {
          if (wantFurn("Bed")) placeProp(buildBedGroup(palette), 0, -0.08, 0, 1.0);
          if (wantFurn("Wardrobe") && rw > 2.6) {
            placeProp(buildWardrobeGroup(palette), -0.34, 0.24, Math.PI / 2, 0.72);
          }
        } else if (room.roomType === "hall") {
          if (wantFurn("Sofa")) placeProp(buildSofaSetGroup(palette), -0.08, -0.02, 0, 0.96);
          if (wantFurn("TV Unit") && rd > 2.6) {
            placeProp(buildTVUnitGroup(palette), 0.25, -0.25, -Math.PI / 2, 0.8);
          }
        } else if (room.roomType === "kitchen") {
          placeProp(buildKitchenGroup(palette), 0.05, 0.02, 0, 0.92);
        } else if (room.roomType === "dining") {
          if (wantFurn("Table") || wantFurn("Chair")) {
            placeProp(buildDiningTableGroup(palette), 0, 0, 0, 0.9);
          }
        } else if (room.roomType === "bathroom") {
          placeProp(buildBathroomGroup(palette), 0, 0, 0, 0.86);
        } else if (room.roomType === "pooja") {
          placeProp(buildPoojaGroup(palette), 0, -0.08, 0, 0.92);
        } else if (room.roomType === "study" || room.roomType === "office") {
          if (wantFurn("Desk") || wantFurn("Chair")) {
            placeProp(buildDeskGroup(palette), 0, 0, Math.PI / 4, 0.96);
          }
        } else if (room.roomType === "staircase") {
          placeProp(buildStaircaseGroup(palette, floorHeight), 0, 0, 0, 0.9);
        }

        // Save label anchor point
        labelAnchorsRef.current.push({
          id: room.id,
          name: room.name,
          zone: room.directionZone,
          status: room.status,
          floor: floorNum,
          localPos: new THREE.Vector3(rx, 1.35, rz),
        });
      });

      // Outer perimeter walls (North, South, East, West)
      const makeOuterWall = (w: number, d: number, wx: number, wz: number) => {
        const m = new THREE.Mesh(
          new THREE.BoxGeometry(w, floorHeight, d),
          [wallMat, wallMat, wallCapMat, wallMat, wallMat, wallMat]
        );
        m.userData.fullHeight = floorHeight;
        const scaledH = Math.max(0.28, floorHeight * animStateRef.current.currentWallScale);
        m.scale.y = scaledH / floorHeight;
        m.position.set(wx, scaledH / 2, wz);
        m.castShadow = true;
        m.receiveShadow = true;
        fg.add(m);
        wallMeshesRef.current.push(m);
      };

      makeOuterWall(spanX + wallThickness, wallThickness, 0, -spanZ / 2); // North
      makeOuterWall(spanX + wallThickness, wallThickness, 0, spanZ / 2); // South
      makeOuterWall(wallThickness, spanZ + wallThickness, spanX / 2, 0); // East
      makeOuterWall(wallThickness, spanZ + wallThickness, -spanX / 2, 0); // West

      // Main Door portal on ground floor matching config.mainDoorDirection
      if (floorNum === 0) {
        const doorSpot = directionToWallPoint(config.mainDoorDirection, spanX / 2, spanZ / 2);
        const doorGroup = new THREE.Group();
        const frameMat = new THREE.MeshStandardMaterial({ color: palette.accent, roughness: 0.45, metalness: 0.25 });
        const leafMat = new THREE.MeshStandardMaterial({ color: palette.door, roughness: 0.5, metalness: 0.08 });
        const brassMat = new THREE.MeshStandardMaterial({ color: 0xd9aa45, roughness: 0.22, metalness: 0.9 });

        const frame = new THREE.Mesh(new THREE.BoxGeometry(1.75, 2.25, 0.34), frameMat);
        frame.position.y = 1.12;
        frame.castShadow = true;
        doorGroup.add(frame);

        const leaf = new THREE.Mesh(new THREE.BoxGeometry(1.42, 2.08, 0.38), leafMat);
        leaf.position.y = 1.04;
        doorGroup.add(leaf);

        const handleL = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.24, 0.46), brassMat);
        handleL.position.set(-0.14, 1.02, 0);
        doorGroup.add(handleL);
        const handleR = handleL.clone();
        handleR.position.x = 0.14;
        doorGroup.add(handleR);

        // Welcome entry step mat outside door
        const step = new THREE.Mesh(
          new THREE.BoxGeometry(2.1, 0.1, 0.72),
          new THREE.MeshStandardMaterial({ color: palette.accent, roughness: 0.7 })
        );
        step.position.set(0, 0.05, -0.52);
        doorGroup.add(step);

        doorGroup.position.set(doorSpot.x, 0, doorSpot.z);
        doorGroup.rotation.y = doorSpot.ry;
        fg.add(doorGroup);
      }

      // Windows placed on perimeter walls matching config.windows
      const glassMat = new THREE.MeshPhysicalMaterial({
        color: 0xaed4e6,
        roughness: 0.1,
        metalness: 0.1,
        transparent: true,
        opacity: 0.62,
      });
      const winFrameMat = new THREE.MeshStandardMaterial({ color: palette.trim, roughness: 0.48, metalness: 0.4 });
      config.windows.forEach((winDir) => {
        const ws = directionToWallPoint(winDir, spanX / 2, spanZ / 2);
        // Slightly offset if same direction as main door on floor 0
        const offsetX = floorNum === 0 && winDir === config.mainDoorDirection ? 2.1 : 0;
        const wg = new THREE.Group();
        const wf = new THREE.Mesh(new THREE.BoxGeometry(1.45, 1.15, 0.26), winFrameMat);
        wf.position.y = 1.38;
        wg.add(wf);
        const pane = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.96, 0.29), glassMat);
        pane.position.y = 1.38;
        wg.add(pane);
        wg.position.set(
          ws.x + (ws.ry === 0 || ws.ry === Math.PI ? offsetX : 0),
          0,
          ws.z + (ws.ry !== 0 && ws.ry !== Math.PI ? offsetX : 0)
        );
        wg.rotation.y = ws.ry;
        fg.add(wg);
      });
    });

    requestRenderRef.current();
  }, [config, rooms, showZones, selectedRoomId]);

  if (webglError) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-canvas p-8 text-center">
        <div className="max-w-sm">
          <Compass className="w-10 h-10 text-accent mx-auto mb-3" />
          <p className="text-sm font-medium text-ink">{t.viewer.webglFallback}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#EFECE6]">
      {/* Isolated WebGL mount node */}
      <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

      {/* Crisp Projected 2D Room Labels Overlay */}
      {showLabels && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          {labels.map(
            (lbl) =>
              lbl.visible && (
                <button
                  key={lbl.id}
                  type="button"
                  onClick={() => onSelectRoom(lbl.id)}
                  className={`pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 px-2 py-0.5 rounded text-[10px] font-medium whitespace-nowrap transition-colors cursor-pointer border ${
                    selectedRoomId === lbl.id
                      ? "bg-accent text-white border-accent shadow-sm"
                      : "bg-surface/92 text-ink border-line/80 shadow-[0_2px_6px_rgba(0,0,0,0.08)]"
                  }`}
                  style={{ left: `${lbl.x}px`, top: `${lbl.y}px` }}
                >
                  <span>{lbl.name}</span>
                  <span className="ml-1 opacity-65 font-mono">{lbl.zone}</span>
                </button>
              )
          )}
        </div>
      )}

      {/* Top-Left Minimal Mode Readout */}
      <div className={`pointer-events-none absolute ${topOffsetClass} left-4 flex items-center gap-2 text-xs text-ink`}>
        <span className="bg-surface/92 border border-line rounded-lg px-3 py-1.5 shadow-[0_2px_10px_rgba(0,0,0,0.05)] font-medium">
          {isAiLayout ? t.viewer.aiLayoutBadge : t.viewer.liveDraftBadge}
          <span className="mx-1.5 text-line">·</span>
          <span className="font-mono tabular-nums text-ink-muted">
            {config.length}′ × {config.width}′
          </span>
          <span className="mx-1.5 text-line">·</span>
          <span className="text-ink-muted">{config.customHomeType.trim() || t.homeTypes[config.homeType]}</span>
        </span>
      </div>

      {/* Selected Room Inspector Card (bottom-left, only shown when a room is clicked) */}
      {selectedRoom && (
        <div className="absolute bottom-24 left-4 z-20 w-[268px] bg-surface border border-line rounded-xl shadow-[0_10px_28px_rgba(29,33,30,0.12)] p-3.5 text-xs">
          <div className="flex items-start justify-between gap-2 mb-1.5">
            <div>
              <h3 className="text-sm font-semibold text-ink leading-tight">
                {selectedRoom.name}
              </h3>
              <p className="text-[11px] font-mono text-ink-muted mt-0.5 tabular-nums">
                {t.viewer.roomZone}: {selectedRoom.directionZone} ·{" "}
                {Math.round(selectedRoom.w * config.width)}′ ×{" "}
                {Math.round(selectedRoom.d * config.length)}′
              </p>
            </div>
            <button
              type="button"
              onClick={() => onSelectRoom(null)}
              className="text-ink-muted hover:text-ink cursor-pointer"
              aria-label="Close"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <p className="text-[11px] font-semibold mb-1.5" style={{
            color:
              selectedRoom.status === "ideal"
                ? "#2D6A4F"
                : selectedRoom.status === "attention"
                  ? "#A43030"
                  : "#A46218",
          }}>
            {selectedRoom.status === "ideal"
              ? t.viewer.ideal
              : selectedRoom.status === "attention"
                ? t.viewer.attention
                : t.viewer.neutral}
          </p>
          <p className="text-xs text-ink leading-relaxed mb-2">
            {selectedRoom.vastuNote}
          </p>
          <div className="pt-2 border-t border-line">
            <span className="text-[10px] font-semibold text-ink-muted block mb-0.5">
              {t.viewer.remedy}
            </span>
            <p className="text-[11px] text-ink-muted leading-relaxed">
              {selectedRoom.remedy}
            </p>
            {onOpenRoom3D && (
              <button
                type="button"
                onClick={() => onOpenRoom3D(selectedRoom)}
                className="mt-2.5 w-full h-8 rounded-lg bg-accent hover:bg-accent-hover text-white text-[11px] font-semibold transition-colors cursor-pointer"
              >
                Open {selectedRoom.name} 3D →
              </button>
            )}
          </div>
        </div>
      )}

      {/* Collapsible Bottom Control Dock (Zero backdrop-filter over WebGL) */}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center max-w-[94vw]">
        <button
          type="button"
          onClick={() => setDockOpen((prev) => !prev)}
          className="mb-1.5 inline-flex items-center gap-1 px-3 py-1 rounded-t-lg rounded-b-sm bg-surface/95 border border-line text-[11px] font-medium text-ink-muted hover:text-ink transition-colors shadow-[0_2px_8px_rgba(0,0,0,0.06)] whitespace-nowrap cursor-pointer"
        >
          {dockOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
          {dockOpen ? t.viewer.hideControls : t.viewer.showControls}
        </button>

        {dockOpen && (
          <div className="bg-surface/95 border border-line rounded-xl shadow-[0_10px_28px_rgba(29,33,30,0.1)] px-3 py-2 flex flex-wrap items-center justify-center gap-3 text-xs">
            {/* Camera Presets */}
            <div className="flex items-center gap-1 bg-surface-muted p-0.5 rounded-lg">
              {(["iso", "top", "front", "side"] as CameraPreset[]).map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => onCameraPresetChange(preset)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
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

            {/* Wall Cutaway Height Slider */}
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

            <div className="hidden sm:block w-px h-5 bg-line" />

            {/* Explode Double Floor Toggle */}
            {doubleFloor && (
              <button
                type="button"
                onClick={() => onExplodedChange(!exploded)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  exploded
                    ? "bg-accent-soft border-accent text-accent"
                    : "bg-white border-line text-ink-muted hover:text-ink"
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                {t.viewer.explode}
              </button>
            )}

            {/* Zones Toggle */}
            <button
              type="button"
              onClick={() => setShowZones((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                showZones
                  ? "bg-ideal-soft border-ideal/30 text-ideal"
                  : "bg-white border-line text-ink-muted hover:text-ink"
              }`}
            >
              <Compass className="w-3.5 h-3.5" />
              {t.viewer.zones}
            </button>

            {/* Labels Toggle */}
            <button
              type="button"
              onClick={() => setShowLabels((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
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

        <p className="mt-1.5 text-[10px] text-ink-muted/85 hidden md:block">
          {t.viewer.dragHint}
        </p>
      </div>
    </div>
  );
}
