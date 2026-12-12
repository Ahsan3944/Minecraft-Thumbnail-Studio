import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { TransformControls } from 'three/addons/controls/TransformControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { OBJExporter } from 'three/addons/exporters/OBJExporter.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  Axis3d,
  Blocks,
  Box,
  Camera,
  Eye,
  Focus,
  Frame,
  Grid3x3,
  Lock,
  Move,
  RotateCcw,
  Rotate3d,
  Scaling,
  Shuffle,
  SquareDashed,
  User,
  Users,
  Video,
} from 'lucide-react';
import { useStudioStore } from '../store/useStudioStore';
import { CameraDirectorPanel } from './CameraDirectorPanel';
import {
  computeCharacterCameraPreset,
  computeInPlaceCameraLook,
  computePhysicalCameraMove,
  computePositionFromSpherical,
  computeSphericalFromPose,
  type CameraDirectorPresetId,
} from '../engine/cameraDirectorMath';
import {
  buildCharacterRig,
  buildEditableModelCubeMesh,
  type CharacterRigHandles,
} from '../engine/minecraftCharacterRig';
import {
  buildCatalogAssetMesh,
  getCatalogAssetById,
  onOfficialCatalogTextureLoaded,
  type OfficialTextureLookup,
} from '../engine/assetCatalog';
import {
  applyEnchantmentOverlayToGroup,
  onOfficialGlintLoaded,
} from '../engine/enchantmentShader';
import { onOfficialArmorTrimLoaded } from '../engine/minecraftArmorTexture';
import { OFFICIAL_MOJANG_BASE_PACK_ID } from '../engine/officialMojangAssets';
import { MC_PIXEL } from '../engine/minecraftSkinUV';
import { buildOfficialTextureRegistry } from '../engine/resourcePackImporter';
import {
  buildBackgroundWorldGroup,
  createDefaultAtmosphere,
  createDefaultBackdropImage,
  getExportDimensionsForAspect,
  SKY_PRESET_CONFIGS,
} from '../engine/backgroundBuilder';
import {
  buildBackgroundArmyCrowdGroup,
  buildMinecraftSkyWorld,
  onSkyWorldTextureLoaded,
  type BuiltArmyCrowd,
  type BuiltSkyWorld,
} from '../engine/minecraftSkyWorld';
import {
  computeCharacterGroupCentroid,
  computeTransformedCharacterGroup,
  type CharacterTransformSnapshot,
} from '../engine/cameraAndGroupUtils';
import {
  buildMobRig,
  getMobCatalogDef,
  onOfficialMobTextureLoaded,
  updateMobLiveAnimation,
  type BuiltMobRig,
} from '../engine/minecraftMobRig';
import { evaluateMobBehaviorState } from '../engine/mobBehaviorEngine';
import {
  buildBreakablePropGroup,
  onOfficialParticleLoaded,
  updateBreakablePropAnimation,
  type BuiltBreakableProp,
} from '../engine/destroyStageEngine';
import { setGunEnvironmentMap } from '../engine/minecraftGunModels';
import type {
  BackdropImageSettings,
  BackgroundAtmosphereSettings,
  BoneName,
  CameraFrameAspect,
  CameraGridStyle,
  CameraRigState,
  CameraViewPreset,
} from '../types/studio';

const _box3 = new THREE.Box3();
const _groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const _planeHit = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function buildTintedTextureFromImage(
  img: HTMLImageElement,
  tintHex?: string,
  overlayImg?: HTMLImageElement | null
): THREE.CanvasTexture {
  const w = Math.max(16, img.naturalWidth || img.width || 16);
  const h = Math.max(16, img.naturalHeight || img.height || 16);
  // If animated strip (e.g. water/lava/portal 16x512), crop the top square frame (w x w)
  const frameH = h > w && h % w === 0 ? w : h;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = frameH;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(img, 0, 0, w, frameH, 0, 0, w, frameH);

  if (tintHex?.startsWith('#GRASS_OVERLAY#')) {
    if (overlayImg) {
      const rawHex = tintHex.slice('#GRASS_OVERLAY#'.length) || '#79C05A';
      const ovHex = rawHex.startsWith('#') ? rawHex : `#${rawHex}`;
      const ovCanvas = document.createElement('canvas');
      ovCanvas.width = w;
      ovCanvas.height = frameH;
      const ovCtx = ovCanvas.getContext('2d')!;
      ovCtx.imageSmoothingEnabled = false;
      ovCtx.drawImage(overlayImg, 0, 0, w, frameH, 0, 0, w, frameH);
      const tint = new THREE.Color(ovHex);
      const ovData = ovCtx.getImageData(0, 0, w, frameH);
      const d = ovData.data;
      for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3] === 0) continue;
        d[i] = Math.min(255, Math.round(d[i] * tint.r));
        d[i + 1] = Math.min(255, Math.round(d[i + 1] * tint.g));
        d[i + 2] = Math.min(255, Math.round(d[i + 2] * tint.b));
      }
      ovCtx.putImageData(ovData, 0, 0);
      ctx.drawImage(ovCanvas, 0, 0);
    }
  } else if (tintHex) {
    const tint = new THREE.Color(tintHex);
    const imgData = ctx.getImageData(0, 0, w, frameH);
    const data = imgData.data;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] === 0) continue;
      data[i] = Math.min(255, Math.round(data[i] * tint.r));
      data[i + 1] = Math.min(255, Math.round(data[i + 1] * tint.g));
      data[i + 2] = Math.min(255, Math.round(data[i + 2] * tint.b));
    }
    ctx.putImageData(imgData, 0, 0);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

function aspectStringToRatio(aspect: CameraFrameAspect): number {
  if (aspect === '9:16') return 9 / 16;
  if (aspect === '1:1') return 1;
  if (aspect === '4:3') return 4 / 3;
  if (aspect === '21:9') return 21 / 9;
  return 16 / 9;
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const r = parseInt(full.slice(0, 2), 16) || 0;
  const g = parseInt(full.slice(2, 4), 16) || 0;
  const b = parseInt(full.slice(4, 6), 16) || 0;
  return `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, alpha))})`;
}

function loadImageElement(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawSmokeLayerOn2D(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  atmo: BackgroundAtmosphereSettings
) {
  if (atmo.smokeDensity <= 0.01) return;
  const density = Math.max(0, Math.min(1, atmo.smokeDensity));
  const smokeH = Math.max(0.15, Math.min(1, atmo.smokeHeight)) * h;
  const baseY = h;

  ctx.save();
  // Horizon rising atmospheric mist
  const grad = ctx.createLinearGradient(0, baseY - smokeH, 0, baseY);
  grad.addColorStop(0, hexToRgba(atmo.smokeColor, 0));
  grad.addColorStop(0.55, hexToRgba(atmo.smokeColor, density * 0.36));
  grad.addColorStop(1, hexToRgba(atmo.smokeColor, density * 0.72));
  ctx.fillStyle = grad;
  ctx.fillRect(0, baseY - smokeH, w, smokeH);

  // Soft volumetric smoke clouds across lower third
  const puffs: Array<[number, number, number]> = [
    [0.18, 0.92, 0.36],
    [0.48, 0.88, 0.42],
    [0.82, 0.94, 0.38],
    [0.32, 0.78, 0.28],
    [0.68, 0.8, 0.3],
  ];
  for (const [px, py, rad] of puffs) {
    const cx = px * w;
    const cy = h - (1 - py) * smokeH * 1.45;
    const r = rad * Math.max(w, h) * 0.48;
    const rg = ctx.createRadialGradient(cx, cy, r * 0.06, cx, cy, r);
    rg.addColorStop(0, hexToRgba(atmo.smokeColor, density * 0.42));
    rg.addColorStop(0.55, hexToRgba(atmo.smokeColor, density * 0.16));
    rg.addColorStop(1, hexToRgba(atmo.smokeColor, 0));
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, w, h);
  }
  ctx.restore();
}

function drawColorAndVignetteOn2D(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  atmo: BackgroundAtmosphereSettings
) {
  if (atmo.tintOpacity > 0.01) {
    ctx.save();
    ctx.globalCompositeOperation = atmo.tintBlendMode as GlobalCompositeOperation;
    ctx.globalAlpha = Math.max(0, Math.min(0.85, atmo.tintOpacity));
    ctx.fillStyle = atmo.tintColor;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }
  if (atmo.vignette > 0.01) {
    ctx.save();
    const cx = w / 2;
    const cy = h / 2;
    const outerR = Math.hypot(cx, cy);
    const vig = ctx.createRadialGradient(cx, cy, outerR * 0.38, cx, cy, outerR);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, `rgba(0,0,0,${Math.max(0, Math.min(0.85, atmo.vignette))})`);
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }
}

export const Viewport3D: React.FC = () => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const backdropImgRef = useRef<HTMLImageElement | null>(null);
  const [contextLost, setContextLost] = useState(false);
  const [viewportSize, setViewportSize] = useState<{ w: number; h: number }>({ w: 960, h: 600 });

  const transformMode = useStudioStore((s) => s.transformMode);
  const transformSpace = useStudioStore((s) => s.transformSpace);
  const cameraProjection = useStudioStore((s) => s.cameraProjection);
  const showGrid = useStudioStore((s) => s.showGrid);
  const showAxes = useStudioStore((s) => s.showAxes);
  const transparentBackground = useStudioStore((s) => s.transparentBackground);
  const selection = useStudioStore((s) => s.selection);
  const bgBuilderActive = useStudioStore((s) => s.bgBuilderActive);
  const bgToolMode = useStudioStore((s) => s.bgToolMode);
  const bgBlockCount = useStudioStore((s) => s.backgroundWorld.blocks.length);
  const bgVisible = useStudioStore((s) => s.backgroundWorld.visible);
  const bgSkyPreset = useStudioStore((s) => s.backgroundWorld.skyPreset);
  const backdropImage =
    useStudioStore((s) => s.backgroundWorld.backdropImage) ?? createDefaultBackdropImage();
  const atmosphere =
    useStudioStore((s) => s.backgroundWorld.atmosphere) ?? createDefaultAtmosphere();
  const cameraFrame = useStudioStore((s) => s.cameraFrame);
  const cameraDirectorOpen = useStudioStore((s) => s.cameraDirectorOpen);
  const cameraLocked = useStudioStore((s) => s.cameraLocked);

  const selectionScope = useStudioStore((s) => s.selectionScope);
  const characterCount = useStudioStore((s) => s.characters.length);
  const setSelection = useStudioStore((s) => s.setSelection);
  const selectCharacterGroup = useStudioStore((s) => s.selectCharacterGroup);
  const applyRandomCameraAngle = useStudioStore((s) => s.applyRandomCameraAngle);
  const toggleCameraDirector = useStudioStore((s) => s.toggleCameraDirector);
  const setSelectionScope = useStudioStore((s) => s.setSelectionScope);
  const setTransformMode = useStudioStore((s) => s.setTransformMode);
  const setTransformSpace = useStudioStore((s) => s.setTransformSpace);
  const setCameraProjection = useStudioStore((s) => s.setCameraProjection);
  const requestCameraView = useStudioStore((s) => s.requestCameraView);
  const toggleGrid = useStudioStore((s) => s.toggleGrid);
  const toggleAxes = useStudioStore((s) => s.toggleAxes);
  const toggleTransparentBackground = useStudioStore((s) => s.toggleTransparentBackground);
  const updateCameraFrame = useStudioStore((s) => s.updateCameraFrame);
  const setActiveModal = useStudioStore((s) => s.setActiveModal);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const width = Math.max(container.clientWidth, 640);
    const height = Math.max(container.clientHeight, 400);

    // True-Color Minecraft Renderer: NoToneMapping preserves 100% accurate vibrant PNG pixel colors!
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: true,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.toneMappingExposure = 1.0;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setClearColor(0x131720, 1);

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => {
      setContextLost(false);
      requestRender();
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x131720);
    // Explicitly no RoomEnvironment IBL glaze so skin & block colors never fade or wash out!
    scene.environment = null;

    // Isolated studio PMREM map used ONLY by metallic 3D firearms (never attached to scene.environment)
    let gunEnvRT: THREE.WebGLRenderTarget | null = null;
    try {
      const pmrem = new THREE.PMREMGenerator(renderer);
      const roomEnv = new RoomEnvironment();
      gunEnvRT = pmrem.fromScene(roomEnv, 0.04);
      setGunEnvironmentMap(gunEnvRT.texture);
      roomEnv.dispose();
      pmrem.dispose();
    } catch {
      setGunEnvironmentMap(null);
    }

    // Cameras (Perspective + Orthographic) — far=420 covers full 144-block Ethereal city without clipping
    const perspCamera = new THREE.PerspectiveCamera(
      useStudioStore.getState().cameraFov || 48,
      width / height,
      0.05,
      420
    );
    perspCamera.position.set(-2.6, 2.3, 9.8);

    const orthoFrustum = 3.2;
    const aspect = width / height;
    const orthoCamera = new THREE.OrthographicCamera(
      (-orthoFrustum * aspect) / 2,
      (orthoFrustum * aspect) / 2,
      orthoFrustum / 2,
      -orthoFrustum / 2,
      -90,
      240
    );
    orthoCamera.position.copy(perspCamera.position);

    let activeCamera: THREE.PerspectiveCamera | THREE.OrthographicCamera = perspCamera;

    // Calibrated True-Color Official Minecraft Lighting (designed for NoToneMapping):
    // Peak sunlit top intensity ~1.08 (never clips/washes Raw Gold, Moss, Shroomlight, Lava, or Crying Obsidian)
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.56);
    scene.add(ambientLight);

    const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x4a4036, 0.26);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff8ec, 0.58);
    keyLight.position.set(18, 32, 22);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 95;
    keyLight.shadow.camera.left = -26;
    keyLight.shadow.camera.right = 26;
    keyLight.shadow.camera.top = 26;
    keyLight.shadow.camera.bottom = -26;
    keyLight.shadow.bias = -0.0004;
    keyLight.shadow.normalBias = 0.025;
    scene.add(keyLight);
    scene.add(keyLight.target);

    const fillLight = new THREE.DirectionalLight(0xdbeafe, 0.16);
    fillLight.position.set(-16, 14, -18);
    scene.add(fillLight);

    function syncKeyLightToTarget(targetVec: THREE.Vector3) {
      keyLight.target.position.copy(targetVec);
      keyLight.position.set(targetVec.x + 18, targetVec.y + 32, targetVec.z + 22);
      keyLight.target.updateMatrixWorld();
    }

    // Spacious 64x64 Dual-Tier Minecraft Block Floor Plate (1-block fine grid + 8-block chunk grid + border)
    const gridHelper = new THREE.Group();
    gridHelper.name = 'UltraOP_StudioFloorPlate';
    const fineGrid = new THREE.GridHelper(64, 64, 0x38465d, 0x1e2636);
    fineGrid.position.y = -0.002;
    const majorGrid = new THREE.GridHelper(64, 8, 0x566c8f, 0x33435d);
    majorGrid.position.y = 0.0;
    const borderHalf = 32;
    const borderPts = [
      new THREE.Vector3(-borderHalf, 0.002, -borderHalf),
      new THREE.Vector3(borderHalf, 0.002, -borderHalf),
      new THREE.Vector3(borderHalf, 0.002, borderHalf),
      new THREE.Vector3(-borderHalf, 0.002, borderHalf),
    ];
    const borderGeo = new THREE.BufferGeometry().setFromPoints(borderPts);
    const borderMat = new THREE.LineBasicMaterial({ color: 0x4b6282 });
    const borderLoop = new THREE.LineLoop(borderGeo, borderMat);
    gridHelper.add(fineGrid, majorGrid, borderLoop);
    scene.add(gridHelper);

    const axesHelper = new THREE.AxesHelper(1.5);
    axesHelper.position.y = 0.004;
    scene.add(axesHelper);

    // Soft radial contact shadow under character feet
    const contactCanvas = document.createElement('canvas');
    contactCanvas.width = 128;
    contactCanvas.height = 128;
    const cctx = contactCanvas.getContext('2d')!;
    const grad = cctx.createRadialGradient(64, 64, 4, 64, 64, 60);
    grad.addColorStop(0, 'rgba(0,0,0,0.44)');
    grad.addColorStop(0.65, 'rgba(0,0,0,0.14)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    cctx.fillStyle = grad;
    cctx.fillRect(0, 0, 128, 128);
    const contactShadowTex = new THREE.CanvasTexture(contactCanvas);
    const contactShadowMat = new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.65,
    });
    const contactShadowGeo = new THREE.CircleGeometry(0.62, 28);
    contactShadowGeo.rotateX(-Math.PI / 2);

    // Separate Scene Roots:
    // 1. contentRoot: Characters, attachments, custom cubes, imported models
    const contentRoot = new THREE.Group();
    contentRoot.name = 'UltraOP_Scene';
    scene.add(contentRoot);

    // 2. backgroundRoot: Block-by-Block Minecraft Background World (separately toggleable & exportable!)
    const backgroundRoot = new THREE.Group();
    backgroundRoot.name = 'UltraOP_BackgroundWorld';
    scene.add(backgroundRoot);

    // 2b. skyWorldRoot: Procedural 3D Minecraft Sky Dome, 3D Blocky Clouds & Distant World Horizon
    const skyWorldRoot = new THREE.Group();
    skyWorldRoot.name = 'UltraOP_SkyWorldRoot';
    scene.add(skyWorldRoot);
    let builtSkyWorld: BuiltSkyWorld | null = null;
    let builtSkyWorldKey = '';

    // 2c. armyCrowdRoot: Real UV-mapped Minecraft Player Background Army Rally Crowd (up to 100 players!)
    const armyCrowdRoot = new THREE.Group();
    armyCrowdRoot.name = 'UltraOP_ArmyCrowdRoot';
    scene.add(armyCrowdRoot);
    let builtArmyCrowd: BuiltArmyCrowd | null = null;
    let builtArmyCrowdKey = '';

    // 2d. Shared pivot for moving/rotating/scaling ALL characters together as one group
    const charGroupPivot = new THREE.Object3D();
    charGroupPivot.name = 'UltraOP_CharGroupPivot';
    scene.add(charGroupPivot);
    let charGroupDragOrigin: {
      pivot: [number, number, number];
      snapshots: CharacterTransformSnapshot[];
    } | null = null;

    // 3. Ghost Preview Box for Block-by-Block Background Builder
    const ghostGroup = new THREE.Group();
    ghostGroup.visible = false;
    const ghostBoxGeo = new THREE.BoxGeometry(1.01, 1.01, 1.01);
    const ghostFillMat = new THREE.MeshBasicMaterial({
      color: 0x10b981,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    });
    const ghostFillMesh = new THREE.Mesh(ghostBoxGeo, ghostFillMat);
    const ghostEdgesGeo = new THREE.EdgesGeometry(ghostBoxGeo);
    const ghostWireMat = new THREE.LineBasicMaterial({ color: 0x34d399 });
    const ghostWire = new THREE.LineSegments(ghostEdgesGeo, ghostWireMat);
    ghostGroup.add(ghostFillMesh, ghostWire);
    scene.add(ghostGroup);

    let hoveredBgTarget: {
      x: number;
      y: number;
      z: number;
      eraseX?: number;
      eraseY?: number;
      eraseZ?: number;
    } | null = null;

    // OrbitControls & TransformControls (calibrated screen-space panning & smooth speed)
    const orbit = new OrbitControls(activeCamera as THREE.Camera, renderer.domElement);
    orbit.target.set(0.5, 3.2, -2.5);
    orbit.enableDamping = !isSoftwareGl;
    orbit.dampingFactor = 0.08;
    orbit.screenSpacePanning = true;
    orbit.rotateSpeed = 0.78;
    orbit.panSpeed = 0.85;
    orbit.zoomSpeed = 1.0;
    orbit.minDistance = 0.5;
    orbit.maxDistance = 120;
    orbit.enabled = !useStudioStore.getState().cameraLocked;
    orbit.update();
    syncKeyLightToTarget(orbit.target);

    const transformControls = new TransformControls(activeCamera, renderer.domElement);
    transformControls.setSize(0.8);
    const gizmoHelper = transformControls.getHelper();
    scene.add(gizmoHelper);

    let isDraggingGizmo = false;
    let gizmoDraggedSinceDown = false;
    let disposed = false;
    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let camTransition: {
      targetPos: THREE.Vector3;
      targetLook: THREE.Vector3;
    } | null = null;

    // Caches for decoded textures & official JAR/Resource Pack images
    const dataUrlTextureCache = new Map<string, THREE.Texture>();
    const decodedImageCache = new Map<string, HTMLImageElement>();
    const pendingImgUrls = new Set<string>();
    const tintedOfficialTexCache = new Map<string, THREE.Texture>();

    const gltfLoader = new GLTFLoader();
    const objLoader = new OBJLoader();
    const importedObjCache = new Map<string, THREE.Object3D>();

    const pendingTexUrls = new Set<string>();
    const placeholderTexCanvas = document.createElement('canvas');
    placeholderTexCanvas.width = 2;
    placeholderTexCanvas.height = 2;
    const pctx = placeholderTexCanvas.getContext('2d');
    if (pctx) {
      pctx.fillStyle = '#334155';
      pctx.fillRect(0, 0, 2, 2);
    }
    const sharedPlaceholderTex = new THREE.CanvasTexture(placeholderTexCanvas);
    sharedPlaceholderTex.magFilter = THREE.NearestFilter;
    sharedPlaceholderTex.minFilter = THREE.NearestFilter;
    sharedPlaceholderTex.colorSpace = THREE.SRGBColorSpace;

    let decodedImgGen = 0;
    let rebuildTimer: ReturnType<typeof setTimeout> | null = null;
    function scheduleRebuild() {
      if (disposed) return;
      if (rebuildTimer !== null) {
        clearTimeout(rebuildTimer);
      }
      // Batch bursts of incoming Mojang PNG textures into a single mesh rebuild
      // (flushes fast once all pending texture requests settle)
      const delayMs = pendingImgUrls.size === 0 && pendingTexUrls.size === 0 ? 25 : 220;
      rebuildTimer = setTimeout(() => {
        rebuildTimer = null;
        if (!disposed) rebuildSceneFromStore();
      }, delayMs);
    }

    function getDecodedImageFromDataUrl(url: string): HTMLImageElement | null {
      const existing = decodedImageCache.get(url);
      if (existing) return existing;
      if (!pendingImgUrls.has(url)) {
        pendingImgUrls.add(url);
        const img = new Image();
        img.onload = () => {
          pendingImgUrls.delete(url);
          if (disposed) return;
          decodedImageCache.set(url, img);
          decodedImgGen++;
          scheduleRebuild();
        };
        img.onerror = () => {
          pendingImgUrls.delete(url);
        };
        img.src = url;
      }
      return null;
    }

    function getTextureFromDataUrl(url: string, onLoaded?: () => void): THREE.Texture {
      const existing = dataUrlTextureCache.get(url);
      if (existing) return existing;

      if (!pendingTexUrls.has(url)) {
        pendingTexUrls.add(url);
        const img = new Image();
        img.onload = () => {
          pendingTexUrls.delete(url);
          if (disposed) return;
          const loadedTex = new THREE.Texture(img);
          loadedTex.magFilter = THREE.NearestFilter;
          loadedTex.minFilter = THREE.NearestFilter;
          loadedTex.colorSpace = THREE.SRGBColorSpace;
          loadedTex.generateMipmaps = false;
          loadedTex.needsUpdate = true;
          dataUrlTextureCache.set(url, loadedTex);
          decodedImageCache.set(url, img);
          decodedImgGen++;
          onLoaded?.();
          scheduleRebuild();
        };
        img.onerror = () => {
          pendingTexUrls.delete(url);
        };
        img.src = url;
      }
      return sharedPlaceholderTex;
    }

    function createOfficialTextureLookup(
      state: ReturnType<typeof useStudioStore.getState>
    ): OfficialTextureLookup | null {
      if (state.resourcePacks.filter((p) => p.enabled).length === 0) return null;
      const registry = buildOfficialTextureRegistry(state.resourcePacks);

      return {
        getItemImage: (itemKey: string) => {
          const url = registry.itemTextures[itemKey];
          if (!url) return null;
          return getDecodedImageFromDataUrl(url);
        },
        getBlockTexture: (blockTexKey: string, tintHex?: string) => {
          const url = registry.blockTextures[blockTexKey];
          if (!url) return null;
          let overlayImg: HTMLImageElement | null = null;
          let overlayReadyTag = '';
          if (tintHex?.startsWith('#GRASS_OVERLAY#')) {
            const ovUrl = registry.blockTextures['grass_block_side_overlay'];
            if (ovUrl) {
              overlayImg = getDecodedImageFromDataUrl(ovUrl);
              overlayReadyTag = overlayImg ? '::ov1' : '::ov0';
            }
          }
          const cacheKey = `${url}::${tintHex ?? ''}${overlayReadyTag}`;
          const cached = tintedOfficialTexCache.get(cacheKey);
          if (cached) return cached;
          const img = getDecodedImageFromDataUrl(url);
          if (!img) return null;
          const tex = buildTintedTextureFromImage(img, tintHex, overlayImg);
          tintedOfficialTexCache.set(cacheKey, tex);
          return tex;
        },
        getArmorImage: (material: string, layer: 1 | 2) => {
          const normMat = material === 'golden' ? 'gold' : material;
          const candidates =
            normMat === 'turtle'
              ? ['turtle_layer_1', 'turtle_scute_layer_1', 'turtle_layer_2']
              : [
                  `${normMat}_layer_${layer}`,
                  `${material}_layer_${layer}`,
                  `${normMat}_layer_1`,
                ];
          for (const key of candidates) {
            const url = registry.armorTextures[key];
            if (url) return getDecodedImageFromDataUrl(url);
          }
          return null;
        },
      };
    }

    // Track live Three.js handles for gizmo & raycasting
    const characterHandles = new Map<string, CharacterRigHandles>();
    const characterShadowMeshes = new Map<string, THREE.Mesh>();
    const attachmentHandles = new Map<string, THREE.Group>();
    const cubeHandles = new Map<string, THREE.Group>();
    const importedHandles = new Map<string, THREE.Group>();
    const mobHandles = new Map<string, BuiltMobRig>();
    const breakableHandles = new Map<string, BuiltBreakableProp>();
    const bgBlockHandles = new Map<string, THREE.Object3D>();
    let pickableObjects: THREE.Object3D[] = [];
    let hasActiveEnchantment = false;
    let hasActiveBreakingAnimation = false;
    let hasActiveMobAnimation = false;
    let hasLitNetherPortal = false;
    let latestOfficialLookup: OfficialTextureLookup | null = null;

    function syncSceneBackdrop(state: ReturnType<typeof useStudioStore.getState>) {
      const sky = SKY_PRESET_CONFIGS[state.backgroundWorld.skyPreset] ?? SKY_PRESET_CONFIGS.studio_dark;
      const hasCustomBackdropImg = Boolean(
        state.backgroundWorld.visible && state.backgroundWorld.backdropImage?.dataUrl
      );
      const show3DSky =
        state.backgroundWorld.visible &&
        !state.transparentBackground &&
        !hasCustomBackdropImg &&
        state.backgroundWorld.skyPreset !== 'transparent' &&
        state.backgroundWorld.skyPreset !== 'studio_dark' &&
        state.backgroundWorld.skyPreset !== 'studio_white';

      if (show3DSky) {
        const isLargeWorld = state.backgroundWorld.blocks.length > 2500;
        const showClouds = state.backgroundWorld.showClouds !== false;
        const showWorldHorizon = !isLargeWorld && state.backgroundWorld.showWorldHorizon !== false;
        const showSunRays = state.backgroundWorld.showSunRays !== false;
        const nextKey = `${state.backgroundWorld.skyPreset}|${showClouds ? 1 : 0}|${showWorldHorizon ? 1 : 0}|${showSunRays ? 1 : 0}`;
        if (nextKey !== builtSkyWorldKey) {
          if (builtSkyWorld) {
            skyWorldRoot.remove(builtSkyWorld.group);
            builtSkyWorld.dispose();
            builtSkyWorld = null;
          }
          builtSkyWorld = buildMinecraftSkyWorld(state.backgroundWorld.skyPreset, {
            showClouds,
            showWorldHorizon,
            showSunRays,
          });
          skyWorldRoot.add(builtSkyWorld.group);
          builtSkyWorldKey = nextKey;
        }
        skyWorldRoot.visible = true;
        if (builtSkyWorld?.fog && isLargeWorld && builtSkyWorld.fog instanceof THREE.Fog) {
          scene.fog = new THREE.Fog(builtSkyWorld.fog.color, 65, 220);
        } else {
          scene.fog = builtSkyWorld?.fog ?? null;
        }
        const col = new THREE.Color(sky.colorHex || '#131720');
        scene.background = col;
        renderer.setClearColor(col, 1);
      } else {
        skyWorldRoot.visible = false;
        scene.fog = null;
        if (state.transparentBackground || !sky.colorHex || hasCustomBackdropImg) {
          scene.background = null;
          renderer.setClearColor(0x000000, 0);
        } else {
          const col = new THREE.Color(sky.colorHex);
          scene.background = col;
          renderer.setClearColor(col, 1);
        }
      }
    }

    function canSyncBgTransformsInPlace(
      next: ReturnType<typeof useStudioStore.getState>,
      prev: ReturnType<typeof useStudioStore.getState>
    ): boolean {
      const a = next.backgroundWorld;
      const b = prev.backgroundWorld;
      if (
        a.visible !== b.visible ||
        a.skyPreset !== b.skyPreset ||
        a.showClouds !== b.showClouds ||
        a.showWorldHorizon !== b.showWorldHorizon ||
        a.showSunRays !== b.showSunRays ||
        (a.armyCrowdCount ?? 0) !== (b.armyCrowdCount ?? 0) ||
        (a.armyFormation ?? 'rows') !== (b.armyFormation ?? 'rows') ||
        (a.armyArmorStyle ?? 'random') !== (b.armyArmorStyle ?? 'random') ||
        (a.armyWeaponStyle ?? 'sword_shield') !== (b.armyWeaponStyle ?? 'sword_shield') ||
        (a.armySkinStyle ?? 'random_players') !== (b.armySkinStyle ?? 'random_players') ||
        (a.armySeed ?? 1) !== (b.armySeed ?? 1) ||
        a.netherPortalLit !== b.netherPortalLit ||
        a.netherPortalGlow !== b.netherPortalGlow ||
        a.blocks.length !== b.blocks.length
      ) {
        return false;
      }
      for (let i = 0; i < a.blocks.length; i++) {
        const ba = a.blocks[i];
        const bb = b.blocks[i];
        if (
          ba.uid !== bb.uid ||
          ba.blockId !== bb.blockId ||
          ba.destroyStage !== bb.destroyStage
        ) {
          return false;
        }
        if (ba.uid && !bgBlockHandles.has(ba.uid)) {
          return false;
        }
      }
      return true;
    }

    function syncBgTransformsInPlace(state: ReturnType<typeof useStudioStore.getState>) {
      for (const blk of state.backgroundWorld.blocks) {
        if (!blk.uid) continue;
        const obj = bgBlockHandles.get(blk.uid);
        if (!obj) continue;
        const isBed = Boolean(obj.userData?.isBedBgBlock);
        obj.position.set(blk.x + 0.5, isBed ? blk.y : blk.y + 0.5, blk.z + 0.5);
        obj.rotation.order = 'YXZ';
        obj.rotation.set(
          THREE.MathUtils.degToRad(blk.rotation?.[0] ?? 0),
          THREE.MathUtils.degToRad(blk.rotation?.[1] ?? 0),
          THREE.MathUtils.degToRad(blk.rotation?.[2] ?? 0)
        );
        obj.scale.set(blk.scale?.[0] ?? 1, blk.scale?.[1] ?? 1, blk.scale?.[2] ?? 1);
        obj.userData.blockX = blk.x;
        obj.userData.blockY = blk.y;
        obj.userData.blockZ = blk.z;
      }
    }

    let cachedBgBlocksRef: unknown = null;
    let cachedBgImgGen = -1;
    let cachedBgPacksRef: unknown = null;
    let cachedBgPortalKey = '';

    function disposeSubtreeResources(root: THREE.Object3D) {
      const disposedGeos = new Set<THREE.BufferGeometry>();
      const disposedMats = new Set<THREE.Material>();
      root.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry && !disposedGeos.has(mesh.geometry)) {
          disposedGeos.add(mesh.geometry);
          mesh.geometry.dispose();
        }
        const mat = mesh.material;
        if (Array.isArray(mat)) {
          for (const m of mat) {
            if (m && !disposedMats.has(m)) {
              disposedMats.add(m);
              m.dispose();
            }
          }
        } else if (mat && !disposedMats.has(mat)) {
          disposedMats.add(mat);
          mat.dispose();
        }
      });
    }

    function rebuildBackgroundOnly(
      state: ReturnType<typeof useStudioStore.getState>,
      officialLookup: OfficialTextureLookup | null
    ) {
      backgroundRoot.visible = state.backgroundWorld.visible;
      const portalLit = state.backgroundWorld.netherPortalLit ?? true;
      const portalGlow = state.backgroundWorld.netherPortalGlow ?? 1.0;
      const portalKey = `${portalLit ? 1 : 0}|${portalGlow.toFixed(2)}`;
      const bgMeshUnchanged =
        cachedBgBlocksRef === state.backgroundWorld.blocks &&
        cachedBgImgGen === decodedImgGen &&
        cachedBgPacksRef === state.resourcePacks &&
        cachedBgPortalKey === portalKey;

      if (!bgMeshUnchanged) {
        if (state.selection?.type === 'bgBlock') {
          transformControls.detach();
        }
        bgBlockHandles.clear();
        while (backgroundRoot.children.length > 0) {
          const child = backgroundRoot.children[0];
          backgroundRoot.remove(child);
          disposeSubtreeResources(child);
        }
        hasLitNetherPortal =
          state.backgroundWorld.visible &&
          portalLit &&
          state.backgroundWorld.blocks.some((b) => b.blockId === 'nether_portal');
        if (state.backgroundWorld.blocks.length > 0) {
          const bgGroup = buildBackgroundWorldGroup(
            state.backgroundWorld.blocks,
            officialLookup,
            { netherPortalLit: portalLit, netherPortalGlow: portalGlow }
          );
          for (const child of bgGroup.children) {
            const bUid = child.userData?.blockUid;
            if (typeof bUid === 'string' && bUid.length > 0) {
              bgBlockHandles.set(bUid, child);
            }
          }
          backgroundRoot.add(bgGroup);
        }
        cachedBgBlocksRef = state.backgroundWorld.blocks;
        cachedBgImgGen = decodedImgGen;
        cachedBgPacksRef = state.resourcePacks;
        cachedBgPortalKey = portalKey;
      }
      // Sync Real Minecraft Player Background Army Crowd (customizable Armor, Weapons & Skins!)
      const desiredArmyCount = Math.max(
        0,
        Math.min(100, Math.round(state.backgroundWorld.armyCrowdCount ?? 0))
      );
      const armyFormation = state.backgroundWorld.armyFormation ?? 'rows';
      const armyArmorStyle = state.backgroundWorld.armyArmorStyle ?? 'random';
      const armyWeaponStyle = state.backgroundWorld.armyWeaponStyle ?? 'sword_shield';
      const armySkinStyle = state.backgroundWorld.armySkinStyle ?? 'random_players';
      const armySeed = state.backgroundWorld.armySeed ?? 1;
      const nextArmyKey =
        desiredArmyCount <= 0
          ? '0'
          : `${desiredArmyCount}|${armyFormation}|${armyArmorStyle}|${armyWeaponStyle}|${armySkinStyle}|${armySeed}|${state.skins.length}|${state.resourcePacks.length}`;
      if (nextArmyKey !== builtArmyCrowdKey) {
        if (builtArmyCrowd) {
          armyCrowdRoot.remove(builtArmyCrowd.group);
          builtArmyCrowd.dispose();
          builtArmyCrowd = null;
        }
        if (desiredArmyCount > 0) {
          builtArmyCrowd = buildBackgroundArmyCrowdGroup(desiredArmyCount, {
            formation: armyFormation,
            armorStyle: armyArmorStyle,
            weaponStyle: armyWeaponStyle,
            skinStyle: armySkinStyle,
            seed: armySeed,
            skins: state.skins,
            officialLookup,
          });
          armyCrowdRoot.add(builtArmyCrowd.group);
        }
        builtArmyCrowdKey = nextArmyKey;
      }
      armyCrowdRoot.visible = desiredArmyCount > 0;

      syncSceneBackdrop(state);
      if (!state.bgBuilderActive || state.bgToolMode === 'select') {
        ghostGroup.visible = false;
      }
      attachGizmoToSelection(state);
    }

    function rebuildSceneFromStore() {
      const state = useStudioStore.getState();
      const officialLookup = createOfficialTextureLookup(state);
      latestOfficialLookup = officialLookup;

      // Clear previous content cleanly
      transformControls.detach();
      characterHandles.forEach((h) => h.dispose());
      characterHandles.clear();
      characterShadowMeshes.clear();
      mobHandles.forEach((h) => h.dispose());
      mobHandles.clear();
      breakableHandles.forEach((h) => h.dispose());
      breakableHandles.clear();
      attachmentHandles.clear();
      cubeHandles.clear();
      importedHandles.clear();
      while (contentRoot.children.length > 0) {
        const child = contentRoot.children[0];
        contentRoot.remove(child);
        disposeSubtreeResources(child);
      }

      // Only override Mojang's built-in official enchanted_glint_entity.png when a USER-IMPORTED custom pack supplies one
      const customPack = state.resourcePacks
        .filter(
          (p) =>
            p.enabled &&
            p.id !== OFFICIAL_MOJANG_BASE_PACK_ID &&
            Boolean(p.glintEntityTextureUrl || p.glintItemTextureUrl)
        )
        .sort((a, b) => b.priority - a.priority)[0];
      const topGlintUrl = customPack?.glintEntityTextureUrl || customPack?.glintItemTextureUrl;
      const packGlintTex = topGlintUrl ? getTextureFromDataUrl(topGlintUrl) : null;
      if (packGlintTex) {
        packGlintTex.wrapS = THREE.RepeatWrapping;
        packGlintTex.wrapT = THREE.RepeatWrapping;
        packGlintTex.minFilter = THREE.LinearFilter;
        packGlintTex.magFilter = THREE.LinearFilter;
        packGlintTex.colorSpace = THREE.NoColorSpace;
      }

      hasActiveEnchantment = false;
      hasActiveBreakingAnimation = state.breakableProps.some(
        (p) => p.visible && (p.animateBreaking || (p.kind === 'tnt' && p.tntAnimateBlast))
      );
      hasActiveMobAnimation = state.mobs.some((m) => m.visible && Boolean(m.animateState));
      pickableObjects = [];

      const hideCharsNow =
        state.workspaceMode === 'background' && state.hideCharactersInBgMode;

      // 1. Build Characters
      for (const ch of state.characters) {
        const skinAsset =
          state.skins.find((sk) => sk.id === ch.skinId) ?? state.skins[0];
        const skinTex = getTextureFromDataUrl(skinAsset.dataUrl);

        if (
          !hideCharsNow &&
          ch.visible &&
          (ch.equipment.helmet.enchanted ||
            ch.equipment.chestplate.enchanted ||
            ch.equipment.leggings.enchanted ||
            ch.equipment.boots.enchanted ||
            ch.equipment.elytra.enchanted)
        ) {
          hasActiveEnchantment = true;
        }

        const customArmorTextures: Partial<
          Record<'helmet' | 'chestplate' | 'leggings' | 'boots', THREE.Texture>
        > = {};
        (['helmet', 'chestplate', 'leggings', 'boots'] as const).forEach((slot) => {
          const url = ch.equipment[slot].customTextureDataUrl;
          if (url) customArmorTextures[slot] = getTextureFromDataUrl(url);
        });

        const selectedBone =
          state.selection?.type === 'bone' && state.selection.characterId === ch.id
            ? state.selection.bone
            : null;

        const rig = buildCharacterRig(ch, skinTex, {
          glintTexture: packGlintTex,
          customArmorTextures,
          getOfficialArmorImage: officialLookup?.getArmorImage,
          selectedBone,
          isCharacterSelected:
            !state.bgBuilderActive &&
            state.selection?.type === 'character' &&
            state.selection.characterId === ch.id,
        });

        if (hideCharsNow) {
          rig.root.visible = false;
        }

        // Ground contact shadow beneath each visible character
        if (ch.visible && !hideCharsNow) {
          const shadowDisc = new THREE.Mesh(contactShadowGeo, contactShadowMat);
          shadowDisc.position.set(ch.position[0], ch.position[1] + 0.008, ch.position[2]);
          shadowDisc.scale.setScalar(ch.proportions.overallScale);
          shadowDisc.userData.isHelper = true;
          shadowDisc.raycast = () => {};
          contentRoot.add(shadowDisc);
          characterShadowMeshes.set(ch.id, shadowDisc);
        }

        contentRoot.add(rig.root);
        characterHandles.set(ch.id, rig);
        if (!hideCharsNow) {
          pickableObjects.push(rig.root);
        }
      }

      // 2. Build Attachments (genuine parent-child bone hierarchy + official 16x16 voxel extrusion!)
      for (const att of state.attachments) {
        const rig = characterHandles.get(att.characterId);
        if (!rig) continue;

        const def = getCatalogAssetById(att.assetId);
        if (!def) continue;

        const texOverride = att.textureOverrideDataUrl
          ? getTextureFromDataUrl(att.textureOverrideDataUrl)
          : null;

        const attGroup = new THREE.Group();
        attGroup.name = att.name;
        attGroup.visible = att.visible;
        attGroup.position.set(...att.position);
        attGroup.rotation.set(
          THREE.MathUtils.degToRad(att.rotation[0]),
          THREE.MathUtils.degToRad(att.rotation[1]),
          THREE.MathUtils.degToRad(att.rotation[2])
        );
        attGroup.scale.set(...att.scale);

        const visual = buildCatalogAssetMesh(def, att.blockState, texOverride, officialLookup, {
          muzzleFlash: att.muzzleFlash,
        });
        attGroup.add(visual);

        if (att.enchantment.enabled) {
          hasActiveEnchantment = true;
          const customGlint = att.enchantment.customGlintDataUrl
            ? getTextureFromDataUrl(att.enchantment.customGlintDataUrl)
            : packGlintTex;
          applyEnchantmentOverlayToGroup(visual, att.enchantment, customGlint, 'item');
        }

        attGroup.traverse((child) => {
          child.userData.entityType = 'attachment';
          child.userData.attachmentId = att.id;
        });

        const anchor = rig.attachmentAnchors[att.location] ?? rig.attachmentAnchors.rightHand;
        anchor.add(attGroup);
        attachmentHandles.set(att.id, attGroup);
        pickableObjects.push(attGroup);
      }

      // 3. Build Custom Model Editor Cubes & Groups
      const groupNodes = new Map<string, THREE.Group>();
      for (const grp of state.customGroups) {
        const g = new THREE.Group();
        g.name = grp.name;
        g.visible = grp.visible;
        g.position.set(grp.pivot[0] * MC_PIXEL, grp.pivot[1] * MC_PIXEL, grp.pivot[2] * MC_PIXEL);
        g.rotation.set(
          THREE.MathUtils.degToRad(grp.rotation[0]),
          THREE.MathUtils.degToRad(grp.rotation[1]),
          THREE.MathUtils.degToRad(grp.rotation[2])
        );
        groupNodes.set(grp.id, g);
      }
      for (const grp of state.customGroups) {
        const node = groupNodes.get(grp.id)!;
        if (grp.parentId && groupNodes.has(grp.parentId)) {
          groupNodes.get(grp.parentId)!.add(node);
        } else {
          contentRoot.add(node);
        }
      }

      for (const cube of state.customCubes) {
        const tex = cube.textureDataUrl ? getTextureFromDataUrl(cube.textureDataUrl) : null;
        const isSel =
          !state.bgBuilderActive &&
          state.selection?.type === 'cube' &&
          state.selection.cubeId === cube.id;
        if (cube.enchantment.enabled) hasActiveEnchantment = true;
        const meshGroup = buildEditableModelCubeMesh(cube, tex, packGlintTex, isSel);
        if (cube.groupId && groupNodes.has(cube.groupId)) {
          groupNodes.get(cube.groupId)!.add(meshGroup);
        } else {
          contentRoot.add(meshGroup);
        }
        cubeHandles.set(cube.id, meshGroup);
        pickableObjects.push(meshGroup);
      }

      // 4. Build Imported GLB/GLTF/OBJ Models
      for (const imp of state.importedModels) {
        if (imp.cubes && imp.cubes.length > 0) continue;
        if (!imp.sourceDataUrl) continue;

        const wrapper = new THREE.Group();
        wrapper.name = imp.name;
        wrapper.visible = imp.visible;
        wrapper.position.set(...imp.position);
        wrapper.rotation.set(
          THREE.MathUtils.degToRad(imp.rotation[0]),
          THREE.MathUtils.degToRad(imp.rotation[1]),
          THREE.MathUtils.degToRad(imp.rotation[2])
        );
        wrapper.scale.set(...imp.scale);
        wrapper.userData = { entityType: 'imported', importedId: imp.id };
        contentRoot.add(wrapper);
        importedHandles.set(imp.id, wrapper);
        pickableObjects.push(wrapper);

        const cached = importedObjCache.get(imp.id);
        if (cached) {
          const clone = cached.clone();
          clone.traverse((c) => {
            c.userData.entityType = 'imported';
            c.userData.importedId = imp.id;
          });
          wrapper.add(clone);
          if (imp.enchantment.enabled) {
            hasActiveEnchantment = true;
            applyEnchantmentOverlayToGroup(clone, imp.enchantment, packGlintTex);
          }
        } else if (imp.format === 'glb' || imp.format === 'gltf') {
          gltfLoader.load(
            imp.sourceDataUrl,
            (gltf) => {
              const obj = gltf.scene;
              const b = new THREE.Box3().setFromObject(obj);
              const size = b.getSize(new THREE.Vector3());
              const maxD = Math.max(size.x, size.y, size.z);
              if (maxD > 6) obj.scale.setScalar(1.8 / maxD);
              importedObjCache.set(imp.id, obj);
              scheduleRebuild();
            },
            undefined,
            () => {}
          );
        } else if (imp.format === 'obj') {
          fetch(imp.sourceDataUrl)
            .then((r) => r.text())
            .then((text) => {
              const obj = objLoader.parse(text);
              importedObjCache.set(imp.id, obj);
              scheduleRebuild();
            })
            .catch(() => {});
        }
      }

      // 4b. Build Articulated Minecraft Mobs (Side Characters + Flexible Bone Posing + Hand Gear)
      for (const mob of state.mobs) {
        if (
          mob.visible &&
          (mob.rightHandItem?.enchanted || mob.leftHandItem?.enchanted)
        ) {
          hasActiveEnchantment = true;
        }
        const selectedMobBone =
          !state.bgBuilderActive &&
          state.selection?.type === 'mobBone' &&
          state.selection.mobId === mob.id
            ? state.selection.bone
            : null;
        const builtMob = buildMobRig(mob, officialLookup, {
          selectedBone: selectedMobBone,
          glintTexture: packGlintTex,
        });
        if (mob.visible) {
          const shadowDisc = new THREE.Mesh(contactShadowGeo, contactShadowMat);
          shadowDisc.position.set(mob.position[0], mob.position[1] + 0.008, mob.position[2]);
          shadowDisc.scale.setScalar(Math.max(mob.scale[0], mob.scale[2]) * 0.95);
          shadowDisc.userData.isHelper = true;
          shadowDisc.raycast = () => {};
          contentRoot.add(shadowDisc);
        }
        contentRoot.add(builtMob.root);
        mobHandles.set(mob.id, builtMob);
        pickableObjects.push(builtMob.root);
      }

      // 4c. Build Breakable Blocks & 3D Beds (Official Destroy Stages 0..9 + Debris Particles)
      for (const prop of state.breakableProps) {
        const builtProp = buildBreakablePropGroup(prop, officialLookup);
        if (prop.visible) {
          const shadowDisc = new THREE.Mesh(contactShadowGeo, contactShadowMat);
          shadowDisc.position.set(prop.position[0], prop.position[1] + 0.006, prop.position[2]);
          shadowDisc.scale.set(
            prop.scale[0] * 1.15,
            1,
            prop.scale[2] * (prop.kind === 'bed' ? 1.85 : 1.15)
          );
          shadowDisc.userData.isHelper = true;
          shadowDisc.raycast = () => {};
          contentRoot.add(shadowDisc);
        }
        contentRoot.add(builtProp.root);
        breakableHandles.set(prop.id, builtProp);
        pickableObjects.push(builtProp.root);
      }

      // 5. Build Block-by-Block Background World
      rebuildBackgroundOnly(state, officialLookup);

      // 6. Attach TransformControls unless Background Builder mode is active
      attachGizmoToSelection(state);

      // Update helpers
      gridHelper.visible = state.showGrid;
      axesHelper.visible = state.showAxes;

      requestRender();
    }

    function attachGizmoToSelection(state: ReturnType<typeof useStudioStore.getState>) {
      transformControls.setMode(state.transformMode);
      transformControls.setSpace(state.transformSpace);

      if (state.bgBuilderActive && state.bgToolMode !== 'select') {
        transformControls.detach();
        return;
      }

      const sel = state.selection;
      if (!sel) {
        transformControls.detach();
        return;
      }

      if (sel.type === 'character') {
        const ch = state.characters.find((c) => c.id === sel.characterId);
        const rig = characterHandles.get(sel.characterId);
        if (ch && rig && !ch.locked && ch.visible) {
          transformControls.attach(rig.root);
        } else {
          transformControls.detach();
        }
      } else if (sel.type === 'bone') {
        const ch = state.characters.find((c) => c.id === sel.characterId);
        const rig = characterHandles.get(sel.characterId);
        if (ch && rig && !ch.bones[sel.bone].locked && ch.bones[sel.bone].visible) {
          transformControls.attach(rig.bones[sel.bone]);
        } else {
          transformControls.detach();
        }
      } else if (sel.type === 'attachment') {
        const att = state.attachments.find((a) => a.id === sel.attachmentId);
        const grp = attachmentHandles.get(sel.attachmentId);
        if (att && grp && !att.locked && att.visible) {
          transformControls.attach(grp);
        } else {
          transformControls.detach();
        }
      } else if (sel.type === 'cube') {
        const cube = state.customCubes.find((c) => c.id === sel.cubeId);
        const grp = cubeHandles.get(sel.cubeId);
        if (cube && grp && !cube.locked && cube.visible) {
          transformControls.attach(grp);
        } else {
          transformControls.detach();
        }
      } else if (sel.type === 'imported') {
        const imp = state.importedModels.find((m) => m.id === sel.importedId);
        const grp = importedHandles.get(sel.importedId);
        if (imp && grp && !imp.locked && imp.visible) {
          transformControls.attach(grp);
        } else {
          transformControls.detach();
        }
      } else if (sel.type === 'mob') {
        const mob = state.mobs.find((m) => m.id === sel.mobId);
        const built = mobHandles.get(sel.mobId);
        if (mob && built && !mob.locked && mob.visible) {
          transformControls.attach(built.root);
        } else {
          transformControls.detach();
        }
      } else if (sel.type === 'mobBone') {
        const mob = state.mobs.find((m) => m.id === sel.mobId);
        const built = mobHandles.get(sel.mobId);
        const boneObj = built?.bones[sel.bone];
        if (mob && boneObj && !mob.locked && mob.visible) {
          transformControls.attach(boneObj);
        } else {
          transformControls.detach();
        }
      } else if (sel.type === 'breakable') {
        const prop = state.breakableProps.find((p) => p.id === sel.propId);
        const built = breakableHandles.get(sel.propId);
        if (prop && built && !prop.locked && prop.visible) {
          transformControls.attach(built.root);
        } else {
          transformControls.detach();
        }
      } else if (sel.type === 'bgBlock') {
        const obj = bgBlockHandles.get(sel.blockUid);
        if (obj && state.backgroundWorld.visible) {
          transformControls.attach(obj);
        } else {
          transformControls.detach();
        }
      } else if (sel.type === 'characterGroup') {
        const hideNow = state.workspaceMode === 'background' && state.hideCharactersInBgMode;
        if (state.characters.length > 0 && !hideNow) {
          const centroid = computeCharacterGroupCentroid(state.characters);
          charGroupPivot.position.set(centroid[0], centroid[1], centroid[2]);
          charGroupPivot.rotation.set(0, 0, 0);
          charGroupPivot.scale.set(1, 1, 1);
          transformControls.attach(charGroupPivot);
        } else {
          transformControls.detach();
        }
      }
    }

    transformControls.addEventListener('dragging-changed', (event) => {
      isDraggingGizmo = Boolean(event.value);
      if (isDraggingGizmo) {
        gizmoDraggedSinceDown = true;
      }
      orbit.enabled = !isDraggingGizmo;
      if (isDraggingGizmo) {
        const st = useStudioStore.getState();
        st.pushHistory();
        if (st.selection?.type === 'characterGroup') {
          charGroupDragOrigin = {
            pivot: [
              charGroupPivot.position.x,
              charGroupPivot.position.y,
              charGroupPivot.position.z,
            ],
            snapshots: st.characters.map((c) => ({
              id: c.id,
              position: [...c.position] as [number, number, number],
              rotation: [...c.rotation] as [number, number, number],
              scale: [...c.scale] as [number, number, number],
            })),
          };
        } else {
          charGroupDragOrigin = null;
        }
      } else {
        commitGizmoObjectToStore();
        charGroupDragOrigin = null;
      }
      requestRender();
    });

    transformControls.addEventListener('objectChange', () => {
      if (
        isDraggingGizmo &&
        charGroupDragOrigin &&
        transformControls.object === charGroupPivot
      ) {
        const deltaPos: [number, number, number] = [
          charGroupPivot.position.x - charGroupDragOrigin.pivot[0],
          charGroupPivot.position.y - charGroupDragOrigin.pivot[1],
          charGroupPivot.position.z - charGroupDragOrigin.pivot[2],
        ];
        const deltaRotYDeg = THREE.MathUtils.radToDeg(charGroupPivot.rotation.y);
        const avgScale =
          (charGroupPivot.scale.x + charGroupPivot.scale.y + charGroupPivot.scale.z) / 3;
        const nextSnaps = computeTransformedCharacterGroup(
          charGroupDragOrigin.snapshots,
          charGroupDragOrigin.pivot,
          deltaPos,
          deltaRotYDeg,
          avgScale
        );
        const st = useStudioStore.getState();
        for (const snap of nextSnaps) {
          const rig = characterHandles.get(snap.id);
          const ch = st.characters.find((c) => c.id === snap.id);
          if (rig && ch) {
            const pScale = ch.proportions.overallScale || 1;
            rig.root.position.set(...snap.position);
            rig.root.rotation.set(
              THREE.MathUtils.degToRad(snap.rotation[0]),
              THREE.MathUtils.degToRad(snap.rotation[1]),
              THREE.MathUtils.degToRad(snap.rotation[2])
            );
            rig.root.scale.set(
              snap.scale[0] * pScale,
              snap.scale[1] * pScale,
              snap.scale[2] * pScale
            );
          }
          const sh = characterShadowMeshes.get(snap.id);
          if (sh) {
            sh.position.set(snap.position[0], snap.position[1] + 0.008, snap.position[2]);
          }
        }
      }
      requestRender();
    });

    transformControls.addEventListener('change', () => {
      requestRender();
    });

    function commitGizmoObjectToStore() {
      const obj = transformControls.object;
      if (!obj) return;
      const state = useStudioStore.getState();
      const sel = state.selection;
      if (!sel) return;

      const deg = (r: number) => Number(THREE.MathUtils.radToDeg(r).toFixed(1));
      const rd = (n: number) => Number(n.toFixed(3));

      if (sel.type === 'character') {
        const ch = state.characters.find((c) => c.id === sel.characterId);
        if (!ch) return;
        const pScale = ch.proportions.overallScale || 1;
        state.updateCharacter(sel.characterId, {
          position: [rd(obj.position.x), rd(obj.position.y), rd(obj.position.z)],
          rotation: [deg(obj.rotation.x), deg(obj.rotation.y), deg(obj.rotation.z)],
          scale: [
            rd(obj.scale.x / pScale),
            rd(obj.scale.y / pScale),
            rd(obj.scale.z / pScale),
          ],
        });
      } else if (sel.type === 'bone') {
        state.updateBone(sel.characterId, sel.bone, {
          rotation: [deg(obj.rotation.x), deg(obj.rotation.y), deg(obj.rotation.z)],
          scale: [rd(obj.scale.x), rd(obj.scale.y), rd(obj.scale.z)],
        });
      } else if (sel.type === 'attachment') {
        state.updateAttachment(sel.attachmentId, {
          position: [rd(obj.position.x), rd(obj.position.y), rd(obj.position.z)],
          rotation: [deg(obj.rotation.x), deg(obj.rotation.y), deg(obj.rotation.z)],
          scale: [rd(obj.scale.x), rd(obj.scale.y), rd(obj.scale.z)],
        });
      } else if (sel.type === 'cube') {
        const cube = state.customCubes.find((c) => c.id === sel.cubeId);
        if (!cube) return;
        const dx = obj.position.x / MC_PIXEL - cube.pivot[0];
        const dy = obj.position.y / MC_PIXEL - cube.pivot[1];
        const dz = obj.position.z / MC_PIXEL - cube.pivot[2];
        state.updateCube(sel.cubeId, {
          from: [rd(cube.from[0] + dx), rd(cube.from[1] + dy), rd(cube.from[2] + dz)],
          pivot: [
            rd(obj.position.x / MC_PIXEL),
            rd(obj.position.y / MC_PIXEL),
            rd(obj.position.z / MC_PIXEL),
          ],
          rotation: [deg(obj.rotation.x), deg(obj.rotation.y), deg(obj.rotation.z)],
          size: [
            rd(Math.max(0.5, cube.size[0] * obj.scale.x)),
            rd(Math.max(0.5, cube.size[1] * obj.scale.y)),
            rd(Math.max(0.5, cube.size[2] * obj.scale.z)),
          ],
        });
      } else if (sel.type === 'imported') {
        state.updateImportedModel(sel.importedId, {
          position: [rd(obj.position.x), rd(obj.position.y), rd(obj.position.z)],
          rotation: [deg(obj.rotation.x), deg(obj.rotation.y), deg(obj.rotation.z)],
          scale: [rd(obj.scale.x), rd(obj.scale.y), rd(obj.scale.z)],
        });
      } else if (sel.type === 'mob') {
        state.updateMob(sel.mobId, {
          position: [rd(obj.position.x), rd(obj.position.y), rd(obj.position.z)],
          rotation: [deg(obj.rotation.x), deg(obj.rotation.y), deg(obj.rotation.z)],
          scale: [rd(obj.scale.x), rd(obj.scale.y), rd(obj.scale.z)],
        });
      } else if (sel.type === 'mobBone') {
        const mob = state.mobs.find((m) => m.id === sel.mobId);
        if (!mob) return;
        const bp = getMobCatalogDef(mob.mobType).blueprint;
        const pv = bp.pivots[sel.bone];
        const beh = evaluateMobBehaviorState(mob.mobType, mob.stateProgress ?? 0, 0);
        const bOff = beh.boneRotationOffsets[sel.bone] ?? [0, 0, 0];
        const flex = mob.bodyFlex ?? { forward: 0, twist: 0, sideLean: 0 };
        const fx =
          sel.bone === 'body'
            ? flex.forward
            : sel.bone === 'head'
              ? flex.forward * 0.45
              : sel.bone === 'rightArm' || sel.bone === 'leftArm'
                ? flex.forward * 0.75
                : 0;
        const fy =
          sel.bone === 'body'
            ? flex.twist
            : sel.bone === 'head'
              ? flex.twist * 0.65
              : sel.bone === 'rightArm' || sel.bone === 'leftArm'
                ? flex.twist * 0.4
                : 0;
        const fz =
          sel.bone === 'body'
            ? flex.sideLean
            : sel.bone === 'head'
              ? flex.sideLean * 0.55
              : sel.bone === 'rightArm' || sel.bone === 'leftArm'
                ? flex.sideLean * 0.6
                : 0;

        state.updateMobBone(sel.mobId, sel.bone, {
          position: [
            rd(obj.position.x / MC_PIXEL - pv[0]),
            rd(obj.position.y / MC_PIXEL - pv[1]),
            rd(obj.position.z / MC_PIXEL - pv[2]),
          ],
          rotation: [
            Number((deg(obj.rotation.x) - bOff[0] - fx).toFixed(1)),
            Number((deg(obj.rotation.y) - bOff[1] - fy).toFixed(1)),
            Number((deg(obj.rotation.z) - bOff[2] - fz).toFixed(1)),
          ],
          scale: [rd(obj.scale.x), rd(obj.scale.y), rd(obj.scale.z)],
        });
      } else if (sel.type === 'breakable') {
        state.updateBreakableProp(sel.propId, {
          position: [rd(obj.position.x), rd(obj.position.y), rd(obj.position.z)],
          rotation: [deg(obj.rotation.x), deg(obj.rotation.y), deg(obj.rotation.z)],
          scale: [rd(obj.scale.x), rd(obj.scale.y), rd(obj.scale.z)],
        });
      } else if (sel.type === 'bgBlock') {
        const isBed = Boolean(obj.userData?.isBedBgBlock);
        state.updateBgBlock(sel.blockUid, {
          x: rd(obj.position.x - 0.5),
          y: isBed ? rd(obj.position.y) : rd(obj.position.y - 0.5),
          z: rd(obj.position.z - 0.5),
          rotation: [deg(obj.rotation.x), deg(obj.rotation.y), deg(obj.rotation.z)],
          scale: [rd(obj.scale.x), rd(obj.scale.y), rd(obj.scale.z)],
        });
      } else if (sel.type === 'characterGroup' && charGroupDragOrigin) {
        const deltaPos: [number, number, number] = [
          charGroupPivot.position.x - charGroupDragOrigin.pivot[0],
          charGroupPivot.position.y - charGroupDragOrigin.pivot[1],
          charGroupPivot.position.z - charGroupDragOrigin.pivot[2],
        ];
        const deltaRotYDeg = THREE.MathUtils.radToDeg(charGroupPivot.rotation.y);
        const avgScale =
          (charGroupPivot.scale.x + charGroupPivot.scale.y + charGroupPivot.scale.z) / 3;
        const nextSnaps = computeTransformedCharacterGroup(
          charGroupDragOrigin.snapshots,
          charGroupDragOrigin.pivot,
          deltaPos,
          deltaRotYDeg,
          avgScale
        );
        state.applyCharacterGroupSnapshots(nextSnaps, false);
      }
    }

    // Raycaster for Model Selection AND Interactive Block-by-Block Background Building
    const raycaster = new THREE.Raycaster();
    const pointerDownPos = new THREE.Vector2();
    let pointerDownButton = 0;

    function computeBgHoverTarget(clientX: number, clientY: number) {
      const state = useStudioStore.getState();
      if (!state.bgBuilderActive || state.bgToolMode === 'select') {
        hoveredBgTarget = null;
        ghostGroup.visible = false;
        return;
      }

      const rect = renderer.domElement.getBoundingClientRect();
      const ndc = new THREE.Vector2(
        ((clientX - rect.left) / rect.width) * 2 - 1,
        -((clientY - rect.top) / rect.height) * 2 + 1
      );
      raycaster.setFromCamera(ndc, activeCamera);

      const bgHits = backgroundRoot.visible
        ? raycaster.intersectObjects(backgroundRoot.children, true)
        : [];
      const firstBlockHit = bgHits.find((h) => h.object.userData?.isBackgroundBlock);

      if (firstBlockHit) {
        let bx = Number(firstBlockHit.object.userData.blockX);
        let by = Number(firstBlockHit.object.userData.blockY);
        let bz = Number(firstBlockHit.object.userData.blockZ);
        const normal = firstBlockHit.face?.normal;
        if (firstBlockHit.object.userData?.isBatchedVoxelMesh) {
          const pt = firstBlockHit.point;
          const n = normal ?? new THREE.Vector3(0, 1, 0);
          bx = Math.floor(pt.x - n.x * 0.02);
          by = Math.floor(pt.y - n.y * 0.02);
          bz = Math.floor(pt.z - n.z * 0.02);
          if (state.bgToolMode === 'place') {
            const nx = Math.floor(pt.x + n.x * 0.02);
            const ny = Math.floor(pt.y + n.y * 0.02);
            const nz = Math.floor(pt.z + n.z * 0.02);
            hoveredBgTarget = { x: nx, y: ny, z: nz, eraseX: bx, eraseY: by, eraseZ: bz };
          } else {
            hoveredBgTarget = { x: bx, y: by, z: bz, eraseX: bx, eraseY: by, eraseZ: bz };
          }
        } else {
          if (
            firstBlockHit.object.userData?.isInstancedBgBatch &&
            typeof firstBlockHit.instanceId === 'number'
          ) {
            const coords = firstBlockHit.object.userData.instanceCoords as
              | Array<[number, number, number]>
              | undefined;
            const hitCoord = coords?.[firstBlockHit.instanceId];
            if (hitCoord) {
              [bx, by, bz] = hitCoord;
            }
          }

          if (state.bgToolMode === 'place' && normal) {
            const nx = Math.round(bx + normal.x);
            const ny = Math.round(by + normal.y);
            const nz = Math.round(bz + normal.z);
            hoveredBgTarget = { x: nx, y: ny, z: nz, eraseX: bx, eraseY: by, eraseZ: bz };
          } else {
            hoveredBgTarget = { x: bx, y: by, z: bz, eraseX: bx, eraseY: by, eraseZ: bz };
          }
        }
      } else if (state.bgToolMode === 'place') {
        const hitPt = raycaster.ray.intersectPlane(_groundPlane, _planeHit);
        if (hitPt && Math.abs(hitPt.x) <= 32 && Math.abs(hitPt.z) <= 32) {
          const gx = Math.floor(hitPt.x);
          const gz = Math.floor(hitPt.z);
          // y = -1 so top face sits flush at y = 0 right beneath Steve's feet!
          hoveredBgTarget = { x: gx, y: -1, z: gz };
        } else {
          hoveredBgTarget = null;
        }
      } else {
        hoveredBgTarget = null;
      }

      if (hoveredBgTarget) {
        ghostGroup.visible = true;
        ghostGroup.position.set(
          hoveredBgTarget.x + 0.5,
          hoveredBgTarget.y + 0.5,
          hoveredBgTarget.z + 0.5
        );
        const bSize = state.bgBrushSize;
        ghostGroup.scale.set(bSize, 1, bSize);
        if (state.bgToolMode === 'erase') {
          ghostFillMat.color.setHex(0xf43f5e);
          ghostWireMat.color.setHex(0xfda4af);
        } else if (state.bgToolMode === 'paint') {
          ghostFillMat.color.setHex(0x38bdf8);
          ghostWireMat.color.setHex(0x7dd3fc);
        } else {
          ghostFillMat.color.setHex(0x10b981);
          ghostWireMat.color.setHex(0x34d399);
        }
      } else {
        ghostGroup.visible = false;
      }
      requestRender();
    }

    const onPointerMove = (e: PointerEvent) => {
      if (isDraggingGizmo) return;
      if (!useStudioStore.getState().bgBuilderActive) return;
      computeBgHoverTarget(e.clientX, e.clientY);
    };

    const onPointerLeave = () => {
      if (ghostGroup.visible) {
        ghostGroup.visible = false;
        hoveredBgTarget = null;
        requestRender();
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos.set(e.clientX, e.clientY);
      pointerDownButton = e.button;
      gizmoDraggedSinceDown = false;
    };

    const onContextMenu = (e: MouseEvent) => {
      if (useStudioStore.getState().bgBuilderActive) {
        e.preventDefault();
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (isDraggingGizmo || gizmoDraggedSinceDown) {
        gizmoDraggedSinceDown = false;
        return;
      }
      const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (dist > 5) return; // Was an orbit/pan drag, not a click

      const store = useStudioStore.getState();

      // Interactive Block-by-Block Background Placement / Paint / Erase OR Free-Mouse Selection!
      if (store.bgBuilderActive) {
        if (store.bgToolMode === 'select') {
          if (pointerDownButton !== 0) return;
          const rect = renderer.domElement.getBoundingClientRect();
          const ndc = new THREE.Vector2(
            ((e.clientX - rect.left) / rect.width) * 2 - 1,
            -((e.clientY - rect.top) / rect.height) * 2 + 1
          );
          raycaster.setFromCamera(ndc, activeCamera);
          const bgHits = backgroundRoot.visible
            ? raycaster.intersectObjects(backgroundRoot.children, true)
            : [];
          const hitBlock = bgHits.find(
            (h) => h.object.userData?.isBackgroundBlock && !h.object.userData?.isHelper
          );
          if (hitBlock) {
            if (
              hitBlock.object.userData?.isInstancedBgBatch &&
              typeof hitBlock.instanceId === 'number'
            ) {
              const uids = hitBlock.object.userData.instanceBlockUids as string[] | undefined;
              const instUid = uids?.[hitBlock.instanceId];
              if (instUid) {
                store.setSelection({ type: 'bgBlock', blockUid: instUid });
                return;
              }
            }
            let cur: THREE.Object3D | null = hitBlock.object;
            while (cur && !cur.userData?.blockUid) {
              cur = cur.parent;
            }
            const blockUid = cur?.userData?.blockUid;
            if (typeof blockUid === 'string' && blockUid.length > 0) {
              store.setSelection({ type: 'bgBlock', blockUid });
              return;
            }
          }
          // Clicked empty space in Background Select mode -> cleanly deselect!
          if (store.selection !== null) {
            store.setSelection(null);
          }
          return;
        }

        computeBgHoverTarget(e.clientX, e.clientY);
        if (!hoveredBgTarget) {
          if (store.selection !== null) {
            store.setSelection(null);
          }
          return;
        }

        if (pointerDownButton === 2) {
          // Right-click always erases the clicked background block (like Minecraft!)
          if (
            hoveredBgTarget.eraseX !== undefined &&
            hoveredBgTarget.eraseY !== undefined &&
            hoveredBgTarget.eraseZ !== undefined
          ) {
            store.placeOrEditBgBlock(
              hoveredBgTarget.eraseX,
              hoveredBgTarget.eraseY,
              hoveredBgTarget.eraseZ,
              'erase'
            );
          }
        } else if (pointerDownButton === 0) {
          store.placeOrEditBgBlock(hoveredBgTarget.x, hoveredBgTarget.y, hoveredBgTarget.z);
        }
        return;
      }

      // Only left-click selects or clears selection in Model mode
      if (pointerDownButton !== 0) return;

      // Standard Model/Bone Picking (with fallback to individual Background Blocks!)
      const rect = renderer.domElement.getBoundingClientRect();
      const ndc = new THREE.Vector2(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1
      );
      raycaster.setFromCamera(ndc, activeCamera);
      const hits = raycaster.intersectObjects(pickableObjects, true);
      const validHit = hits.find(
        (h) => !h.object.userData?.isGlintOverlayMesh && !h.object.userData?.isHelper
      );

      if (!validHit) {
        // Also allow clicking any visible background block directly to select/move/rotate it!
        if (backgroundRoot.visible && backgroundRoot.children.length > 0) {
          const bgHits = raycaster.intersectObjects(backgroundRoot.children, true);
          const hitBlock = bgHits.find(
            (h) => h.object.userData?.isBackgroundBlock && !h.object.userData?.isHelper
          );
          if (hitBlock) {
            if (
              hitBlock.object.userData?.isInstancedBgBatch &&
              typeof hitBlock.instanceId === 'number'
            ) {
              const uids = hitBlock.object.userData.instanceBlockUids as string[] | undefined;
              const instUid = uids?.[hitBlock.instanceId];
              if (instUid) {
                store.setSelection({ type: 'bgBlock', blockUid: instUid });
                return;
              }
            }
            let cur: THREE.Object3D | null = hitBlock.object;
            while (cur && !cur.userData?.blockUid) {
              cur = cur.parent;
            }
            const blockUid = cur?.userData?.blockUid;
            if (typeof blockUid === 'string' && blockUid.length > 0) {
              store.setSelection({ type: 'bgBlock', blockUid });
              return;
            }
          }
        }
        // Clicking empty viewport space cleanly deselects everything & hides the gizmo!
        if (store.selection !== null) {
          store.setSelection(null);
        }
        return;
      }

      let cursor: THREE.Object3D | null = validHit.object;
      while (cursor && !cursor.userData?.entityType) {
        cursor = cursor.parent;
      }
      if (!cursor) {
        if (store.selection !== null) {
          store.setSelection(null);
        }
        return;
      }

      const ud = cursor.userData;
      const forceBone = e.shiftKey;
      const wantWholeBody = e.altKey || (store.selectionScope === 'whole' && !forceBone);
      const additive = e.ctrlKey || e.metaKey || (e.shiftKey && ud.entityType !== 'bone' && ud.entityType !== 'mobBone');

      if (ud.entityType === 'attachment' && ud.attachmentId) {
        store.setSelection({ type: 'attachment', attachmentId: ud.attachmentId }, additive);
      } else if (ud.entityType === 'bone' && ud.characterId && ud.boneName) {
        if (wantWholeBody && !forceBone) {
          store.setSelection({ type: 'character', characterId: ud.characterId }, additive);
        } else {
          store.setSelection(
            { type: 'bone', characterId: ud.characterId, bone: ud.boneName as BoneName },
            additive
          );
        }
      } else if (ud.entityType === 'mobBone' && ud.mobId && ud.mobBone) {
        if (wantWholeBody && !forceBone) {
          store.setSelection({ type: 'mob', mobId: ud.mobId }, additive);
        } else {
          store.setSelection(
            { type: 'mobBone', mobId: ud.mobId, bone: ud.mobBone as BoneName },
            additive
          );
        }
      } else if (ud.entityType === 'mob' && ud.mobId) {
        store.setSelection({ type: 'mob', mobId: ud.mobId }, additive);
      } else if (ud.entityType === 'breakable' && ud.propId) {
        store.setSelection({ type: 'breakable', propId: ud.propId }, additive);
      } else if (ud.entityType === 'cube' && ud.cubeId) {
        store.setSelection({ type: 'cube', cubeId: ud.cubeId }, additive);
      } else if (ud.entityType === 'imported' && ud.importedId) {
        store.setSelection({ type: 'imported', importedId: ud.importedId }, additive);
      } else if (ud.entityType === 'character' && ud.characterId) {
        store.setSelection({ type: 'character', characterId: ud.characterId }, additive);
      }
    };

    const onDoubleClick = (e: MouseEvent) => {
      const store = useStudioStore.getState();
      if (store.bgBuilderActive) return;
      const rect = renderer.domElement.getBoundingClientRect();
      const ndc = new THREE.Vector2(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1
      );
      raycaster.setFromCamera(ndc, activeCamera);
      const hits = raycaster.intersectObjects(pickableObjects, true);
      const validHit = hits.find((h) => h.object.visible && !h.object.userData?.isOutline);
      if (!validHit) return;
      let cursor: THREE.Object3D | null = validHit.object;
      while (cursor && !cursor.userData?.entityType) {
        cursor = cursor.parent;
      }
      if (!cursor) return;
      const ud = cursor.userData;
      if ((ud.entityType === 'bone' || ud.entityType === 'character') && ud.characterId) {
        store.setSelection({ type: 'character', characterId: ud.characterId });
        store.setTransformMode('translate');
      } else if ((ud.entityType === 'mobBone' || ud.entityType === 'mob') && ud.mobId) {
        store.setSelection({ type: 'mob', mobId: ud.mobId });
        store.setTransformMode('translate');
      }
    };

    const cameraChangeListeners = new Set<(snap: CameraRigState) => void>();
    let lastCamEmitMs = 0;

    function buildCameraSnapshot(): CameraRigState {
      const state = useStudioStore.getState();
      const pos: [number, number, number] = [
        activeCamera.position.x,
        activeCamera.position.y,
        activeCamera.position.z,
      ];
      const tgt: [number, number, number] = [orbit.target.x, orbit.target.y, orbit.target.z];
      const sph = computeSphericalFromPose(pos, tgt);
      return {
        position: [
          Number(pos[0].toFixed(3)),
          Number(pos[1].toFixed(3)),
          Number(pos[2].toFixed(3)),
        ],
        target: [
          Number(tgt[0].toFixed(3)),
          Number(tgt[1].toFixed(3)),
          Number(tgt[2].toFixed(3)),
        ],
        fov: state.cameraFov,
        roll: state.cameraRoll,
        projection: state.cameraProjection,
        yaw: sph.yaw,
        pitch: sph.pitch,
        distance: sph.distance,
      };
    }

    function emitCameraSnapshot(force = false) {
      if (cameraChangeListeners.size === 0) return;
      const now = performance.now();
      if (!force && now - lastCamEmitMs < 32) return;
      lastCamEmitMs = now;
      const snap = buildCameraSnapshot();
      cameraChangeListeners.forEach((fn) => fn(snap));
    }

    function getActiveHeroAnchor(): { pos: [number, number, number]; yawDeg: number } {
      const state = useStudioStore.getState();
      const selCharId =
        state.selection?.type === 'character' || state.selection?.type === 'bone'
          ? state.selection.characterId
          : null;
      const hero =
        (selCharId ? state.characters.find((c) => c.id === selCharId) : null) ??
        state.characters[0];
      if (!hero) {
        return { pos: [0, 0, 0], yawDeg: 0 };
      }
      return {
        pos: [hero.position[0], hero.position[1], hero.position[2]],
        yawDeg: hero.rotation[1] ?? 0,
      };
    }

    const onKeyDown = (e: KeyboardEvent) => {
      const activeTag = document.activeElement?.tagName;
      if (activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT') return;
      const store = useStudioStore.getState();

      if (e.key === 'Escape') {
        if (store.activeModal) return;
        if (store.selection !== null) {
          store.setSelection(null);
        } else if (store.bgBuilderActive && store.bgToolMode !== 'select') {
          store.setBgToolMode('select');
        }
        return;
      }

      // Free-Fly WASD / QE / Arrow camera flight when Live Camera Director is open in Free-Fly mode
      if (
        store.cameraDirectorOpen &&
        store.cameraMoveMode === 'freefly' &&
        !store.activeModal &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey
      ) {
        const code = e.code;
        const isMoveKey =
          code === 'KeyW' ||
          code === 'KeyS' ||
          code === 'KeyA' ||
          code === 'KeyD' ||
          code === 'KeyE' ||
          code === 'KeyQ';
        const isLookKey =
          code === 'ArrowLeft' ||
          code === 'ArrowRight' ||
          code === 'ArrowUp' ||
          code === 'ArrowDown';

        if ((isMoveKey || isLookKey) && store.cameraLocked) {
          e.preventDefault();
          store.notify('Camera is locked — unlock in Camera Director to move', 'info');
          return;
        }

        const moveStep = 0.65 * store.cameraMoveSpeed;
        const rotStep = 5.5 * Math.max(0.5, Math.min(2, store.cameraMoveSpeed));
        if (isMoveKey) {
          e.preventDefault();
          const dForward = code === 'KeyW' ? moveStep : code === 'KeyS' ? -moveStep : 0;
          const dRight = code === 'KeyD' ? moveStep : code === 'KeyA' ? -moveStep : 0;
          const dUp = code === 'KeyE' ? moveStep : code === 'KeyQ' ? -moveStep : 0;
          store.viewportBridge?.moveCameraPhysical(dRight, dUp, dForward);
        } else if (isLookKey) {
          e.preventDefault();
          const dYaw = code === 'ArrowRight' ? rotStep : code === 'ArrowLeft' ? -rotStep : 0;
          const dPitch = code === 'ArrowUp' ? rotStep : code === 'ArrowDown' ? -rotStep : 0;
          store.viewportBridge?.rotateCameraInPlace(dYaw, dPitch);
        }
      }
    };

    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerleave', onPointerLeave);
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('dblclick', onDoubleClick);
    renderer.domElement.addEventListener('contextmenu', onContextMenu);
    window.addEventListener('keydown', onKeyDown);

    orbit.addEventListener('start', () => {
      camTransition = null;
    });
    orbit.addEventListener('change', () => {
      emitCameraSnapshot(false);
      requestRender();
    });

    function handleCameraPreset(preset: CameraViewPreset | 'focus' | 'reset' | 'scene') {
      const target = new THREE.Vector3(0, 1.0, 0);

      if (preset === 'scene') {
        _box3.setFromObject(contentRoot);
        const size = new THREE.Vector3(2.2, 2.0, 2.2);
        if (!_box3.isEmpty()) {
          _box3.getCenter(target);
          _box3.getSize(size);
        }
        const span = Math.max(size.x, size.y * 1.15, size.z, 2.0);
        const camDist = Math.max(3.6, span * 1.32);
        camTransition = {
          targetPos: new THREE.Vector3(
            target.x + camDist * 0.28,
            Math.max(1.35, target.y + camDist * 0.24),
            target.z + camDist * 0.96
          ),
          targetLook: new THREE.Vector3(target.x, Math.max(0.9, target.y), target.z),
        };
        requestRender();
        return;
      }

      if (preset === 'focus') {
        const obj = transformControls.object ?? contentRoot;
        if (obj) {
          _box3.setFromObject(obj);
          if (!_box3.isEmpty()) {
            _box3.getCenter(target);
          }
        }
        camTransition = {
          targetPos: target.clone().add(new THREE.Vector3(1.8, 0.7, 2.4)),
          targetLook: target,
        };
        requestRender();
        return;
      }

      const anchor = getActiveHeroAnchor();
      if (preset === 'bottom') {
        camTransition = {
          targetPos: new THREE.Vector3(anchor.pos[0], anchor.pos[1] - 3.1, anchor.pos[2] + 0.05),
          targetLook: new THREE.Vector3(anchor.pos[0], anchor.pos[1] + 1.0, anchor.pos[2]),
        };
        requestRender();
        return;
      }

      const mappedPreset: CameraDirectorPresetId =
        preset === 'reset' ? 'perspective' : (preset as CameraDirectorPresetId);
      const pose = computeCharacterCameraPreset(anchor.pos, anchor.yawDeg, mappedPreset);
      useStudioStore.setState({ cameraFov: pose.fov, cameraRoll: pose.roll });
      camTransition = {
        targetPos: new THREE.Vector3(...pose.position),
        targetLook: new THREE.Vector3(...pose.target),
      };
      requestRender();
    }

    function switchCameraProjection(proj: 'perspective' | 'orthographic') {
      const nextCam = proj === 'orthographic' ? orthoCamera : perspCamera;
      if (nextCam === activeCamera) return;
      nextCam.position.copy(activeCamera.position);
      nextCam.quaternion.copy(activeCamera.quaternion);
      activeCamera = nextCam;
      orbit.object = activeCamera;
      transformControls.camera = activeCamera;
      orbit.update();
      requestRender();
    }

    // Software-WebGL-safe afterDraw fence + on-demand requestRender
    let lastFrameMs = performance.now();
    let glintElapsed = 0;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function') {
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
        const st = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (st === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 6);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 6);
    }

    function updateEnchantmentUniforms(dt: number) {
      glintElapsed += dt;
      const syncGlint = (child: THREE.Object3D) => {
        if (
          child instanceof THREE.Mesh &&
          child.material instanceof THREE.ShaderMaterial &&
          child.material.userData?.isEnchantmentGlint
        ) {
          child.material.uniforms.uTime.value = glintElapsed;
        }
      };
      contentRoot.traverse(syncGlint);
      if (armyCrowdRoot.visible && builtArmyCrowd?.hasEnchanted) {
        armyCrowdRoot.traverse(syncGlint);
      }
    }

    function renderFrame() {
      if (disposed) return;
      renderDirty = false;
      const nowMs = performance.now();
      const dt = Math.min(Math.max((nowMs - lastFrameMs) / 1000, 0), 0.1);
      lastFrameMs = nowMs;
      const state = useStudioStore.getState();

      if (state.isPlaying && state.activeClipId) {
        const clip = state.animations.find((c) => c.id === state.activeClipId);
        if (clip) {
          const span = Math.max(1, clip.endFrame - clip.startFrame);
          let nextFrame = state.currentFrame + dt * clip.fps * state.playbackSpeed;
          if (nextFrame > clip.endFrame) {
            if (clip.loop) {
              nextFrame = clip.startFrame + ((nextFrame - clip.startFrame) % span);
            } else {
              nextFrame = clip.endFrame;
              state.setIsPlaying(false);
            }
          }
          state.setCurrentFrame(nextFrame, true);
        }
      }

      if (camTransition) {
        const alpha = isSoftwareGl ? 0.55 : 1 - Math.exp(-9 * dt);
        activeCamera.position.lerp(camTransition.targetPos, alpha);
        orbit.target.lerp(camTransition.targetLook, alpha);
        if (
          activeCamera.position.distanceTo(camTransition.targetPos) < 0.015 &&
          orbit.target.distanceTo(camTransition.targetLook) < 0.015
        ) {
          activeCamera.position.copy(camTransition.targetPos);
          orbit.target.copy(camTransition.targetLook);
          camTransition = null;
          emitCameraSnapshot(true);
        } else {
          emitCameraSnapshot(false);
        }
      }

      if (hasActiveEnchantment || (armyCrowdRoot.visible && builtArmyCrowd?.hasEnchanted)) {
        updateEnchantmentUniforms(dt);
      }

      if (hasActiveBreakingAnimation) {
        const sec = nowMs / 1000;
        for (const prop of state.breakableProps) {
          if (!prop.visible) continue;
          if (!prop.animateBreaking && !(prop.kind === 'tnt' && prop.tntAnimateBlast)) continue;
          const built = breakableHandles.get(prop.id);
          if (built) {
            updateBreakablePropAnimation(built, prop, sec, latestOfficialLookup);
          }
        }
      }

      if (hasActiveMobAnimation) {
        const sec = nowMs / 1000;
        for (const mob of state.mobs) {
          if (!mob.visible || !mob.animateState) continue;
          const built = mobHandles.get(mob.id);
          if (built) {
            updateMobLiveAnimation(built, mob, sec);
          }
        }
      }

      if (hasLitNetherPortal && !isSoftwareGl) {
        const sec = nowMs / 1000;
        backgroundRoot.traverse((child) => {
          if (child.userData?.isPortalSparkle) {
            const baseY = Number(child.userData.baseY ?? child.position.y);
            const phase = Number(child.userData.phase ?? 0);
            child.position.y = baseY + Math.sin(sec * 2.1 + phase) * 0.22;
            child.rotation.y = sec * 1.4 + phase;
          }
        });
      }

      orbit.update();
      syncKeyLightToTarget(orbit.target);
      if (state.cameraRoll !== 0) {
        activeCamera.rotateZ(THREE.MathUtils.degToRad(state.cameraRoll));
      }

      // Live camera-parallax sync for custom backdrop image (60fps DOM transform, zero React re-renders)
      const imgEl = backdropImgRef.current;
      const bd = state.backgroundWorld.backdropImage;
      if (imgEl && bd?.dataUrl) {
        const offsetVec = activeCamera.position.clone().sub(orbit.target);
        const dist = Math.max(0.5, offsetVec.length());
        const yawDeg = THREE.MathUtils.radToDeg(Math.atan2(offsetVec.x, offsetVec.z));
        const pitchDeg = THREE.MathUtils.radToDeg(
          Math.asin(Math.max(-1, Math.min(1, offsetVec.y / dist)))
        );
        const pStrength = bd.parallax ?? 0;
        const pX = ((yawDeg - 34) / 90) * -18 * pStrength;
        const pY = ((pitchDeg - 14) / 60) * 12 * pStrength;
        const tx = (bd.offsetX ?? 0) + pX;
        const ty = (bd.offsetY ?? 0) + pY;
        imgEl.style.transform = `translate(${tx.toFixed(2)}%, ${ty.toFixed(2)}%) scale(${(bd.scale ?? 1.08).toFixed(3)})`;
      }

      renderer.render(scene, activeCamera);

      const needsContinuous =
        state.isPlaying ||
        Boolean(camTransition) ||
        hasActiveBreakingAnimation ||
        hasActiveMobAnimation ||
        ((hasActiveEnchantment ||
          (armyCrowdRoot.visible && Boolean(builtArmyCrowd?.hasEnchanted)) ||
          hasLitNetherPortal) &&
          !isSoftwareGl);

      const done = () => {
        renderBusy = false;
        if (disposed) return;
        if (renderDirty || needsContinuous) {
          requestRender();
        }
      };

      if (isSoftwareGl) {
        afterDraw(done);
      } else {
        done();
      }
    }

    function requestRender() {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(renderFrame);
    }

    function buildCleanExportGroup(sourceRoot: THREE.Group, name: string): THREE.Group {
      const exportGroup = new THREE.Group();
      exportGroup.name = name;
      sourceRoot.children.forEach((child) => {
        if (child.userData?.isHelper) return;
        const clone = child.clone(true);
        const toDrop: THREE.Object3D[] = [];
        clone.traverse((n) => {
          if (n.userData?.isGlintOverlayMesh || n.userData?.isHelper) {
            toDrop.push(n);
          }
        });
        toDrop.forEach((n) => n.parent?.remove(n));
        exportGroup.add(clone);
      });
      return exportGroup;
    }

    // Export, Photo Capture & Camera Rig Bridge (supports crisp tiled 4K & 8K UHD layered renders!)
    useStudioStore.getState().setViewportBridge({
      exportTransparentPng: async ({ width: outW, height: outH, transparent, layer = 'full' }) => {
        const state = useStudioStore.getState();
        const prevW = container.clientWidth || width;
        const prevH = container.clientHeight || height;
        const prevBg = scene.background;
        const prevFog = scene.fog;
        const prevGrid = gridHelper.visible;
        const prevAxes = axesHelper.visible;
        const prevGizmo = gizmoHelper.visible;
        const prevGhost = ghostGroup.visible;
        const prevContentVis = contentRoot.visible;
        const prevBgRootVis = backgroundRoot.visible;
        const prevSkyRootVis = skyWorldRoot.visible;
        const prevArmyRootVis = armyCrowdRoot.visible;

        // Hide studio helpers & gizmos for clean photo / cutout
        gridHelper.visible = false;
        axesHelper.visible = false;
        gizmoHelper.visible = false;
        ghostGroup.visible = false;

        const hiddenHelpers: THREE.Object3D[] = [];
        contentRoot.traverse((c) => {
          if (c.userData?.isHelper && c.visible) {
            c.visible = false;
            hiddenHelpers.push(c);
          }
        });

        try {
          const outCanvas = document.createElement('canvas');
          outCanvas.width = outW;
          outCanvas.height = outH;
          const ctx = outCanvas.getContext('2d');
          if (!ctx) return null;

          const sky =
            SKY_PRESET_CONFIGS[state.backgroundWorld.skyPreset] ?? SKY_PRESET_CONFIGS.studio_dark;
          const bd: BackdropImageSettings = {
            ...createDefaultBackdropImage(),
            ...(state.backgroundWorld.backdropImage ?? {}),
          };
          const atmo: BackgroundAtmosphereSettings = {
            ...createDefaultAtmosphere(),
            ...(state.backgroundWorld.atmosphere ?? {}),
          };

          // Compute exact camera parallax offset for backdrop image export
          const camOffset = activeCamera.position.clone().sub(orbit.target);
          const camDist = Math.max(0.5, camOffset.length());
          const yawDeg = THREE.MathUtils.radToDeg(Math.atan2(camOffset.x, camOffset.z));
          const pitchDeg = THREE.MathUtils.radToDeg(
            Math.asin(Math.max(-1, Math.min(1, camOffset.y / camDist)))
          );
          const pStrength = bd.parallax ?? 0;
          const totalShiftX = ((bd.offsetX ?? 0) + ((yawDeg - 34) / 90) * -18 * pStrength) / 100;
          const totalShiftY = ((bd.offsetY ?? 0) + ((pitchDeg - 14) / 60) * 12 * pStrength) / 100;

          const drawBackdropImageTo2D = async () => {
            if (!bd.dataUrl) return;
            const img = await loadImageElement(bd.dataUrl);
            if (!img || !img.naturalWidth || !img.naturalHeight) return;

            const coverScale = Math.max(outW / img.naturalWidth, outH / img.naturalHeight);
            const drawW = img.naturalWidth * coverScale * (bd.scale ?? 1.08);
            const drawH = img.naturalHeight * coverScale * (bd.scale ?? 1.08);
            const dx = (outW - drawW) / 2 + totalShiftX * outW;
            const dy = (outH - drawH) / 2 + totalShiftY * outH;
            // Scale CSS blur radius proportionally to output resolution (relative to 1080p baseline)
            const scaledBlur = Math.max(0, (bd.blur ?? 0) * (outH / 720));

            ctx.save();
            ctx.globalAlpha = Math.max(0, Math.min(1, bd.opacity ?? 1));
            ctx.filter = `blur(${scaledBlur.toFixed(1)}px) brightness(${(bd.brightness ?? 1).toFixed(2)}) contrast(${(bd.contrast ?? 1).toFixed(2)}) saturate(${(bd.saturation ?? 1).toFixed(2)})`;
            ctx.drawImage(img, dx, dy, drawW, drawH);
            ctx.restore();
          };

          // Helper: Tiled WebGL sub-frustum renderer so 4K (3840x2160) & 8K (7680x4320) render
          // with pixel-perfect sharpness on ANY GPU without exceeding WebGL MAX_TEXTURE_SIZE!
          const glContext = renderer.getContext();
          const maxRb = Number(glContext.getParameter(glContext.MAX_RENDERBUFFER_SIZE) || 4096);
          const tileMax = isSoftwareGl ? 1920 : Math.min(2048, maxRb);

          const outAspect = outW / outH;
          if (activeCamera instanceof THREE.PerspectiveCamera) {
            activeCamera.aspect = outAspect;
          } else {
            activeCamera.left = (-orthoFrustum * outAspect) / 2;
            activeCamera.right = (orthoFrustum * outAspect) / 2;
          }

          const renderWebGLPassOntoComposite = () => {
            scene.background = null;
            renderer.setClearColor(0x000000, 0);
            renderer.setPixelRatio(1);

            const cols = Math.ceil(outW / tileMax);
            const rows = Math.ceil(outH / tileMax);

            for (let r = 0; r < rows; r++) {
              for (let c = 0; c < cols; c++) {
                const tx = c * tileMax;
                const ty = r * tileMax;
                const tw = Math.min(tileMax, outW - tx);
                const th = Math.min(tileMax, outH - ty);

                activeCamera.setViewOffset(outW, outH, tx, ty, tw, th);
                activeCamera.updateProjectionMatrix();
                orbit.update();
                syncKeyLightToTarget(orbit.target);
                if (state.cameraRoll !== 0) {
                  activeCamera.rotateZ(THREE.MathUtils.degToRad(state.cameraRoll));
                }

                renderer.setSize(tw, th, false);
                renderer.render(scene, activeCamera);
                ctx.drawImage(renderer.domElement, tx, ty, tw, th);
              }
            }
            activeCamera.clearViewOffset();
          };

          if (layer === 'character_cutout') {
            if (!transparent) {
              ctx.fillStyle = sky.colorHex || '#131720';
              ctx.fillRect(0, 0, outW, outH);
            }
            scene.fog = null;
            contentRoot.visible = true;
            backgroundRoot.visible = false;
            skyWorldRoot.visible = false;
            armyCrowdRoot.visible = false;
            renderWebGLPassOntoComposite();
          } else if (layer === 'background_only') {
            if (!transparent) {
              ctx.fillStyle = sky.colorHex || '#131720';
              ctx.fillRect(0, 0, outW, outH);
              await drawBackdropImageTo2D();
            }
            scene.fog = !transparent && prevSkyRootVis ? prevFog : null;
            contentRoot.visible = false;
            backgroundRoot.visible = true;
            skyWorldRoot.visible = !transparent && prevSkyRootVis;
            armyCrowdRoot.visible = prevArmyRootVis;
            renderWebGLPassOntoComposite();
            drawSmokeLayerOn2D(ctx, outW, outH, atmo);
            drawColorAndVignetteOn2D(ctx, outW, outH, atmo);
          } else {
            // 'full' layered shot: 3D Sky & World -> Blurred Backdrop Image -> 3D Background Blocks + Army -> Smoke -> 3D Character -> Color/Vignette
            if (!transparent) {
              ctx.fillStyle = sky.colorHex || '#131720';
              ctx.fillRect(0, 0, outW, outH);
              await drawBackdropImageTo2D();
            }
            if (
              state.backgroundWorld.visible &&
              (backgroundRoot.children.length > 0 || prevArmyRootVis || (!transparent && prevSkyRootVis))
            ) {
              scene.fog = !transparent && prevSkyRootVis ? prevFog : null;
              contentRoot.visible = false;
              backgroundRoot.visible = true;
              skyWorldRoot.visible = !transparent && prevSkyRootVis;
              armyCrowdRoot.visible = prevArmyRootVis;
              renderWebGLPassOntoComposite();
            }
            drawSmokeLayerOn2D(ctx, outW, outH, atmo);
            scene.fog = null;
            contentRoot.visible = true;
            backgroundRoot.visible = false;
            skyWorldRoot.visible = false;
            armyCrowdRoot.visible = false;
            renderWebGLPassOntoComposite();
            drawColorAndVignetteOn2D(ctx, outW, outH, atmo);
          }

          return outCanvas.toDataURL('image/png');
        } finally {
          // Restore viewport state cleanly
          activeCamera.clearViewOffset();
          gridHelper.visible = prevGrid;
          axesHelper.visible = prevAxes;
          gizmoHelper.visible = prevGizmo;
          ghostGroup.visible = prevGhost;
          contentRoot.visible = prevContentVis;
          backgroundRoot.visible = prevBgRootVis;
          skyWorldRoot.visible = prevSkyRootVis;
          armyCrowdRoot.visible = prevArmyRootVis;
          scene.fog = prevFog;
          hiddenHelpers.forEach((h) => {
            h.visible = true;
          });
          scene.background = prevBg;
          syncSceneBackdrop(state);

          const curAspect = prevW / prevH;
          if (activeCamera instanceof THREE.PerspectiveCamera) {
            activeCamera.aspect = curAspect;
          } else {
            activeCamera.left = (-orthoFrustum * curAspect) / 2;
            activeCamera.right = (orthoFrustum * curAspect) / 2;
          }
          activeCamera.updateProjectionMatrix();
          renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
          renderer.setSize(prevW, prevH, true);
          requestRender();
        }
      },

      exportGLB: async (binary) => {
        const exporter = new GLTFExporter();
        const exportGroup = buildCleanExportGroup(
          contentRoot,
          useStudioStore.getState().projectName || 'UltraOP_Model'
        );
        return new Promise((resolve) => {
          exporter.parse(
            exportGroup,
            (res) => {
              if (res instanceof ArrayBuffer) {
                resolve(new Blob([res], { type: 'model/gltf-binary' }));
              } else {
                resolve(
                  new Blob([JSON.stringify(res, null, 2)], {
                    type: 'model/gltf+json',
                  })
                );
              }
            },
            () => resolve(null),
            { binary }
          );
        });
      },

      exportOBJ: () => {
        const exporter = new OBJExporter();
        const exportGroup = buildCleanExportGroup(contentRoot, 'UltraOP_Model');
        return exporter.parse(exportGroup);
      },

      exportBackgroundGLB: async (binary) => {
        const exporter = new GLTFExporter();
        const exportGroup = buildCleanExportGroup(
          backgroundRoot,
          useStudioStore.getState().backgroundWorld.name || 'UltraOP_Background'
        );
        return new Promise((resolve) => {
          exporter.parse(
            exportGroup,
            (res) => {
              if (res instanceof ArrayBuffer) {
                resolve(new Blob([res], { type: 'model/gltf-binary' }));
              } else {
                resolve(
                  new Blob([JSON.stringify(res, null, 2)], {
                    type: 'model/gltf+json',
                  })
                );
              }
            },
            () => resolve(null),
            { binary }
          );
        });
      },

      exportBackgroundOBJ: () => {
        const exporter = new OBJExporter();
        const exportGroup = buildCleanExportGroup(backgroundRoot, 'UltraOP_Background');
        return exporter.parse(exportGroup);
      },

      getCameraSnapshot: () => buildCameraSnapshot(),

      setCameraSpherical: (yawDeg, pitchDeg, distance, fov, roll) => {
        camTransition = null;
        const tgt: [number, number, number] = [orbit.target.x, orbit.target.y, orbit.target.z];
        const nextPos = computePositionFromSpherical(tgt, yawDeg, pitchDeg, distance);
        activeCamera.position.set(nextPos[0], nextPos[1], nextPos[2]);

        if (typeof fov === 'number') {
          const clampedFov = Math.max(15, Math.min(100, fov));
          perspCamera.fov = clampedFov;
          perspCamera.updateProjectionMatrix();
          useStudioStore.setState({ cameraFov: clampedFov });
        }
        if (typeof roll === 'number') {
          useStudioStore.setState({ cameraRoll: roll });
        }
        orbit.update();
        emitCameraSnapshot(true);
        requestRender();
      },

      setCameraPose: (position, target, fov, roll) => {
        camTransition = null;
        activeCamera.position.set(position[0], position[1], position[2]);
        orbit.target.set(target[0], target[1], target[2]);
        if (typeof fov === 'number') {
          const clampedFov = Math.max(15, Math.min(100, fov));
          perspCamera.fov = clampedFov;
          perspCamera.updateProjectionMatrix();
          useStudioStore.setState({ cameraFov: clampedFov });
        }
        if (typeof roll === 'number') {
          useStudioStore.setState({ cameraRoll: roll });
        }
        orbit.update();
        emitCameraSnapshot(true);
        requestRender();
      },

      moveCameraPhysical: (deltaRight, deltaUp, deltaForward) => {
        camTransition = null;
        const pos: [number, number, number] = [
          activeCamera.position.x,
          activeCamera.position.y,
          activeCamera.position.z,
        ];
        const tgt: [number, number, number] = [orbit.target.x, orbit.target.y, orbit.target.z];
        const moved = computePhysicalCameraMove(pos, tgt, deltaRight, deltaUp, deltaForward);
        activeCamera.position.set(moved.position[0], moved.position[1], moved.position[2]);
        orbit.target.set(moved.target[0], moved.target[1], moved.target[2]);
        orbit.update();
        emitCameraSnapshot(true);
        requestRender();
      },

      rotateCameraInPlace: (deltaYawDeg, deltaPitchDeg) => {
        camTransition = null;
        const pos: [number, number, number] = [
          activeCamera.position.x,
          activeCamera.position.y,
          activeCamera.position.z,
        ];
        const tgt: [number, number, number] = [orbit.target.x, orbit.target.y, orbit.target.z];
        const { target: nextTgt } = computeInPlaceCameraLook(pos, tgt, deltaYawDeg, deltaPitchDeg);
        orbit.target.set(nextTgt[0], nextTgt[1], nextTgt[2]);
        orbit.update();
        emitCameraSnapshot(true);
        requestRender();
      },

      orbitCameraBy: (deltaYawDeg, deltaPitchDeg, deltaDist = 0) => {
        camTransition = null;
        const pos: [number, number, number] = [
          activeCamera.position.x,
          activeCamera.position.y,
          activeCamera.position.z,
        ];
        const tgt: [number, number, number] = [orbit.target.x, orbit.target.y, orbit.target.z];
        const sph = computeSphericalFromPose(pos, tgt);
        const nextPos = computePositionFromSpherical(
          tgt,
          sph.yaw + deltaYawDeg,
          sph.pitch + deltaPitchDeg,
          sph.distance + deltaDist
        );
        activeCamera.position.set(nextPos[0], nextPos[1], nextPos[2]);
        orbit.update();
        emitCameraSnapshot(true);
        requestRender();
      },

      applyCharacterCameraPreset: (preset) => {
        const anchor = getActiveHeroAnchor();
        const pose = computeCharacterCameraPreset(anchor.pos, anchor.yawDeg, preset);
        perspCamera.fov = pose.fov;
        perspCamera.updateProjectionMatrix();
        useStudioStore.setState({ cameraFov: pose.fov, cameraRoll: pose.roll });
        camTransition = {
          targetPos: new THREE.Vector3(...pose.position),
          targetLook: new THREE.Vector3(...pose.target),
        };
        emitCameraSnapshot(true);
        requestRender();
      },

      subscribeCameraChange: (listener) => {
        cameraChangeListeners.add(listener);
        return () => {
          cameraChangeListeners.delete(listener);
        };
      },
    });

    // Subscribe to Zustand store updates cleanly without remounting WebGL
    let prevViewNonce = 0;
    let prevBookmarkNonce = 0;

    const unsubscribe = useStudioStore.subscribe((next, prev) => {
      if (next.cameraLocked !== prev.cameraLocked) {
        orbit.enabled = !next.cameraLocked;
      }
      if (next.cameraProjection !== prev.cameraProjection) {
        switchCameraProjection(next.cameraProjection);
        emitCameraSnapshot(true);
      }
      if (next.cameraFov !== prev.cameraFov) {
        perspCamera.fov = next.cameraFov;
        perspCamera.updateProjectionMatrix();
        emitCameraSnapshot(true);
        requestRender();
      }
      if (next.cameraRoll !== prev.cameraRoll) {
        emitCameraSnapshot(true);
        requestRender();
      }
      if (next.cameraBookmarkRequest && next.cameraBookmarkRequest.nonce !== prevBookmarkNonce) {
        prevBookmarkNonce = next.cameraBookmarkRequest.nonce;
        const req = next.cameraBookmarkRequest;
        switchCameraProjection(req.projection);
        perspCamera.fov = req.fov;
        perspCamera.updateProjectionMatrix();
        camTransition = {
          targetPos: new THREE.Vector3(...req.position),
          targetLook: new THREE.Vector3(...req.target),
        };
        requestRender();
      }

      if (
        next.characters !== prev.characters ||
        next.attachments !== prev.attachments ||
        next.mobs !== prev.mobs ||
        next.breakableProps !== prev.breakableProps ||
        next.customCubes !== prev.customCubes ||
        next.customGroups !== prev.customGroups ||
        next.importedModels !== prev.importedModels ||
        next.skins !== prev.skins ||
        next.resourcePacks !== prev.resourcePacks ||
        next.showGrid !== prev.showGrid ||
        next.showAxes !== prev.showAxes ||
        next.transparentBackground !== prev.transparentBackground ||
        next.bgBuilderActive !== prev.bgBuilderActive ||
        next.workspaceMode !== prev.workspaceMode ||
        next.hideCharactersInBgMode !== prev.hideCharactersInBgMode
      ) {
        rebuildSceneFromStore();
      } else if (next.selection !== prev.selection) {
        const wasOrIsBgBlock =
          next.selection?.type === 'bgBlock' || prev.selection?.type === 'bgBlock';
        if (wasOrIsBgBlock && next.selection?.type !== 'bone' && prev.selection?.type !== 'bone' && next.selection?.type !== 'mobBone' && prev.selection?.type !== 'mobBone' && next.selection?.type !== 'character' && prev.selection?.type !== 'character' && next.selection?.type !== 'cube' && prev.selection?.type !== 'cube') {
          attachGizmoToSelection(next);
          requestRender();
        } else {
          rebuildSceneFromStore();
        }
      } else if (next.backgroundWorld !== prev.backgroundWorld) {
        if (canSyncBgTransformsInPlace(next, prev)) {
          syncBgTransformsInPlace(next);
          syncSceneBackdrop(next);
          requestRender();
        } else {
          rebuildBackgroundOnly(next, createOfficialTextureLookup(next));
          requestRender();
        }
      }

      if (next.cameraViewRequest && next.cameraViewRequest.nonce !== prevViewNonce) {
        prevViewNonce = next.cameraViewRequest.nonce;
        handleCameraPreset(next.cameraViewRequest.preset);
      }
      if (
        next.bgBrushSize !== prev.bgBrushSize ||
        next.bgToolMode !== prev.bgToolMode
      ) {
        ghostGroup.scale.set(next.bgBrushSize, 1, next.bgBrushSize);
        if (next.bgToolMode === 'select') {
          ghostGroup.visible = false;
          hoveredBgTarget = null;
        }
        attachGizmoToSelection(next);
        requestRender();
      } else if (
        next.transformMode !== prev.transformMode ||
        next.transformSpace !== prev.transformSpace
      ) {
        transformControls.setMode(next.transformMode);
        transformControls.setSpace(next.transformSpace);
        requestRender();
      } else if (next.isPlaying && !prev.isPlaying) {
        lastFrameMs = performance.now();
        requestRender();
      }
    });

    const resizeObserver = new ResizeObserver(() => {
      if (disposed) return;
      const w = Math.max(container.clientWidth, 100);
      const h = Math.max(container.clientHeight, 100);
      setViewportSize({ w, h });
      const asp = w / h;
      perspCamera.aspect = asp;
      perspCamera.updateProjectionMatrix();
      orthoCamera.left = (-orthoFrustum * asp) / 2;
      orthoCamera.right = (orthoFrustum * asp) / 2;
      orthoCamera.top = orthoFrustum / 2;
      orthoCamera.bottom = -orthoFrustum / 2;
      orthoCamera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    });
    resizeObserver.observe(container);
    setViewportSize({ w: width, h: height });

    const unsubGlint = onOfficialGlintLoaded(() => requestRender());
    const unsubParticles = onOfficialParticleLoaded(() => requestRender());
    const unsubMobs = onOfficialMobTextureLoaded(() => {
      if (useStudioStore.getState().mobs.length > 0) {
        scheduleRebuild();
      } else {
        requestRender();
      }
    });
    const unsubCatalogTex = onOfficialCatalogTextureLoaded(() => requestRender());
    const unsubArmorTrims = onOfficialArmorTrimLoaded(() => scheduleRebuild());
    const unsubSkyWorldTex = onSkyWorldTextureLoaded(() => requestRender());

    rebuildSceneFromStore();
    if (!isSoftwareGl) {
      renderer.compile(scene, activeCamera);
    }
    requestRender();

    return () => {
      disposed = true;
      if (rebuildTimer !== null) clearTimeout(rebuildTimer);
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      unsubscribe();
      unsubGlint();
      unsubParticles();
      unsubMobs();
      unsubCatalogTex();
      unsubArmorTrims();
      unsubSkyWorldTex();
      resizeObserver.disconnect();
      cameraChangeListeners.clear();
      useStudioStore.getState().setViewportBridge(null);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerleave', onPointerLeave);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('dblclick', onDoubleClick);
      renderer.domElement.removeEventListener('contextmenu', onContextMenu);
      window.removeEventListener('keydown', onKeyDown);
      transformControls.dispose();
      orbit.dispose();
      characterHandles.forEach((h) => h.dispose());
      mobHandles.forEach((h) => h.dispose());
      breakableHandles.forEach((h) => h.dispose());
      disposeSubtreeResources(backgroundRoot);
      disposeSubtreeResources(contentRoot);
      dataUrlTextureCache.forEach((t) => t.dispose());
      tintedOfficialTexCache.forEach((t) => t.dispose());
      contactShadowGeo.dispose();
      contactShadowMat.dispose();
      contactShadowTex.dispose();
      ghostBoxGeo.dispose();
      ghostEdgesGeo.dispose();
      ghostFillMat.dispose();
      ghostWireMat.dispose();
      borderGeo.dispose();
      borderMat.dispose();
      if (builtSkyWorld) {
        builtSkyWorld.dispose();
        builtSkyWorld = null;
      }
      if (builtArmyCrowd) {
        builtArmyCrowd.dispose();
        builtArmyCrowd = null;
      }
      setGunEnvironmentMap(null);
      gunEnvRT?.dispose();
      renderer.dispose();
    };
  }, []);

  // Drag-and-drop asset from Left Library onto 3D viewport
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const assetId = e.dataTransfer.getData('application/x-ultraop-asset');
    if (assetId) {
      useStudioStore.getState().attachCatalogAsset(assetId);
      return;
    }
    const poseId = e.dataTransfer.getData('application/x-ultraop-pose');
    if (poseId) {
      const s = useStudioStore.getState();
      const charId =
        s.selection?.type === 'character' || s.selection?.type === 'bone'
          ? s.selection.characterId
          : s.characters[0]?.id;
      if (charId) s.applyPosePreset(charId, poseId);
      return;
    }
    const skinId = e.dataTransfer.getData('application/x-ultraop-skin');
    if (skinId) {
      const s = useStudioStore.getState();
      const charId =
        s.selection?.type === 'character' || s.selection?.type === 'bone'
          ? s.selection.characterId
          : s.characters[0]?.id;
      if (charId) s.applySkinToCharacter(charId, skinId);
      return;
    }
  };

  const viewButtons: Array<{ id: CameraViewPreset; label: string }> = [
    { id: 'hero_right', label: 'Hero' },
    { id: 'front', label: 'Front' },
    { id: 'back', label: 'Back' },
    { id: 'left', label: 'Left' },
    { id: 'right', label: 'Right' },
    { id: 'top', label: 'Top' },
  ];

  const selectionLabel = (() => {
    if (bgBuilderActive) {
      if (bgToolMode === 'select') {
        return selection?.type === 'bgBlock'
          ? `BG Block Selected (G/R/S · ${bgBlockCount} blocks)`
          : `Background Studio (SELECT · ${bgBlockCount} blocks)`;
      }
      return `Background Studio (${bgToolMode.toUpperCase()} · ${bgBlockCount} blocks)`;
    }
    if (!selection) return 'No selection';
    if (selection.type === 'characterGroup') return `All Characters (${characterCount})`;
    if (selection.type === 'character') return 'Character';
    if (selection.type === 'bone') return `Bone: ${selection.bone}`;
    if (selection.type === 'attachment') return 'Attached Object';
    if (selection.type === 'mob') return 'Minecraft Mob';
    if (selection.type === 'mobBone') return `Mob Limb: ${selection.bone}`;
    if (selection.type === 'breakable') return 'Breakable Prop';
    if (selection.type === 'bgBlock') return 'Background Block (G / R / S)';
    if (selection.type === 'cube') return 'Model Cube';
    return 'Imported Mesh';
  })();

  const isCheckerboard = transparentBackground || bgSkyPreset === 'transparent';
  const skyHex = SKY_PRESET_CONFIGS[bgSkyPreset]?.colorHex ?? '#131720';

  // Compute exact centered Camera Frame crop rectangle inside the viewport (clear of top HUD + frame controls bar)
  const frameBox = (() => {
    if (!cameraFrame.enabled) return null;
    const padX = 36;
    const padTop = 108;
    const padBottom = 46;
    const availW = Math.max(120, viewportSize.w - padX * 2);
    const availH = Math.max(120, viewportSize.h - padTop - padBottom);
    const targetRatio = aspectStringToRatio(cameraFrame.aspect);
    let fw = availW;
    let fh = fw / targetRatio;
    if (fh > availH) {
      fh = availH;
      fw = fh * targetRatio;
    }
    const left = Math.round((viewportSize.w - fw) / 2);
    const top = Math.round(padTop + (availH - fh) / 2);
    const dims = getExportDimensionsForAspect(cameraFrame.aspect, cameraFrame.targetQuality);
    return { left, top, width: Math.round(fw), height: Math.round(fh), dims };
  })();

  return (
    <div
      className={`relative flex-1 min-w-0 h-full overflow-hidden select-none ${
        isCheckerboard ? 'checkerboard-bg' : ''
      }`}
      style={isCheckerboard ? undefined : { backgroundColor: skyHex }}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
      data-testid="viewport-3d-container"
    >
      {/* Layer 1: Custom Backdrop Image behind 3D Blocks (respects Hide Background toggle) */}
      {bgVisible && backdropImage.dataUrl && !isCheckerboard && (
        <div
          className="pointer-events-none absolute inset-0 overflow-hidden z-0"
          data-testid="viewport-backdrop-image-layer"
        >
          <img
            ref={backdropImgRef}
            src={backdropImage.dataUrl}
            alt="Background backdrop"
            className="w-full h-full object-cover will-change-transform"
            style={{
              opacity: backdropImage.opacity,
              filter: `blur(${backdropImage.blur}px) brightness(${backdropImage.brightness}) contrast(${backdropImage.contrast}) saturate(${backdropImage.saturation})`,
              transform: `translate(${backdropImage.offsetX}%, ${backdropImage.offsetY}%) scale(${backdropImage.scale})`,
            }}
          />
        </div>
      )}

      {/* Layer 2: Dedicated WebGL 3D Canvas (3D Background Blocks + 3D Character) */}
      <div
        ref={mountRef}
        className={`relative z-[1] w-full h-full ${
          bgBuilderActive && bgToolMode !== 'select' ? 'cursor-crosshair' : ''
        }`}
        data-testid="viewport-webgl-mount"
      />

      {/* Layer 3: Atmospheric Smoke / Mist + Color Grading + Vignette Overlays */}
      {bgVisible && atmosphere.smokeDensity > 0.01 && (
        <div
          className="pointer-events-none absolute inset-0 z-[2]"
          data-testid="viewport-smoke-layer"
          style={{
            backgroundImage: [
              `linear-gradient(to top, ${hexToRgba(atmosphere.smokeColor, atmosphere.smokeDensity * 0.68)} 0%, ${hexToRgba(atmosphere.smokeColor, atmosphere.smokeDensity * 0.28)} ${Math.round(atmosphere.smokeHeight * 55)}%, ${hexToRgba(atmosphere.smokeColor, 0)} ${Math.round(atmosphere.smokeHeight * 100)}%)`,
              `radial-gradient(ellipse 46% 36% at 22% 92%, ${hexToRgba(atmosphere.smokeColor, atmosphere.smokeDensity * 0.42)} 0%, transparent 72%)`,
              `radial-gradient(ellipse 50% 38% at 78% 90%, ${hexToRgba(atmosphere.smokeColor, atmosphere.smokeDensity * 0.42)} 0%, transparent 74%)`,
            ].join(', '),
          }}
        />
      )}

      {bgVisible && atmosphere.tintOpacity > 0.01 && (
        <div
          className="pointer-events-none absolute inset-0 z-[3]"
          data-testid="viewport-color-tint-layer"
          style={{
            backgroundColor: atmosphere.tintColor,
            opacity: atmosphere.tintOpacity,
            mixBlendMode: atmosphere.tintBlendMode,
          }}
        />
      )}

      {bgVisible && atmosphere.vignette > 0.01 && (
        <div
          className="pointer-events-none absolute inset-0 z-[4]"
          style={{
            background: `radial-gradient(circle at center, transparent 42%, rgba(0, 0, 0, ${atmosphere.vignette}) 100%)`,
          }}
        />
      )}

      {/* Layer 4: Live Camera Frame Viewfinder Grill (16:9 / 9:16 / 1:1 / 4:3 / 21:9 + Switchable Camera Grids + Safe Area) */}
      {frameBox && (() => {
        const activeGrid: CameraGridStyle =
          cameraFrame.gridStyle ?? (cameraFrame.showRuleOfThirds ? 'thirds' : 'none');
        return (
          <div
            className="pointer-events-none absolute inset-0 z-[6]"
            data-testid="viewport-camera-frame-overlay"
          >
            {/* Outer letterbox / pillarbox masks */}
            <div
              className="absolute top-0 left-0 right-0 bg-black/62"
              style={{ height: frameBox.top }}
            />
            <div
              className="absolute bottom-0 left-0 right-0 bg-black/62"
              style={{ top: frameBox.top + frameBox.height }}
            />
            <div
              className="absolute left-0 bg-black/62"
              style={{ top: frameBox.top, height: frameBox.height, width: frameBox.left }}
            />
            <div
              className="absolute right-0 bg-black/62"
              style={{
                top: frameBox.top,
                height: frameBox.height,
                left: frameBox.left + frameBox.width,
              }}
            />

            {/* Active Camera Viewfinder Frame */}
            <div
              className="absolute border-2 border-emerald-400/95 shadow-[0_0_0_1px_rgba(0,0,0,0.75)]"
              style={{
                left: frameBox.left,
                top: frameBox.top,
                width: frameBox.width,
                height: frameBox.height,
              }}
            >
              {/* Pro Camera Viewfinder Corner Brackets */}
              <div className="absolute -top-0.5 -left-0.5 w-4 h-4 border-t-[3px] border-l-[3px] border-white" />
              <div className="absolute -top-0.5 -right-0.5 w-4 h-4 border-t-[3px] border-r-[3px] border-white" />
              <div className="absolute -bottom-0.5 -left-0.5 w-4 h-4 border-b-[3px] border-l-[3px] border-white" />
              <div className="absolute -bottom-0.5 -right-0.5 w-4 h-4 border-b-[3px] border-r-[3px] border-white" />

              {/* Composition Camera Grill Lines */}
              {(activeGrid === 'thirds' || activeGrid === 'diagonals') && (
                <>
                  <div className="absolute inset-y-0 left-1/3 w-px bg-white/40 shadow-[0_0_2px_rgba(0,0,0,0.85)]" />
                  <div className="absolute inset-y-0 left-2/3 w-px bg-white/40 shadow-[0_0_2px_rgba(0,0,0,0.85)]" />
                  <div className="absolute inset-x-0 top-1/3 h-px bg-white/40 shadow-[0_0_2px_rgba(0,0,0,0.85)]" />
                  <div className="absolute inset-x-0 top-2/3 h-px bg-white/40 shadow-[0_0_2px_rgba(0,0,0,0.85)]" />
                  {/* 4 Power-Point Intersection Crosshairs */}
                  {[
                    ['33.333%', '33.333%'],
                    ['66.666%', '33.333%'],
                    ['33.333%', '66.666%'],
                    ['66.666%', '66.666%'],
                  ].map(([lx, ly], idx) => (
                    <div
                      key={idx}
                      className="absolute w-2.5 h-2.5 -translate-x-1/2 -translate-y-1/2"
                      style={{ left: lx, top: ly }}
                    >
                      <div className="absolute inset-x-0 top-1/2 h-[1.5px] -translate-y-1/2 bg-emerald-300/85" />
                      <div className="absolute inset-y-0 left-1/2 w-[1.5px] -translate-x-1/2 bg-emerald-300/85" />
                    </div>
                  ))}
                </>
              )}

              {activeGrid === 'quads' && (
                <>
                  {['25%', '50%', '75%'].map((pos) => (
                    <React.Fragment key={pos}>
                      <div
                        className="absolute inset-y-0 w-px bg-white/40 shadow-[0_0_2px_rgba(0,0,0,0.85)]"
                        style={{ left: pos }}
                      />
                      <div
                        className="absolute inset-x-0 h-px bg-white/40 shadow-[0_0_2px_rgba(0,0,0,0.85)]"
                        style={{ top: pos }}
                      />
                    </React.Fragment>
                  ))}
                </>
              )}

              {activeGrid === 'golden' && (
                <>
                  <div className="absolute inset-y-0 left-[38.2%] w-px bg-amber-300/55 shadow-[0_0_2px_rgba(0,0,0,0.85)]" />
                  <div className="absolute inset-y-0 left-[61.8%] w-px bg-amber-300/55 shadow-[0_0_2px_rgba(0,0,0,0.85)]" />
                  <div className="absolute inset-x-0 top-[38.2%] h-px bg-amber-300/55 shadow-[0_0_2px_rgba(0,0,0,0.85)]" />
                  <div className="absolute inset-x-0 top-[61.8%] h-px bg-amber-300/55 shadow-[0_0_2px_rgba(0,0,0,0.85)]" />
                </>
              )}

              {activeGrid === 'crosshair' && (
                <>
                  <div className="absolute inset-y-0 left-1/2 w-px bg-white/35" />
                  <div className="absolute inset-x-0 top-1/2 h-px bg-white/35" />
                  <div className="absolute left-1/2 top-1/2 w-10 h-10 -translate-x-1/2 -translate-y-1/2 rounded-full border border-emerald-300/80 shadow-[0_0_0_1px_rgba(0,0,0,0.65)]" />
                  <div className="absolute left-1/2 top-1/2 w-1.5 h-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-emerald-400" />
                </>
              )}

              {activeGrid === 'diagonals' && (
                <svg
                  className="absolute inset-0 w-full h-full"
                  viewBox="0 0 100 100"
                  preserveAspectRatio="none"
                >
                  <line
                    x1="0"
                    y1="0"
                    x2="100"
                    y2="100"
                    stroke="rgba(255,255,255,0.28)"
                    strokeWidth="0.35"
                    strokeDasharray="1.8 1.4"
                  />
                  <line
                    x1="100"
                    y1="0"
                    x2="0"
                    y2="100"
                    stroke="rgba(255,255,255,0.28)"
                    strokeWidth="0.35"
                    strokeDasharray="1.8 1.4"
                  />
                </svg>
              )}

              {/* Optional Action / Title Safe Area Guide */}
              {cameraFrame.showSafeArea && (
                <div
                  data-testid="camera-frame-safe-area"
                  className="absolute inset-[7%] border border-dashed border-sky-300/45"
                >
                  <span className="absolute bottom-1 right-1.5 text-[9px] font-mono-num text-sky-200/75 bg-black/55 px-1 rounded">
                    SAFE AREA
                  </span>
                </div>
              )}

              <div className="absolute top-2 left-2 px-2 py-0.5 rounded bg-black/75 border border-emerald-500/60 text-[10px] font-mono-num text-emerald-300">
                FRAME {cameraFrame.aspect} · {activeGrid.toUpperCase()} · {frameBox.dims.label}
              </div>
            </div>
          </div>
        );
      })()}

      {contextLost && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#111318]/90 text-sm text-[#E8ECF2] z-20">
          WebGL context lost. Restoring 3D viewport...
        </div>
      )}

      {/* Top Viewport HUD Stack (Responsive non-overlapping flex-col container) */}
      <div className="pointer-events-none absolute top-2 inset-x-2 z-10 flex flex-col gap-1.5">
        <div className="flex flex-wrap items-center justify-between gap-1.5">
        {/* Compact Gizmo & Transform Controls */}
        <div className="pointer-events-auto flex items-center gap-0.5 bg-[#181C24]/95 border border-[#2B313E] rounded-md p-0.5 shadow-md">
          <button
            type="button"
            onClick={() => setTransformMode('translate')}
            title="Move Gizmo (G)"
            aria-label="Move Gizmo"
            className={`flex items-center gap-1 px-1.5 py-1 text-[11px] rounded transition-colors whitespace-nowrap ${
              transformMode === 'translate'
                ? 'bg-emerald-600 text-white font-medium'
                : 'text-[#A0A8B8] hover:text-white hover:bg-[#252B37]'
            }`}
          >
            <Move className="w-3 h-3" />
            Move
          </button>
          <button
            type="button"
            onClick={() => setTransformMode('rotate')}
            title="Rotate Gizmo (R)"
            aria-label="Rotate Gizmo"
            className={`flex items-center gap-1 px-1.5 py-1 text-[11px] rounded transition-colors whitespace-nowrap ${
              transformMode === 'rotate'
                ? 'bg-emerald-600 text-white font-medium'
                : 'text-[#A0A8B8] hover:text-white hover:bg-[#252B37]'
            }`}
          >
            <Rotate3d className="w-3 h-3" />
            Rotate
          </button>
          <button
            type="button"
            onClick={() => setTransformMode('scale')}
            title="Scale Gizmo (S)"
            aria-label="Scale Gizmo"
            className={`flex items-center gap-1 px-1.5 py-1 text-[11px] rounded transition-colors whitespace-nowrap ${
              transformMode === 'scale'
                ? 'bg-emerald-600 text-white font-medium'
                : 'text-[#A0A8B8] hover:text-white hover:bg-[#252B37]'
            }`}
          >
            <Scaling className="w-3 h-3" />
            Scale
          </button>

          <div className="w-px h-3.5 bg-[#2B313E] mx-0.5" />

          <button
            type="button"
            onClick={() =>
              setTransformSpace(transformSpace === 'local' ? 'world' : 'local')
            }
            title="Toggle Local / World Coordinate Space"
            aria-label="Toggle Local or World Space"
            className="px-1.5 py-1 text-[11px] text-[#C8D0DE] hover:text-white hover:bg-[#252B37] rounded font-mono-num whitespace-nowrap"
          >
            {transformSpace === 'local' ? 'Local' : 'World'}
          </button>

          <div className="w-px h-3.5 bg-[#2B313E] mx-0.5" />

          <button
            type="button"
            data-testid="toggle-selection-scope-btn"
            onClick={() =>
              setSelectionScope(selectionScope === 'whole' ? 'bone' : 'whole')
            }
            title="Switch Click Mode: Whole Body (Move/Rotate entire Character/Mob) vs Pose Bone (Alt+Click = Whole Body, Shift+Click = Limb)"
            aria-label="Toggle Whole Body or Pose Bone Selection"
            className={`flex items-center gap-1 px-1.5 py-1 text-[11px] rounded transition-colors whitespace-nowrap ${
              selectionScope === 'whole'
                ? 'bg-amber-600 text-white font-medium'
                : 'text-[#C8D0DE] hover:text-white hover:bg-[#252B37]'
            }`}
          >
            <User className="w-3 h-3" />
            {selectionScope === 'whole' ? 'Whole Body' : 'Pose Bone'}
          </button>

          <button
            type="button"
            data-testid="viewport-move-all-btn"
            onClick={() => selectCharacterGroup()}
            title="Move, Rotate, or Ground ALL characters together as one group"
            aria-label="Move All Characters"
            className={`flex items-center gap-1 px-1.5 py-1 text-[11px] rounded transition-colors whitespace-nowrap ${
              selection?.type === 'characterGroup'
                ? 'bg-emerald-600 text-white font-medium'
                : 'text-[#C8D0DE] hover:text-white hover:bg-[#252B37]'
            }`}
          >
            <Users className="w-3 h-3" />
            Move All
          </button>
        </div>

        {/* Compact Camera & Viewport Display Bar */}
        <div className="pointer-events-auto flex items-center gap-0.5 max-w-full overflow-x-auto bg-[#181C24]/95 border border-[#2B313E] rounded-md p-0.5 shadow-md">
          <button
            type="button"
            onClick={() =>
              setCameraProjection(
                cameraProjection === 'perspective' ? 'orthographic' : 'perspective'
              )
            }
            title="Switch Perspective / Orthographic Camera"
            aria-label="Toggle Camera Projection"
            className="flex items-center gap-1 px-1.5 py-1 text-[11px] text-[#C8D0DE] hover:text-white hover:bg-[#252B37] rounded whitespace-nowrap"
          >
            <Camera className="w-3 h-3 text-sky-400" />
            {cameraProjection === 'perspective' ? 'Persp' : 'Ortho'}
          </button>

          <div className="w-px h-3.5 bg-[#2B313E] mx-0.5 shrink-0" />

          {viewButtons.map((vb) => (
            <button
              key={vb.id}
              type="button"
              onClick={() => requestCameraView(vb.id)}
              aria-label={`${vb.label} View`}
              className="px-1.5 py-1 text-[11px] text-[#A0A8B8] hover:text-white hover:bg-[#252B37] rounded whitespace-nowrap"
            >
              {vb.label}
            </button>
          ))}

          <div className="w-px h-3.5 bg-[#2B313E] mx-0.5 shrink-0" />

          <button
            type="button"
            data-testid="viewport-random-camera-btn"
            onClick={() => applyRandomCameraAngle()}
            title="Pick a random dynamic YouTube thumbnail camera angle"
            aria-label="Random Camera Angle"
            className="flex items-center gap-1 px-1.5 py-1 text-[11px] font-medium text-amber-300 hover:text-white hover:bg-amber-600/30 rounded whitespace-nowrap shrink-0"
          >
            <Shuffle className="w-3 h-3" />
            Random
          </button>

          <button
            type="button"
            onClick={() => requestCameraView('focus')}
            title="Frame Selected Object (F)"
            aria-label="Frame Selected"
            className="p-1 text-[#A0A8B8] hover:text-white hover:bg-[#252B37] rounded shrink-0"
          >
            <Focus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => requestCameraView('reset')}
            title="Reset Camera View"
            aria-label="Reset Camera View"
            className="p-1 text-[#A0A8B8] hover:text-white hover:bg-[#252B37] rounded shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>

          <div className="w-px h-3.5 bg-[#2B313E] mx-0.5 shrink-0" />

          <button
            type="button"
            onClick={toggleGrid}
            title="Toggle Floor Grid"
            aria-label="Toggle Grid"
            className={`p-1 rounded shrink-0 ${
              showGrid
                ? 'text-emerald-400 bg-emerald-500/10'
                : 'text-[#6E7787] hover:text-white'
            }`}
          >
            <Grid3x3 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={toggleAxes}
            title="Toggle World Axes"
            aria-label="Toggle Axes"
            className={`p-1 rounded shrink-0 ${
              showAxes
                ? 'text-sky-400 bg-sky-500/10'
                : 'text-[#6E7787] hover:text-white'
            }`}
          >
            <Axis3d className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={toggleTransparentBackground}
            title="Toggle Transparent Viewport Backdrop"
            aria-label="Toggle Transparent Background"
            className={`p-1 rounded shrink-0 ${
              transparentBackground
                ? 'text-amber-400 bg-amber-500/10'
                : 'text-[#6E7787] hover:text-white'
            }`}
          >
            <SquareDashed className="w-3.5 h-3.5" />
          </button>

          <div className="w-px h-3.5 bg-[#2B313E] mx-0.5 shrink-0" />

          <button
            type="button"
            data-testid="viewport-toggle-frame-btn"
            onClick={() => updateCameraFrame({ enabled: !cameraFrame.enabled })}
            title="Toggle Live Camera Frame Viewfinder Grill (16:9 / 9:16 / 1:1 / 4:3 / 21:9)"
            aria-label="Toggle Camera Frame"
            className={`flex items-center gap-1 px-1.5 py-1 text-[11px] rounded whitespace-nowrap shrink-0 transition-colors ${
              cameraFrame.enabled
                ? 'bg-emerald-600 text-white font-medium'
                : 'text-[#A0A8B8] hover:text-white hover:bg-[#252B37]'
            }`}
          >
            <Frame className="w-3 h-3" />
            Frame
          </button>

          <button
            type="button"
            data-testid="viewport-camera-director-btn"
            onClick={toggleCameraDirector}
            title={
              cameraLocked
                ? 'Camera is Locked (L to unlock) — Click to open Live Camera Director (C)'
                : 'Open Live Camera Director (C) — Physical Move, Rotate, Orbit, Free-Fly & Angles'
            }
            aria-label="Live Camera Director"
            className={`flex items-center gap-1 px-1.5 py-1 text-[11px] font-medium rounded whitespace-nowrap shrink-0 transition-colors ${
              cameraLocked
                ? 'bg-amber-600/30 border border-amber-500/60 text-amber-200'
                : cameraDirectorOpen
                  ? 'bg-sky-600 text-white'
                  : 'text-sky-300 hover:text-white hover:bg-[#252B37]'
            }`}
          >
            {cameraLocked ? <Lock className="w-3 h-3 text-amber-300" /> : <Video className="w-3 h-3" />}
            {cameraLocked ? 'Locked' : 'Director'}
          </button>

          <button
            type="button"
            onClick={() => setActiveModal('camera-photo')}
            title="Open 4K/8K Photo Capture Studio (P)"
            aria-label="Camera Photo Studio"
            className="flex items-center gap-1 px-1.5 py-1 text-[11px] font-medium bg-emerald-600 hover:bg-emerald-500 text-white rounded whitespace-nowrap shrink-0"
          >
            <Camera className="w-3 h-3" />
            Photo
          </button>
        </div>
        </div>

        {/* Inline Camera Frame Grill & Aspect Switcher (normal flex flow below top HUD when Frame is ON) */}
        {cameraFrame.enabled && (
          <div
            data-testid="viewport-frame-controls-bar"
            className="pointer-events-auto self-end flex flex-wrap items-center gap-1 max-w-full bg-[#141821]/95 border border-emerald-500/45 rounded-md px-1.5 py-1 shadow-lg"
          >
          <span className="text-[10px] font-semibold text-emerald-300 px-1">Ratio</span>
          {(['16:9', '9:16', '1:1', '4:3', '21:9'] as CameraFrameAspect[]).map((asp) => (
            <button
              key={asp}
              type="button"
              data-testid={`hud-frame-aspect-${asp.replace(':', 'x')}`}
              onClick={() => updateCameraFrame({ aspect: asp })}
              className={`px-1.5 py-0.5 text-[10px] font-mono-num rounded transition-colors ${
                cameraFrame.aspect === asp
                  ? 'bg-emerald-600 text-white font-semibold'
                  : 'text-[#A0A8B8] hover:text-white hover:bg-[#232A38]'
              }`}
            >
              {asp}
            </button>
          ))}

          <div className="w-px h-3.5 bg-[#2B313E] mx-0.5" />

          <span className="text-[10px] font-semibold text-sky-300 px-1">Grill</span>
          {(
            [
              ['thirds', '3×3'],
              ['quads', '4×4'],
              ['golden', 'Golden'],
              ['crosshair', 'Cross'],
              ['diagonals', 'Diag'],
              ['none', 'Off'],
            ] as Array<[CameraGridStyle, string]>
          ).map(([gs, lbl]) => {
            const activeGrid: CameraGridStyle =
              cameraFrame.gridStyle ?? (cameraFrame.showRuleOfThirds ? 'thirds' : 'none');
            return (
              <button
                key={gs}
                type="button"
                data-testid={`hud-frame-grid-${gs}`}
                onClick={() => updateCameraFrame({ gridStyle: gs })}
                className={`px-1.5 py-0.5 text-[10px] rounded transition-colors ${
                  activeGrid === gs
                    ? 'bg-sky-600 text-white font-semibold'
                    : 'text-[#A0A8B8] hover:text-white hover:bg-[#232A38]'
                }`}
              >
                {lbl}
              </button>
            );
          })}

          <div className="w-px h-3.5 bg-[#2B313E] mx-0.5" />

          <button
            type="button"
            data-testid="hud-frame-safe-toggle"
            onClick={() => updateCameraFrame({ showSafeArea: !cameraFrame.showSafeArea })}
            className={`px-1.5 py-0.5 text-[10px] rounded transition-colors ${
              cameraFrame.showSafeArea
                ? 'bg-amber-600/85 text-white font-semibold'
                : 'text-[#A0A8B8] hover:text-white hover:bg-[#232A38]'
            }`}
          >
            Safe
          </button>
          </div>
        )}
      </div>

      {/* Bottom-Left Viewport Context Line */}
      <div className="pointer-events-none absolute bottom-2.5 left-3 z-10 flex items-center gap-2 text-[11px] text-[#8D97A8] bg-[#14171E]/88 px-2.5 py-1 rounded border border-[#242A36]">
        {bgBuilderActive ? (
          bgToolMode === 'select' ? (
            <>
              <Blocks className="w-3.5 h-3.5 text-emerald-400" />
              <span className="text-emerald-300 font-medium">{selectionLabel}</span>
              <span aria-hidden="true">·</span>
              <span>Click Block to Move/Rotate (G/R/S)</span>
              <span aria-hidden="true">·</span>
              <span>Click Sky / Esc to Deselect</span>
            </>
          ) : (
            <>
              <Blocks className="w-3.5 h-3.5 text-emerald-400" />
              <span className="text-emerald-300 font-medium">{selectionLabel}</span>
              <span aria-hidden="true">·</span>
              <span>Left-Click Place / Paint</span>
              <span aria-hidden="true">·</span>
              <span>Right-Click Erase</span>
              <span aria-hidden="true">·</span>
              <span>Esc for Free Mouse</span>
            </>
          )
        ) : (
          <>
            <Box className="w-3 h-3 text-emerald-400" />
            <span className="text-[#D8DEE9] font-medium">{selectionLabel}</span>
            {(selection?.type === 'bone' || selection?.type === 'mobBone') && (
              <button
                type="button"
                data-testid="select-whole-body-btn"
                onClick={() => {
                  if (selection.type === 'bone') {
                    setSelection({ type: 'character', characterId: selection.characterId });
                  } else {
                    setSelection({ type: 'mob', mobId: selection.mobId });
                  }
                  setTransformMode('translate');
                }}
                className="pointer-events-auto ml-1 px-1.5 py-0.5 text-[10px] font-medium bg-amber-600/90 hover:bg-amber-500 text-white rounded transition-colors"
                title="Select the whole character or mob so you can move/rotate it anywhere in 3D"
              >
                Move Whole Body
              </button>
            )}
            <span aria-hidden="true">·</span>
            <span>Alt+Click / Dbl-Click Whole Body</span>
            <span aria-hidden="true">·</span>
            <span>Shift+Click Limb</span>
            <span aria-hidden="true">·</span>
            <span className="flex items-center gap-1">
              <Eye className="w-3 h-3" />
              G / R / S Gizmo
            </span>
          </>
        )}
      </div>

      {/* Floating Non-Blocking Live Camera Director Panel */}
      {cameraDirectorOpen && <CameraDirectorPanel />}
    </div>
  );
};
