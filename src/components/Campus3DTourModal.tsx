import React, { useEffect, useRef, useState, useMemo } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  X,
  Maximize2,
  Minimize2,
  Compass,
  Sun,
  Sunset,
  Moon,
  Camera,
  ChevronDown,
  ChevronUp,
  MapPin,
  Clock,
  User,
  RotateCw,
  MousePointerClick,
  AlertTriangle
} from 'lucide-react';
import { CAMPUS_3D_HOTSPOTS, CHILIMO_INFO } from '../data/mockData';
import { Campus3DHotspot } from '../types';

interface Campus3DTourModalProps {
  onClose: () => void;
  defaultHotspotId?: string;
}

type TimeOfDay = 'day' | 'sunset' | 'night';

const HOTSPOT_COORDS: Record<string, { x: number; z: number; radius: number }> = {
  gate: { x: 0, z: 28, radius: 9 },
  block_a: { x: -18, z: -2, radius: 11 },
  science_lab: { x: 18, z: -2, radius: 11 },
  library: { x: 0, z: -26, radius: 12 },
  sports: { x: -36, z: -24, radius: 20 },
  bus_terminal: { x: 32, z: -22, radius: 14 },
  admin_block: { x: -15, z: 12, radius: 8.5 },
  kg_playland: { x: -29, z: 12, radius: 9 },
  cafeteria_clinic: { x: 29, z: 12, radius: 9 },
  odaa_amphitheater: { x: 0, z: -13, radius: 7 }
};

export const Campus3DTourModal: React.FC<Campus3DTourModalProps> = ({
  onClose,
  defaultHotspotId = 'overview'
}) => {
  const mountRef = useRef<HTMLDivElement>(null);

  const [activeHotspotId, setActiveHotspotId] = useState<string>(defaultHotspotId);
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay>('day');
  const [autoRotate, setAutoRotate] = useState<boolean>(true);
  const [isControlsCollapsed, setIsControlsCollapsed] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [contextLost, setContextLost] = useState<boolean>(false);

  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const selectionRingRef = useRef<THREE.Mesh | null>(null);
  const lightsRef = useRef<{
    dirLight: THREE.DirectionalLight;
    hemiLight: THREE.HemisphereLight;
    ambient: THREE.AmbientLight;
    nightWindowMaterials: THREE.MeshStandardMaterial[];
    nightFloodlights: THREE.SpotLight[];
  } | null>(null);

  const targetCamPos = useRef<THREE.Vector3>(new THREE.Vector3(0, 42, 65));
  const targetLookAt = useRef<THREE.Vector3>(new THREE.Vector3(0, 5, 0));
  const isTransitioning = useRef<boolean>(false);
  const autoRotateRef = useRef<boolean>(autoRotate);
  autoRotateRef.current = autoRotate;

  const activeHotspot = useMemo(() => {
    return CAMPUS_3D_HOTSPOTS.find((h) => h.id === activeHotspotId) || CAMPUS_3D_HOTSPOTS[0];
  }, [activeHotspotId]);

  const handleSelectHotspot = (hotspot: Campus3DHotspot) => {
    setActiveHotspotId(hotspot.id);
    targetCamPos.current.set(...hotspot.cameraPosition);
    targetLookAt.current.set(...hotspot.cameraTarget);
    isTransitioning.current = true;
    setAutoRotate(false);

    if (selectionRingRef.current) {
      const coord = HOTSPOT_COORDS[hotspot.id];
      if (coord) {
        selectionRingRef.current.visible = true;
        selectionRingRef.current.position.set(coord.x, 0.08, coord.z);
        selectionRingRef.current.scale.setScalar(coord.radius);
      } else {
        selectionRingRef.current.visible = false;
      }
    }
  };

  // Sync Time of Day lighting
  useEffect(() => {
    if (!sceneRef.current || !lightsRef.current || !rendererRef.current) return;
    const { dirLight, hemiLight, ambient, nightWindowMaterials, nightFloodlights } = lightsRef.current;
    const scene = sceneRef.current;

    if (timeOfDay === 'day') {
      scene.background = new THREE.Color(0xa0d8ef);
      if (scene.fog) scene.fog.color = new THREE.Color(0xa0d8ef);
      dirLight.color.setHex(0xfff7e6);
      dirLight.intensity = 2.4;
      dirLight.position.set(30, 45, 25);
      hemiLight.color.setHex(0xe8f4f8);
      hemiLight.groundColor.setHex(0x385d38);
      hemiLight.intensity = 1.0;
      ambient.intensity = 0.6;
      nightWindowMaterials.forEach((m) => m.emissive.setHex(0x000000));
      nightFloodlights.forEach((l) => {
        l.intensity = 0;
      });
    } else if (timeOfDay === 'sunset') {
      scene.background = new THREE.Color(0xd97736);
      if (scene.fog) scene.fog.color = new THREE.Color(0xd97736);
      dirLight.color.setHex(0xff7733);
      dirLight.intensity = 1.8;
      dirLight.position.set(45, 18, 35);
      hemiLight.color.setHex(0xffaa66);
      hemiLight.groundColor.setHex(0x442211);
      hemiLight.intensity = 0.8;
      ambient.intensity = 0.5;
      nightWindowMaterials.forEach((m) => m.emissive.setHex(0x332211));
      nightFloodlights.forEach((l) => {
        l.intensity = 0.6;
      });
    } else {
      scene.background = new THREE.Color(0x060c18);
      if (scene.fog) scene.fog.color = new THREE.Color(0x060c18);
      dirLight.color.setHex(0x6688cc);
      dirLight.intensity = 0.45;
      dirLight.position.set(-20, 30, -20);
      hemiLight.color.setHex(0x1a2638);
      hemiLight.groundColor.setHex(0x05080f);
      hemiLight.intensity = 0.35;
      ambient.intensity = 0.25;
      nightWindowMaterials.forEach((m) => m.emissive.setHex(0xffd577));
      nightFloodlights.forEach((l) => {
        l.intensity = 4.2;
      });
    }
  }, [timeOfDay]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xa0d8ef);
    scene.fog = new THREE.FogExp2(0xa0d8ef, 0.0068);
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(
      45,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.5,
      360
    );
    camera.position.set(0, 42, 65);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance'
    });
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    const maxAniso = Math.min(renderer.capabilities.getMaxAnisotropy?.() || 1, 8);
    const createdTextures: THREE.Texture[] = [];

    try {
      const pmrem = new THREE.PMREMGenerator(renderer);
      const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      scene.environment = envTex;
      createdTextures.push(envTex);
      pmrem.dispose();
    } catch {
      // Fallback safely
    }

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;
    controls.maxPolarAngle = Math.PI / 2.05;
    controls.minDistance = 8;
    controls.maxDistance = 120;
    controls.target.set(0, 5, 0);
    controlsRef.current = controls;

    controls.addEventListener('start', () => {
      isTransitioning.current = false;
    });

    const dirLight = new THREE.DirectionalLight(0xfff7e6, 2.4);
    dirLight.position.set(30, 45, 25);
    dirLight.castShadow = !isSoftwareGl;
    dirLight.shadow.mapSize.set(1024, 1024);
    dirLight.shadow.camera.near = 10;
    dirLight.shadow.camera.far = 130;
    const d = 60;
    dirLight.shadow.camera.left = -d;
    dirLight.shadow.camera.right = d;
    dirLight.shadow.camera.top = d;
    dirLight.shadow.camera.bottom = -d;
    dirLight.shadow.bias = -0.0005;
    scene.add(dirLight);

    const hemiLight = new THREE.HemisphereLight(0xe8f4f8, 0x385d38, 1.0);
    hemiLight.position.set(0, 50, 0);
    scene.add(hemiLight);

    const ambient = new THREE.AmbientLight(0xffffff, 0.6);
    scene.add(ambient);

    const nightWindowMaterials: THREE.MeshStandardMaterial[] = [];
    const nightFloodlights: THREE.SpotLight[] = [];
    lightsRef.current = { dirLight, hemiLight, ambient, nightWindowMaterials, nightFloodlights };

    // Helper: Signboard CanvasTexture factory
    const makeSignTexture = (
      bgColor: string,
      fgColor: string,
      text: string,
      w = 320,
      h = 72
    ) => {
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = bgColor;
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = fgColor;
      ctx.lineWidth = 3;
      ctx.strokeRect(4, 4, w - 8, h - 8);
      ctx.fillStyle = fgColor;
      ctx.font = 'bold 22px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, w / 2, h / 2);
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = maxAniso;
      createdTextures.push(tex);
      return tex;
    };

    const createGrassTexture = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 256;
      canvas.height = 256;
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = '#4c8c4a';
      ctx.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 3600; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#579d55' : '#3d773b';
        ctx.fillRect((i * 73) % 256, (i * 137) % 256, 2, 3);
      }
      const tex = new THREE.CanvasTexture(canvas);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(18, 18);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = maxAniso;
      createdTextures.push(tex);
      return tex;
    };

    const createCobblestoneTexture = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 128;
      canvas.height = 128;
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = '#a69f92';
      ctx.fillRect(0, 0, 128, 128);
      ctx.strokeStyle = '#787063';
      ctx.lineWidth = 2;
      for (let x = 0; x <= 128; x += 16) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, 128);
        ctx.stroke();
      }
      for (let y = 0; y <= 128; y += 16) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(128, y);
        ctx.stroke();
      }
      const tex = new THREE.CanvasTexture(canvas);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(8, 24);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = maxAniso;
      createdTextures.push(tex);
      return tex;
    };

    // Selection highlight ring around clicked / selected campus zone
    const ringGeo = new THREE.RingGeometry(0.92, 1.0, 48);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      side: THREE.DoubleSide
    });
    const selectionRing = new THREE.Mesh(ringGeo, ringMat);
    selectionRing.rotation.x = -Math.PI / 2;
    selectionRing.position.set(0, 0.08, 0);
    selectionRing.visible = false;
    scene.add(selectionRing);
    selectionRingRef.current = selectionRing;

    // A. Terrain & Campus Walkways
    const terrainGroup = new THREE.Group();
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(170, 170),
      new THREE.MeshStandardMaterial({ map: createGrassTexture(), roughness: 0.9, metalness: 0.05 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = !isSoftwareGl;
    terrainGroup.add(ground);

    const walkwayMat = new THREE.MeshStandardMaterial({
      map: createCobblestoneTexture(),
      roughness: 0.8,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1
    });
    const walkway = new THREE.Mesh(new THREE.PlaneGeometry(8, 58), walkwayMat);
    walkway.rotation.x = -Math.PI / 2;
    walkway.position.set(0, 0.02, 5);
    walkway.receiveShadow = !isSoftwareGl;
    terrainGroup.add(walkway);

    const crossWalkway = new THREE.Mesh(new THREE.PlaneGeometry(66, 5.5), walkwayMat);
    crossWalkway.rotation.x = -Math.PI / 2;
    crossWalkway.position.set(0, 0.025, 6);
    terrainGroup.add(crossWalkway);
    scene.add(terrainGroup);

    const windowMat = new THREE.MeshStandardMaterial({
      color: 0x223344,
      roughness: 0.2,
      metalness: 0.8
    });
    nightWindowMaterials.push(windowMat);

    const clickableGroups: THREE.Group[] = [];
    const registerClickable = (grp: THREE.Group, hotspotId: string) => {
      grp.userData.hotspotId = hotspotId;
      grp.traverse((child) => {
        child.userData.hotspotId = hotspotId;
      });
      clickableGroups.push(grp);
    };

    // B. ACADEMIC BLOCK A
    const blockAGroup = new THREE.Group();
    blockAGroup.position.set(-18, 0, -2);
    const bAFoundation = new THREE.Mesh(
      new THREE.BoxGeometry(18, 1, 14),
      new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.8 })
    );
    bAFoundation.position.y = 0.5;
    bAFoundation.castShadow = !isSoftwareGl;
    bAFoundation.receiveShadow = !isSoftwareGl;
    blockAGroup.add(bAFoundation);

    const bAWalls = new THREE.Mesh(
      new THREE.BoxGeometry(17, 8, 13),
      new THREE.MeshStandardMaterial({ color: 0xf3ede2, roughness: 0.6 })
    );
    bAWalls.position.y = 5;
    bAWalls.castShadow = !isSoftwareGl;
    bAWalls.receiveShadow = !isSoftwareGl;
    blockAGroup.add(bAWalls);

    const bARoof = new THREE.Mesh(
      new THREE.ConeGeometry(13.5, 3.5, 4),
      new THREE.MeshStandardMaterial({ color: 0xb84b2c, roughness: 0.5 })
    );
    bARoof.position.y = 10.75;
    bARoof.rotation.y = Math.PI / 4;
    bARoof.scale.set(1.1, 1, 0.9);
    bARoof.castShadow = !isSoftwareGl;
    blockAGroup.add(bARoof);

    const porticoRoof = new THREE.Mesh(
      new THREE.BoxGeometry(5, 0.6, 3),
      new THREE.MeshStandardMaterial({ color: 0xb84b2c, roughness: 0.5 })
    );
    porticoRoof.position.set(0, 5, 7.5);
    blockAGroup.add(porticoRoof);

    const col1 = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 4), new THREE.MeshStandardMaterial({ color: 0xffffff }));
    col1.position.set(-2, 2.5, 8.5);
    const col2 = col1.clone();
    col2.position.set(2, 2.5, 8.5);
    blockAGroup.add(col1, col2);

    for (let f = 0; f < 2; f++) {
      for (let w = -3; w <= 3; w++) {
        if (f === 0 && Math.abs(w) <= 1) continue;
        const win = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.5, 0.2), windowMat);
        win.position.set(w * 2.2, 3.2 + f * 3.4, 6.55);
        blockAGroup.add(win);
      }
    }

    const bASign = new THREE.Mesh(
      new THREE.BoxGeometry(4.4, 1, 0.2),
      new THREE.MeshStandardMaterial({ map: makeSignTexture('#0f1e36', '#ffd577', 'BLOCK A • KUTAA 1-8') })
    );
    bASign.position.set(0, 6, 7.6);
    blockAGroup.add(bASign);
    registerClickable(blockAGroup, 'block_a');
    scene.add(blockAGroup);

    // C. SCIENCE & ICT COMPLEX (Block B)
    const scienceGroup = new THREE.Group();
    scienceGroup.position.set(18, 0, -2);
    const sciFound = bAFoundation.clone();
    const sciWalls = new THREE.Mesh(
      new THREE.BoxGeometry(17, 8, 13),
      new THREE.MeshStandardMaterial({ color: 0xe0e7ef, roughness: 0.4, metalness: 0.1 })
    );
    sciWalls.position.y = 5;
    sciWalls.castShadow = !isSoftwareGl;
    sciWalls.receiveShadow = !isSoftwareGl;
    scienceGroup.add(sciFound, sciWalls);

    const parapet = new THREE.Mesh(
      new THREE.BoxGeometry(17.4, 0.8, 13.4),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6 })
    );
    parapet.position.y = 9.4;
    scienceGroup.add(parapet);

    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(3.2, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2),
      new THREE.MeshPhysicalMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.72,
        roughness: 0.1,
        metalness: 0.2
      })
    );
    dome.position.set(0, 9.4, 0);
    scienceGroup.add(dome);

    for (let sp = -1; sp <= 1; sp += 2) {
      const panel = new THREE.Mesh(
        new THREE.BoxGeometry(4, 0.15, 3),
        new THREE.MeshStandardMaterial({ color: 0x1e3a8a, metalness: 0.9, roughness: 0.2 })
      );
      panel.position.set(sp * 5, 9.7, 0);
      panel.rotation.x = 0.2;
      scienceGroup.add(panel);
    }

    for (let f = 0; f < 2; f++) {
      for (let w = -3; w <= 3; w++) {
        const win = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.8, 0.2), windowMat);
        win.position.set(w * 2.2, 3.2 + f * 3.4, 6.55);
        scienceGroup.add(win);
      }
    }

    const sciSign = new THREE.Mesh(
      new THREE.BoxGeometry(4.4, 1, 0.2),
      new THREE.MeshStandardMaterial({ map: makeSignTexture('#065f46', '#6ee7b7', 'STEM & ICT LAB') })
    );
    sciSign.position.set(0, 6, 6.7);
    scienceGroup.add(sciSign);
    registerClickable(scienceGroup, 'science_lab');
    scene.add(scienceGroup);

    // D. CENTRAL LIBRARY
    const libGroup = new THREE.Group();
    libGroup.position.set(0, 0, -26);
    const libBase = new THREE.Mesh(
      new THREE.BoxGeometry(22, 1.2, 14),
      new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.7 })
    );
    libBase.position.y = 0.6;
    libGroup.add(libBase);

    const libWalls = new THREE.Mesh(
      new THREE.BoxGeometry(20, 7.5, 12),
      new THREE.MeshStandardMaterial({ color: 0xfffbeb, roughness: 0.5 })
    );
    libWalls.position.y = 5;
    libWalls.castShadow = !isSoftwareGl;
    libGroup.add(libWalls);

    for (let c = -3; c <= 3; c += 2) {
      const col = new THREE.Mesh(
        new THREE.CylinderGeometry(0.35, 0.4, 6.5, 12),
        new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 })
      );
      col.position.set(c * 2.5, 4.4, 6.8);
      col.castShadow = !isSoftwareGl;
      libGroup.add(col);
    }

    const pediment = new THREE.Mesh(
      new THREE.ConeGeometry(9, 2.5, 4),
      new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.6 })
    );
    pediment.position.set(0, 9.8, 6.5);
    pediment.rotation.y = Math.PI / 4;
    pediment.scale.set(1.3, 1, 0.5);
    libGroup.add(pediment);

    for (let lw = -2; lw <= 2; lw++) {
      const lWin = new THREE.Mesh(new THREE.BoxGeometry(1.6, 3.5, 0.2), windowMat);
      lWin.position.set(lw * 3.5, 5, 6.1);
      libGroup.add(lWin);
    }

    const libSign = new THREE.Mesh(
      new THREE.BoxGeometry(6, 1, 0.2),
      new THREE.MeshStandardMaterial({ map: makeSignTexture('#78350f', '#fde68a', 'MANA KITAABAA • LIBRARY') })
    );
    libSign.position.set(0, 8.2, 6.3);
    libGroup.add(libSign);
    registerClickable(libGroup, 'library');
    scene.add(libGroup);

    // E. MAIN CAMPUS GATE
    const gateGroup = new THREE.Group();
    gateGroup.position.set(0, 0, 28);
    const pillarMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.8 });
    const pLeft = new THREE.Mesh(new THREE.BoxGeometry(2, 6, 2), pillarMat);
    pLeft.position.set(-6, 3, 0);
    pLeft.castShadow = !isSoftwareGl;
    const pRight = pLeft.clone();
    pRight.position.set(6, 3, 0);
    gateGroup.add(pLeft, pRight);

    const arch = new THREE.Mesh(new THREE.BoxGeometry(14, 1.4, 2.2), pillarMat);
    arch.position.set(0, 6.7, 0);
    arch.castShadow = !isSoftwareGl;
    gateGroup.add(arch);

    const gateBanner = new THREE.Mesh(
      new THREE.BoxGeometry(11, 1.5, 0.3),
      new THREE.MeshStandardMaterial({ map: makeSignTexture('#0f1e36', '#f59e0b', 'CHILIMO ACADEMY • BURAYU', 512, 96) })
    );
    gateBanner.position.set(0, 7.8, 0);
    gateGroup.add(gateBanner);

    const barrier = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.08, 9, 8),
      new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.4 })
    );
    barrier.rotation.z = Math.PI / 2;
    barrier.position.set(0, 1.1, 0);
    gateGroup.add(barrier);

    const cabin = new THREE.Mesh(
      new THREE.BoxGeometry(3.5, 3.2, 3),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.5 })
    );
    cabin.position.set(9.5, 1.6, 0);
    cabin.castShadow = !isSoftwareGl;
    gateGroup.add(cabin);
    registerClickable(gateGroup, 'gate');
    scene.add(gateGroup);

    // F. SPORTS STADIUM
    const sportsGroup = new THREE.Group();
    sportsGroup.position.set(-36, 0.03, -24);
    const pitch = new THREE.Mesh(
      new THREE.PlaneGeometry(28, 42),
      new THREE.MeshStandardMaterial({ color: 0x2e7d32, roughness: 0.8 })
    );
    pitch.rotation.x = -Math.PI / 2;
    sportsGroup.add(pitch);

    const cCircle = new THREE.Mesh(
      new THREE.RingGeometry(3.5, 3.7, 32),
      new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    cCircle.rotation.x = -Math.PI / 2;
    cCircle.position.y = 0.01;
    sportsGroup.add(cCircle);

    const createGoalpost = (zPos: number) => {
      const g = new THREE.Group();
      g.position.set(0, 0, zPos);
      const postMat = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.8 });
      const p1 = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.2), postMat);
      p1.position.set(-3, 1.1, 0);
      const p2 = p1.clone();
      p2.position.set(3, 1.1, 0);
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 6), postMat);
      bar.rotation.z = Math.PI / 2;
      bar.position.set(0, 2.2, 0);
      g.add(p1, p2, bar);
      return g;
    };
    sportsGroup.add(createGoalpost(-20), createGoalpost(20));

    const track = new THREE.Mesh(
      new THREE.PlaneGeometry(36, 50),
      new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.9 })
    );
    track.rotation.x = -Math.PI / 2;
    track.position.y = -0.01;
    sportsGroup.add(track);

    for (let r = 0; r < 3; r++) {
      const bench = new THREE.Mesh(
        new THREE.BoxGeometry(2, 0.5 + r * 0.4, 24),
        new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.7 })
      );
      bench.position.set(17 + r * 1.5, (0.5 + r * 0.4) / 2, 0);
      sportsGroup.add(bench);
    }

    const lightPositions: [number, number][] = [
      [-16, -23], [16, -23], [-16, 23], [16, 23]
    ];
    lightPositions.forEach(([lx, lz]) => {
      const mast = new THREE.Mesh(
        new THREE.CylinderGeometry(0.2, 0.3, 14, 8),
        new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.9 })
      );
      mast.position.set(lx, 7, lz);
      sportsGroup.add(mast);

      const spot = new THREE.SpotLight(0xffffff, 0, 45, Math.PI / 4, 0.5);
      spot.position.set(lx, 14, lz);
      spot.target.position.set(0, 0, 0);
      sportsGroup.add(spot, spot.target);
      nightFloodlights.push(spot);
    });
    registerClickable(sportsGroup, 'sports');
    scene.add(sportsGroup);

    // G. BUS TERMINAL
    const busGroup = new THREE.Group();
    busGroup.position.set(32, 0, -22);
    const asphalt = new THREE.Mesh(
      new THREE.PlaneGeometry(24, 28),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85 })
    );
    asphalt.rotation.x = -Math.PI / 2;
    busGroup.add(asphalt);

    const createSchoolBus = (xOff: number, zOff: number) => {
      const bus = new THREE.Group();
      bus.position.set(xOff, 0, zOff);
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(4, 3, 9),
        new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.3, metalness: 0.2 })
      );
      body.position.y = 2.2;
      body.castShadow = !isSoftwareGl;
      bus.add(body);

      const winStrip = new THREE.Mesh(
        new THREE.BoxGeometry(4.05, 1, 7.5),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.1 })
      );
      winStrip.position.set(0, 2.7, 0);
      bus.add(winStrip);

      const roof = new THREE.Mesh(
        new THREE.BoxGeometry(3.9, 0.3, 8.8),
        new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 })
      );
      roof.position.set(0, 3.8, 0);
      bus.add(roof);

      const wheelMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.9 });
      [
        [-2.05, 0.7, 2.6], [2.05, 0.7, 2.6],
        [-2.05, 0.7, -2.6], [2.05, 0.7, -2.6]
      ].forEach(([wx, wy, wz]) => {
        const w = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.5, 16), wheelMat);
        w.rotation.z = Math.PI / 2;
        w.position.set(wx, wy, wz);
        bus.add(w);
      });
      return bus;
    };
    busGroup.add(createSchoolBus(-5, 0), createSchoolBus(5, 0));
    registerClickable(busGroup, 'bus_terminal');
    scene.add(busGroup);

    // H. NEW ZONE 1: ADMIN, PRINCIPAL & BURSAR HALL (-15, 0, 12)
    const adminGroup = new THREE.Group();
    adminGroup.position.set(-15, 0, 12);

    const admPlinth = new THREE.Mesh(
      new THREE.BoxGeometry(11.5, 0.8, 8.5),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.8 })
    );
    admPlinth.position.y = 0.4;
    admPlinth.receiveShadow = !isSoftwareGl;
    adminGroup.add(admPlinth);

    const admBody = new THREE.Mesh(
      new THREE.BoxGeometry(10.5, 5.2, 7.5),
      new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.55 })
    );
    admBody.position.y = 3.4;
    admBody.castShadow = !isSoftwareGl;
    admBody.receiveShadow = !isSoftwareGl;
    adminGroup.add(admBody);

    const admRoof = new THREE.Mesh(
      new THREE.BoxGeometry(11.4, 0.7, 8.4),
      new THREE.MeshStandardMaterial({ color: 0x0f1e36, roughness: 0.5 })
    );
    admRoof.position.y = 6.35;
    admRoof.castShadow = !isSoftwareGl;
    adminGroup.add(admRoof);

    const admGoldTrim = new THREE.Mesh(
      new THREE.BoxGeometry(11.5, 0.22, 8.5),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.6, roughness: 0.3 })
    );
    admGoldTrim.position.y = 6.0;
    adminGroup.add(admGoldTrim);

    for (let aw = -2; aw <= 2; aw++) {
      if (aw === 0) continue;
      const win = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.8, 0.2), windowMat);
      win.position.set(aw * 2, 3.6, 3.8);
      adminGroup.add(win);
    }

    const admDoor = new THREE.Mesh(
      new THREE.BoxGeometry(1.8, 2.8, 0.2),
      new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.4 })
    );
    admDoor.position.set(0, 2.2, 3.8);
    adminGroup.add(admDoor);

    const admSign = new THREE.Mesh(
      new THREE.BoxGeometry(5.2, 0.9, 0.2),
      new THREE.MeshStandardMaterial({ map: makeSignTexture('#0f1e36', '#fbbf24', 'ADMIN & BURSAR HALL') })
    );
    admSign.position.set(0, 5.1, 3.9);
    adminGroup.add(admSign);
    registerClickable(adminGroup, 'admin_block');
    scene.add(adminGroup);

    // I. NEW ZONE 2: KG 1–3 PLAYLAND & STUDIO (-29, 0, 12)
    const kgGroup = new THREE.Group();
    kgGroup.position.set(-29, 0, 12);

    const kgPad = new THREE.Mesh(
      new THREE.BoxGeometry(11.5, 0.25, 9),
      new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.9 })
    );
    kgPad.position.y = 0.125;
    kgGroup.add(kgPad);

    const kgPavilion = new THREE.Mesh(
      new THREE.BoxGeometry(6.5, 3.8, 5.2),
      new THREE.MeshStandardMaterial({ color: 0xfdf2f8, roughness: 0.5 })
    );
    kgPavilion.position.set(-1.6, 2.1, -1.2);
    kgPavilion.castShadow = !isSoftwareGl;
    kgGroup.add(kgPavilion);

    const kgRoof = new THREE.Mesh(
      new THREE.ConeGeometry(5.2, 2.2, 4),
      new THREE.MeshStandardMaterial({ color: 0xec4899, roughness: 0.45 })
    );
    kgRoof.position.set(-1.6, 5.1, -1.2);
    kgRoof.rotation.y = Math.PI / 4;
    kgRoof.castShadow = !isSoftwareGl;
    kgGroup.add(kgRoof);

    // Colorful KG Windows
    const kgWin = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.4, 0.2), windowMat);
    kgWin.position.set(-3.1, 2.3, 1.45);
    const kgWin2 = kgWin.clone();
    kgWin2.position.set(-0.1, 2.3, 1.45);
    kgGroup.add(kgWin, kgWin2);

    // Playground Swing Set A-frame
    const swingFrameMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.5, roughness: 0.35 });
    const sBar = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 3.6), swingFrameMat);
    sBar.rotation.z = Math.PI / 2;
    sBar.position.set(3.4, 2.6, 0.5);
    const sLeg1 = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.8), swingFrameMat);
    sLeg1.position.set(1.8, 1.4, 0.5);
    const sLeg2 = sLeg1.clone();
    sLeg2.position.set(5.0, 1.4, 0.5);
    kgGroup.add(sBar, sLeg1, sLeg2);

    // Slide & Sandpit
    const slide = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 0.2, 3.2),
      new THREE.MeshStandardMaterial({ color: 0x06b6d4, roughness: 0.2 })
    );
    slide.position.set(3.4, 1.2, -2.4);
    slide.rotation.x = 0.5;
    const sandpit = new THREE.Mesh(
      new THREE.BoxGeometry(3.4, 0.3, 2.4),
      new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.95 })
    );
    sandpit.position.set(0.5, 0.3, 2.8);
    kgGroup.add(slide, sandpit);

    const kgSign = new THREE.Mesh(
      new THREE.BoxGeometry(4.5, 0.85, 0.2),
      new THREE.MeshStandardMaterial({ map: makeSignTexture('#9d174d', '#fbcfe8', 'KG 1-3 PLAYLAND') })
    );
    kgSign.position.set(-1.6, 3.8, 1.55);
    kgGroup.add(kgSign);
    registerClickable(kgGroup, 'kg_playland');
    scene.add(kgGroup);

    // J. NEW ZONE 3: CAFETERIA DINING HALL & STUDENT CLINIC (29, 0, 12)
    const cafeteriaGroup = new THREE.Group();
    cafeteriaGroup.position.set(29, 0, 12);

    const cafBase = new THREE.Mesh(
      new THREE.BoxGeometry(12, 0.6, 8.5),
      new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.7 })
    );
    cafBase.position.y = 0.3;
    cafeteriaGroup.add(cafBase);

    const cafHall = new THREE.Mesh(
      new THREE.BoxGeometry(7.2, 4.6, 7.2),
      new THREE.MeshStandardMaterial({ color: 0xfff7ed, roughness: 0.55 })
    );
    cafHall.position.set(-1.8, 2.9, 0);
    cafHall.castShadow = !isSoftwareGl;
    cafeteriaGroup.add(cafHall);

    const cafRoof = new THREE.Mesh(
      new THREE.BoxGeometry(7.8, 0.6, 7.8),
      new THREE.MeshStandardMaterial({ color: 0xc2410c, roughness: 0.5 })
    );
    cafRoof.position.set(-1.8, 5.5, 0);
    cafeteriaGroup.add(cafRoof);

    // Clinic Annex (with Red Cross emblem)
    const clinicAnnex = new THREE.Mesh(
      new THREE.BoxGeometry(3.8, 4.0, 6.2),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 })
    );
    clinicAnnex.position.set(3.8, 2.6, 0);
    clinicAnnex.castShadow = !isSoftwareGl;
    cafeteriaGroup.add(clinicAnnex);

    const crossMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.3 });
    const crossH = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.38, 0.15), crossMat);
    crossH.position.set(3.8, 3.6, 3.15);
    const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.38, 1.3, 0.15), crossMat);
    crossV.position.set(3.8, 3.6, 3.15);
    cafeteriaGroup.add(crossH, crossV);

    const cafSign = new THREE.Mesh(
      new THREE.BoxGeometry(5.6, 0.9, 0.2),
      new THREE.MeshStandardMaterial({ map: makeSignTexture('#7c2d12', '#fed7aa', 'CAFETERIA & CLINIC') })
    );
    cafSign.position.set(-1.8, 4.4, 3.7);
    cafeteriaGroup.add(cafSign);
    registerClickable(cafeteriaGroup, 'cafeteria_clinic');
    scene.add(cafeteriaGroup);

    // K. NEW ZONE 4: ODAA CULTURAL PLAZA & AMPHITHEATER (0, 0, -13)
    const odaaGroup = new THREE.Group();
    odaaGroup.position.set(0, 0, -13);

    const plazaBase = new THREE.Mesh(
      new THREE.CylinderGeometry(6.8, 7.2, 0.35, 28),
      new THREE.MeshStandardMaterial({ color: 0xd6d3d1, roughness: 0.85 })
    );
    plazaBase.position.y = 0.175;
    plazaBase.receiveShadow = !isSoftwareGl;
    odaaGroup.add(plazaBase);

    // Semicircular tiered stone seats
    const tierMat = new THREE.MeshStandardMaterial({ color: 0x78716c, roughness: 0.8 });
    [4.4, 5.4, 6.3].forEach((radius, idx) => {
      const arc = new THREE.Mesh(
        new THREE.CylinderGeometry(radius, radius, 0.5 + idx * 0.45, 20, 1, false, Math.PI * 0.75, Math.PI * 1.5),
        tierMat
      );
      arc.position.y = (0.5 + idx * 0.45) / 2 + 0.35;
      odaaGroup.add(arc);
    });

    // Sacred Odaa Tree at center of Amphitheater
    const odaaTrunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.7, 3.8, 10),
      new THREE.MeshStandardMaterial({ color: 0x4a2e18, roughness: 0.9 })
    );
    odaaTrunk.position.y = 2.2;
    odaaTrunk.castShadow = !isSoftwareGl;
    odaaGroup.add(odaaTrunk);

    const odaaCanopy1 = new THREE.Mesh(
      new THREE.CylinderGeometry(4.2, 3.2, 1.3, 12),
      new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.7 })
    );
    odaaCanopy1.position.y = 4.4;
    odaaCanopy1.castShadow = !isSoftwareGl;
    const odaaCanopy2 = new THREE.Mesh(
      new THREE.CylinderGeometry(2.8, 3.6, 1.1, 12),
      new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.65 })
    );
    odaaCanopy2.position.y = 5.4;
    odaaGroup.add(odaaCanopy1, odaaCanopy2);

    const odaaSign = new THREE.Mesh(
      new THREE.BoxGeometry(4.8, 0.85, 0.2),
      new THREE.MeshStandardMaterial({ map: makeSignTexture('#14532d', '#fde047', 'GALMA ODAA • PLAZA') })
    );
    odaaSign.position.set(0, 1.2, 6.2);
    odaaGroup.add(odaaSign);
    registerClickable(odaaGroup, 'odaa_amphitheater');
    scene.add(odaaGroup);

    // L. ETHIOPIAN & OROMIA FLAG POLE IN FRONT PLAZA
    const flagGroup = new THREE.Group();
    flagGroup.position.set(0, 0, 10);
    const flagBase = new THREE.Mesh(
      new THREE.CylinderGeometry(1.8, 2.2, 0.6, 16),
      new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.7 })
    );
    flagBase.position.y = 0.3;
    flagGroup.add(flagBase);

    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.1, 10, 12),
      new THREE.MeshStandardMaterial({ color: 0xd1d5db, metalness: 0.9, roughness: 0.2 })
    );
    pole.position.y = 5.3;
    flagGroup.add(pole);

    const flagCanvas = document.createElement('canvas');
    flagCanvas.width = 128;
    flagCanvas.height = 80;
    const fCtx = flagCanvas.getContext('2d')!;
    fCtx.fillStyle = '#15803d';
    fCtx.fillRect(0, 0, 128, 27);
    fCtx.fillStyle = '#facc15';
    fCtx.fillRect(0, 27, 128, 26);
    fCtx.fillStyle = '#dc2626';
    fCtx.fillRect(0, 53, 128, 27);
    const flagTex = new THREE.CanvasTexture(flagCanvas);
    flagTex.colorSpace = THREE.SRGBColorSpace;
    createdTextures.push(flagTex);
    const flagMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(2.4, 1.5),
      new THREE.MeshStandardMaterial({ map: flagTex, side: THREE.DoubleSide })
    );
    flagMesh.position.set(1.25, 9.4, 0);
    flagGroup.add(flagMesh);
    scene.add(flagGroup);

    // M. PERIMETER ACACIA & EUCALYPTUS GROVE
    const treeGroup = new THREE.Group();
    const treeTrunkMat = new THREE.MeshStandardMaterial({ color: 0x4a2e18, roughness: 0.9 });
    const foliageMat1 = new THREE.MeshStandardMaterial({ color: 0x2e6930, roughness: 0.7 });
    const foliageMat2 = new THREE.MeshStandardMaterial({ color: 0x3d8540, roughness: 0.65 });

    const createAcaciaTree = (x: number, z: number, scale = 1) => {
      const tree = new THREE.Group();
      tree.position.set(x, 0, z);
      tree.scale.set(scale, scale, scale);
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.45, 4.5, 8), treeTrunkMat);
      trunk.position.y = 2.25;
      trunk.castShadow = !isSoftwareGl;
      const f1 = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 2.5, 1.2, 8), foliageMat1);
      f1.position.y = 4.8;
      f1.castShadow = !isSoftwareGl;
      const f2 = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.8, 1.0, 8), foliageMat2);
      f2.position.y = 5.8;
      f2.castShadow = !isSoftwareGl;
      tree.add(trunk, f1, f2);
      return tree;
    };

    const treeCoords = [
      [-55, 15], [-58, 0], [-55, -15], [-50, -35], [-45, 30],
      [55, 15], [58, 0], [55, -15], [50, -35], [45, 30],
      [-7, 20], [7, 20], [-20, 22], [20, 22],
      [-38, 24], [38, 24], [-30, -45], [0, -48], [30, -48]
    ];
    treeCoords.forEach(([tx, tz], i) => {
      treeGroup.add(createAcaciaTree(tx, tz, 0.8 + (i % 5) * 0.1));
    });
    scene.add(treeGroup);

    // N. THREE.Raycaster INTERACTION (Click building to focus + throttled hover cursor)
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDownPos: { x: number; y: number } | null = null;
    let lastHoverTime = 0;

    const getHitHotspotId = (clientX: number, clientY: number): string | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(clickableGroups, true);
      if (hits.length === 0) return null;
      return (hits[0].object.userData?.hotspotId as string) || null;
    };

    const handlePointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (!pointerDownPos) return;
      const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      pointerDownPos = null;
      if (dist > 6) return;
      const hotspotId = getHitHotspotId(e.clientX, e.clientY);
      if (!hotspotId) return;
      const matched = CAMPUS_3D_HOTSPOTS.find((h) => h.id === hotspotId);
      if (matched) {
        handleSelectHotspot(matched);
      }
    };

    const handlePointerMove = (e: PointerEvent) => {
      const now = performance.now();
      if (now - lastHoverTime < 55) return;
      lastHoverTime = now;
      const hitId = getHitHotspotId(e.clientX, e.clientY);
      renderer.domElement.style.cursor = hitId ? 'pointer' : 'grab';
    };

    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);
    renderer.domElement.addEventListener('pointermove', handlePointerMove);

    // WebGL Context Lost / Restored handling
    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const handleContextRestored = () => {
      setContextLost(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    // O. Animation Loop with THREE.MathUtils.damp & Software WebGL pacing
    let frameId = 0;
    let disposed = false;
    let pacingTimeout: ReturnType<typeof setTimeout> | null = null;
    const clock = new THREE.Clock();

    const tick = () => {
      if (disposed) return;
      const delta = Math.min(clock.getDelta(), 0.1);
      const elapsed = clock.getElapsedTime();

      if (isTransitioning.current) {
        const lambda = 4.5;
        camera.position.x = THREE.MathUtils.damp(camera.position.x, targetCamPos.current.x, lambda, delta);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, targetCamPos.current.y, lambda, delta);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, targetCamPos.current.z, lambda, delta);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, targetLookAt.current.x, lambda, delta);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, targetLookAt.current.y, lambda, delta);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, targetLookAt.current.z, lambda, delta);

        if (
          camera.position.distanceTo(targetCamPos.current) < 0.25 &&
          controls.target.distanceTo(targetLookAt.current) < 0.25
        ) {
          isTransitioning.current = false;
        }
      }

      flagMesh.rotation.y = Math.sin(elapsed * 3) * 0.12;
      controls.autoRotate = autoRotateRef.current && !isTransitioning.current;
      controls.autoRotateSpeed = 0.75;
      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        pacingTimeout = setTimeout(() => {
          if (!disposed) frameId = requestAnimationFrame(tick);
        }, 45);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    frameId = requestAnimationFrame(tick);

    const handleResize = () => {
      if (!container || disposed) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      disposed = true;
      window.removeEventListener('resize', handleResize);
      if (pacingTimeout) clearTimeout(pacingTimeout);
      cancelAnimationFrame(frameId);
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      renderer.domElement.removeEventListener('pointermove', handlePointerMove);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);

      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).geometry) {
          (obj as THREE.Mesh).geometry.dispose();
        }
        const mat = (obj as THREE.Mesh).material;
        if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
        else if (mat) mat.dispose();
      });
      createdTextures.forEach((t) => t.dispose());
      controls.dispose();
      renderer.dispose();
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center bg-black/85 overflow-hidden ${
        isFullscreen ? 'p-0' : 'p-2 sm:p-5'
      }`}
    >
      <div
        className={`bg-slate-900 border border-slate-700 w-full flex flex-col overflow-hidden relative shadow-2xl ${
          isFullscreen ? 'h-full rounded-none' : 'max-w-7xl h-[92vh] rounded-3xl'
        }`}
      >
        {/* TOP COMPACT CONTROL BAR (No backdrop-blur over WebGL) */}
        <div className="absolute top-3 left-3 right-3 z-20 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
          <div className="pointer-events-auto flex items-center gap-3 bg-slate-900/95 border border-slate-700 px-3.5 py-2 rounded-xl text-white">
            <div className="w-9 h-9 rounded-lg bg-amber-500 flex items-center justify-center shrink-0">
              <Compass className="w-5 h-5 text-slate-950" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-bold tracking-tight text-white">
                  Daawwannaa Mooraa 3D · {CHILIMO_INFO.name}
                </h2>
                <span className="hidden md:inline-flex items-center gap-1 text-[10px] font-medium text-emerald-300">
                  <MousePointerClick className="w-3 h-3" />
                  <span>Gamoo tuqii daawwadhu</span>
                </span>
              </div>
              <p className="text-[11px] text-slate-400 tabular-nums">
                Burayu Campus · {CAMPUS_3D_HOTSPOTS.length} Interactive Zones
              </p>
            </div>
          </div>

          <div className="pointer-events-auto flex items-center gap-1.5 bg-slate-900/95 border border-slate-700 p-1.5 rounded-xl text-white">
            <div className="flex items-center gap-1 bg-slate-800 p-1 rounded-lg text-xs">
              <button
                type="button"
                onClick={() => setTimeOfDay('day')}
                className={`px-2 py-1 rounded flex items-center gap-1 font-semibold cursor-pointer ${
                  timeOfDay === 'day' ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:text-white'
                }`}
                title="Ganama (Day)"
              >
                <Sun className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Ganama</span>
              </button>
              <button
                type="button"
                onClick={() => setTimeOfDay('sunset')}
                className={`px-2 py-1 rounded flex items-center gap-1 font-semibold cursor-pointer ${
                  timeOfDay === 'sunset' ? 'bg-amber-600 text-white' : 'text-slate-300 hover:text-white'
                }`}
                title="Dhiha (Sunset)"
              >
                <Sunset className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Dhiha</span>
              </button>
              <button
                type="button"
                onClick={() => setTimeOfDay('night')}
                className={`px-2 py-1 rounded flex items-center gap-1 font-semibold cursor-pointer ${
                  timeOfDay === 'night' ? 'bg-indigo-600 text-white' : 'text-slate-300 hover:text-white'
                }`}
                title="Halkan (Night Lights)"
              >
                <Moon className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Halkan</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setAutoRotate(!autoRotate)}
              className={`p-2 rounded-lg border cursor-pointer ${
                autoRotate
                  ? 'bg-emerald-600/30 text-emerald-300 border-emerald-500/40'
                  : 'bg-slate-800 text-slate-400 border-slate-700 hover:text-white'
              }`}
              title="Naanneessi (Auto Rotate)"
            >
              <RotateCw className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setIsFullscreen(!isFullscreen)}
              className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700 cursor-pointer"
              title="Fullscreen"
            >
              {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg bg-rose-600/25 hover:bg-rose-600/40 text-rose-200 border border-rose-500/40 cursor-pointer"
              title="Cufi (Close)"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 3D CANVAS CONTAINER (Full unobstructed viewport) */}
        <div ref={mountRef} className="w-full h-full relative" />

        {/* WebGL Context Lost Fallback */}
        {contextLost && (
          <div className="absolute inset-0 z-30 bg-slate-950/90 flex flex-col items-center justify-center text-white p-6 text-center">
            <AlertTriangle className="w-10 h-10 text-amber-400 mb-3" />
            <h3 className="font-bold text-base">3D Viewport Paused (WebGL Context Lost)</h3>
            <p className="text-xs text-slate-300 mt-1 max-w-md">
              Graphics context is restoring. Close and reopen if needed.
            </p>
          </div>
        )}

        {/* COLLAPSIBLE BOTTOM CONTROL DOCK (Houses hotspot presets + active building details) */}
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 w-full max-w-5xl px-3 pointer-events-none">
          <div className="bg-slate-900/95 border border-slate-700 rounded-2xl p-2.5 pointer-events-auto">
            <div className="flex items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2 text-slate-200 font-bold min-w-0">
                <MapPin className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span className="truncate">{activeHotspot.nameOromo}</span>
              </div>
              <button
                type="button"
                onClick={() => setIsControlsCollapsed(!isControlsCollapsed)}
                className="text-slate-300 hover:text-white flex items-center gap-1 font-semibold text-[11px] shrink-0 cursor-pointer"
              >
                {isControlsCollapsed ? (
                  <>
                    <ChevronUp className="w-3.5 h-3.5" />
                    <span>Bani (Expand)</span>
                  </>
                ) : (
                  <>
                    <ChevronDown className="w-3.5 h-3.5" />
                    <span>Dhaabi (Collapse)</span>
                  </>
                )}
              </button>
            </div>

            {!isControlsCollapsed && (
              <div className="mt-2 space-y-2 border-t border-slate-800 pt-2">
                {/* Active Zone Compact Summary */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] text-slate-300">
                  <p className="line-clamp-1 sm:max-w-2xl text-slate-300">{activeHotspot.description}</p>
                  <div className="flex items-center gap-3 text-slate-400 shrink-0">
                    <span className="inline-flex items-center gap-1">
                      <User className="w-3 h-3 text-amber-400" />
                      {activeHotspot.leadPerson}
                    </span>
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <Clock className="w-3 h-3 text-emerald-400" />
                      {activeHotspot.operationalHours}
                    </span>
                  </div>
                </div>

                {/* Hotspot Preset Switcher Strip */}
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                  {CAMPUS_3D_HOTSPOTS.map((h) => {
                    const isActive = h.id === activeHotspotId;
                    return (
                      <button
                        type="button"
                        key={h.id}
                        onClick={() => handleSelectHotspot(h)}
                        className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold whitespace-nowrap flex items-center gap-1.5 cursor-pointer transition-colors ${
                          isActive
                            ? 'bg-amber-500 text-slate-950 font-bold'
                            : 'bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white border border-slate-700'
                        }`}
                      >
                        <Camera className={`w-3 h-3 ${isActive ? 'text-slate-950' : 'text-amber-400'}`} />
                        <span>{h.nameOromo.split('(')[0].trim()}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
