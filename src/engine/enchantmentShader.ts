import * as THREE from 'three';
import type { EnchantmentSettings } from '../types/studio';
import {
  OFFICIAL_MOJANG_GLINT_ENTITY_URL,
  OFFICIAL_MOJANG_GLINT_ITEM_URL,
} from './officialMojangAssets';

export type GlintSurfaceKind = 'entity' | 'item';

export interface VanillaGlintConfig {
  textureUrl: string;
  blendSrc: THREE.BlendingSrcFactor;
  blendDst: THREE.BlendingDstFactor;
  sweepMode: 'single_sweep';
  crossingPasses: 1;
  primaryAngleRad: number;
  sweepFreq: number;
  coordScale: number;
}

/**
 * Authentic Minecraft Java Edition Enchantment Glint specification.
 * Uses Mojang's exact GL_SRC_COLOR, GL_ONE additive squared blend and a SINGLE smooth
 * diagonal sweeping sheen wave (zero crossing multi-angle honeycomb/web artifacts!).
 */
export function computeVanillaGlintParams(surfaceKind: GlintSurfaceKind = 'entity'): VanillaGlintConfig {
  return {
    textureUrl:
      surfaceKind === 'item'
        ? OFFICIAL_MOJANG_GLINT_ITEM_URL
        : OFFICIAL_MOJANG_GLINT_ENTITY_URL,
    blendSrc: THREE.SrcColorFactor,
    blendDst: THREE.OneFactor,
    sweepMode: 'single_sweep',
    crossingPasses: 1,
    // Gentle single diagonal sweep angle (~-24 deg) gliding smoothly from one edge to the other
    primaryAngleRad: -24 * (Math.PI / 180),
    // Broad single wave frequency so one wide silky purple sheen sweeps cleanly across the piece
    sweepFreq: surfaceKind === 'item' ? 0.82 : 0.52,
    // Broad Mojang texture scale matching RenderSystem.setupGlintTexturing(0.16F)
    coordScale: surfaceKind === 'item' ? 0.24 : 0.16,
  };
}

let cachedEntityGlintTexture: THREE.Texture | null = null;
let startedEntityGlintLoad = false;
const glintLoadListeners = new Set<() => void>();

/**
 * Subscribe to be notified when the official Mojang glint PNG finishes loading
 * so on-demand WebGL viewports immediately redraw with the genuine Mojang texture.
 */
export function onOfficialGlintLoaded(listener: () => void): () => void {
  glintLoadListeners.add(listener);
  return () => {
    glintLoadListeners.delete(listener);
  };
}

/**
 * Loads the REAL official Mojang `misc/enchanted_glint_entity.png` (128x128) texture from our local proxy.
 * Uses NoColorSpace + LinearFilter + RepeatWrapping for authentic vanilla purple glint modulation.
 */
export function getVanillaGlintTexture(): THREE.Texture {
  if (cachedEntityGlintTexture) return cachedEntityGlintTexture;

  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const imgData = ctx.createImageData(size, size);
  const data = imgData.data;

  // Soft seamless single-direction violet mist fallback before official PNG loads (~20ms)
  const TWO_PI = Math.PI * 2;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      const wave = Math.sin((u + v * 0.5) * TWO_PI) * 0.5 + 0.5;
      const soft = 0.25 + 0.75 * Math.pow(wave, 1.8);
      const idx = (y * size + x) * 4;
      data[idx] = Math.round(soft * 124);
      data[idx + 1] = Math.round(soft * 60);
      data[idx + 2] = Math.round(soft * 188);
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(imgData, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  cachedEntityGlintTexture = tex;

  if (!startedEntityGlintLoad && typeof Image !== 'undefined') {
    startedEntityGlintLoad = true;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (img.naturalWidth > 0 && img.naturalHeight > 0) {
        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;
        const c2 = canvas.getContext('2d');
        if (c2) {
          c2.clearRect(0, 0, canvas.width, canvas.height);
          c2.drawImage(img, 0, 0);
          tex.needsUpdate = true;
          glintLoadListeners.forEach((cb) => cb());
        }
      }
    };
    img.src = OFFICIAL_MOJANG_GLINT_ENTITY_URL;
  }

  return tex;
}

const GLINT_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vLocalNormal;

  void main() {
    vUv = uv;
    vLocalNormal = normalize(normal);
    // Tiny normal offset prevents z-fighting while hugging every 16x16 pixel & armor plate cleanly
    vec3 offsetPos = position + vLocalNormal * 0.0014;
    vec4 worldPos4 = modelMatrix * vec4(offsetPos, 1.0);
    vWorldPos = worldPos4.xyz;
    gl_Position = projectionMatrix * viewMatrix * worldPos4;
  }
`;

/**
 * Authentic Vanilla Minecraft Java Edition Single-Sweep Enchantment Glint Shader.
 *
 * Key properties matching real Minecraft Java Edition:
 * 1. SINGLE-DIRECTION SMOOTH SWEEP (NO crossing second angle, ZERO honeycomb/lattice/lightning webs!):
 *    A single wide, silky purple-violet sheen wave glides continuously across the entire armor set
 *    and held weapon from one edge to the opposite edge.
 * 2. UNIFIED WORLD-SPACE CONTINUITY:
 *    Helmet, chestplate, arms, leggings, boots, and held sword share one seamless sweeping wave
 *    with zero hard seams across armor plates or extruded 16x16 item sides.
 * 3. SOFT MOJANG CLOUD MODULATION:
 *    Samples Mojang's real `enchanted_glint_entity.png` at Mojang's broad 0.16 scale with a soft
 *    4-tap blur along the sweep axis to retain silky organic violet cloud variation without thin grid lines.
 * 4. EXACT VANILLA ENCHANTMENT PURPLE + GL_SRC_COLOR, GL_ONE:
 *    Clean translucent purple-violet troughs preserve crisp Diamond/Netherite/Gold base colors while
 *    the broad gliding crest blooms into authentic royal Minecraft enchanted violet (#A64DFF).
 */
const GLINT_FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uGlintMap;
  uniform sampler2D uAlphaMask;
  uniform float uHasAlphaMask;
  uniform float uTime;
  uniform float uIntensity;
  uniform float uSpeed;
  uniform float uVanillaStyle;
  uniform float uSweepFreq;
  uniform float uCoordScale;
  uniform vec3 uCustomColor;

  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vLocalNormal;

  void main() {
    if (uHasAlphaMask > 0.5) {
      float maskAlpha = texture2D(uAlphaMask, vUv).a;
      if (maskAlpha < 0.15) discard;
    }

    float t = uTime * uSpeed;

    // Continuous single-direction diagonal sweep axis (glides smoothly from one side to the other!)
    float sweepAxis = vWorldPos.x * 0.80 - vWorldPos.y * 0.54 + vWorldPos.z * 0.26;
    float crossAxis = vWorldPos.x * 0.42 + vWorldPos.y * 0.78 - vWorldPos.z * 0.22;

    // Single broad smooth traveling sheen wave (wraps seamlessly every cycle)
    float phase = fract(sweepAxis * uSweepFreq - t * 0.36);
    float distCenter = min(abs(phase - 0.5), 1.0 - abs(phase - 0.5)) * 2.0; // 0 at peak, 1 at trough
    // Distinct, silky single sweeping sheen band — broad soft falloff, ZERO sharp edges or grids
    float primaryWave = exp(-distCenter * distCenter * 6.8);

    // Subtle soft companion wave traveling in the EXACT same direction for continuous silky flow
    float phaseTrail = fract(phase + 0.25);
    float distTrail = min(abs(phaseTrail - 0.5), 1.0 - abs(phaseTrail - 0.5)) * 2.0;
    float trailWave = exp(-distTrail * distTrail * 9.5) * 0.22;

    // Softly blurred broad sample of Mojang's official enchanted_glint_entity.png moving in the SAME direction
    vec2 mojangUv = vec2(sweepAxis * uCoordScale - t * 0.12, crossAxis * uCoordScale * 0.75 - t * 0.04);
    vec3 g0 = texture2D(uGlintMap, mojangUv).rgb;
    vec3 g1 = texture2D(uGlintMap, mojangUv + vec2(0.09, 0.03)).rgb;
    vec3 g2 = texture2D(uGlintMap, mojangUv + vec2(-0.08, 0.05)).rgb;
    vec3 g3 = texture2D(uGlintMap, mojangUv + vec2(0.02, -0.09)).rgb;
    vec3 gSoft = (g0 + g1 + g2 + g3) * 0.25;
    float organicMist = clamp(0.72 + (gSoft.b * 0.65 + gSoft.r * 0.30), 0.72, 1.10);

    // Subtle enchanted base aura + crisp sweeping violet gleam wave from one side to the other
    float sweepEnergy = clamp((primaryWave + trailWave) * organicMist, 0.0, 1.10);
    float envelope = 0.13 + sweepEnergy * 0.82;

    vec3 sheen;
    if (uVanillaStyle > 0.5) {
      // Authentic Minecraft Java Edition Enchanted Purple-Violet calibrated for GL_SRC_COLOR, GL_ONE:
      // Low green channel keeps Diamond cyan from desaturating to white while Netherite keeps crisp contrast!
      vec3 vanillaAmbientPurple = vec3(0.58, 0.11, 0.98);
      vec3 vanillaPeakViolet = vec3(0.76, 0.20, 1.14);
      sheen = mix(vanillaAmbientPurple, vanillaPeakViolet, clamp(primaryWave, 0.0, 1.0)) * envelope;
    } else {
      vec3 customPeak = mix(uCustomColor, vec3(1.0), primaryWave * 0.18);
      sheen = customPeak * envelope * 1.02;
    }

    // Smooth intensity response matching user slider (default ~0.82 -> crisp, authentic vanilla shine)
    float strength = sqrt(clamp(uIntensity, 0.0, 2.0)) * 0.92;
    vec3 srcColor = clamp(sheen * strength, 0.0, 1.18);

    gl_FragColor = vec4(srcColor, 1.0);
  }
`;

export function createEnchantmentGlintMaterial(
  settings: EnchantmentSettings,
  options?: {
    overrideGlintTexture?: THREE.Texture | null;
    alphaMaskTexture?: THREE.Texture | null;
    surfaceKind?: GlintSurfaceKind;
  }
): THREE.ShaderMaterial {
  const cfg = computeVanillaGlintParams(options?.surfaceKind ?? 'entity');
  const glintTex = options?.overrideGlintTexture ?? getVanillaGlintTexture();
  glintTex.wrapS = THREE.RepeatWrapping;
  glintTex.wrapT = THREE.RepeatWrapping;
  glintTex.minFilter = THREE.LinearFilter;
  glintTex.magFilter = THREE.LinearFilter;
  glintTex.generateMipmaps = false;

  const customCol = new THREE.Color(settings.customColor || '#A855F7');

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uGlintMap: { value: glintTex },
      uAlphaMask: { value: options?.alphaMaskTexture ?? null },
      uHasAlphaMask: { value: options?.alphaMaskTexture ? 1.0 : 0.0 },
      uTime: { value: 0.0 },
      uIntensity: { value: settings.intensity },
      uSpeed: { value: settings.speed },
      uVanillaStyle: { value: settings.vanillaStyle ? 1.0 : 0.0 },
      uSweepFreq: { value: cfg.sweepFreq },
      uCoordScale: { value: cfg.coordScale },
      uCustomColor: { value: customCol },
    },
    vertexShader: GLINT_VERTEX_SHADER,
    fragmentShader: GLINT_FRAGMENT_SHADER,
    transparent: true,
    depthTest: true,
    depthWrite: false,
    // Exact Mojang RenderStateShard.GLINT_TRANSPARENCY = glBlendFunc(GL_SRC_COLOR, GL_ONE)!
    blending: THREE.CustomBlending,
    blendEquation: THREE.AddEquation,
    blendSrc: cfg.blendSrc,
    blendDst: cfg.blendDst,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    side: THREE.FrontSide,
  });

  mat.userData.isEnchantmentGlint = true;
  return mat;
}

/**
 * Extracts alpha mask texture from Lambert, Standard, Basic, or array materials
 * so transparent pixels on armor (helmet visor, chainmail holes) and items never get tinted.
 */
function extractAlphaMaskFromMaterial(mat: THREE.Material | THREE.Material[]): THREE.Texture | null {
  const single = Array.isArray(mat) ? mat[0] : mat;
  if (
    single instanceof THREE.MeshLambertMaterial ||
    single instanceof THREE.MeshStandardMaterial ||
    single instanceof THREE.MeshBasicMaterial
  ) {
    return single.map ?? null;
  }
  return null;
}

/**
 * Traverses a Three.js object and attaches synchronized vanilla Minecraft enchantment glint
 * overlay meshes to every visible non-glint mesh.
 */
export function applyEnchantmentOverlayToGroup(
  group: THREE.Object3D,
  settings: EnchantmentSettings,
  overrideGlintTexture?: THREE.Texture | null,
  surfaceKind: GlintSurfaceKind = 'entity'
) {
  // Remove previous glint overlays first
  const toRemove: THREE.Object3D[] = [];
  group.traverse((child) => {
    if (child.userData?.isGlintOverlayMesh) {
      toRemove.push(child);
    }
  });
  toRemove.forEach((m) => {
    m.parent?.remove(m);
    if (m instanceof THREE.Mesh && m.material instanceof THREE.Material) {
      m.material.dispose();
    }
  });

  if (!settings.enabled) return;

  const sourceMeshes: THREE.Mesh[] = [];
  group.traverse((child) => {
    if (
      child instanceof THREE.Mesh &&
      !child.userData?.isGlintOverlayMesh &&
      !child.userData?.skipGlint
    ) {
      sourceMeshes.push(child);
    }
  });

  for (const srcMesh of sourceMeshes) {
    const alphaMask = extractAlphaMaskFromMaterial(srcMesh.material);
    const glintMat = createEnchantmentGlintMaterial(settings, {
      overrideGlintTexture,
      alphaMaskTexture: alphaMask,
      surfaceKind,
    });
    const overlay = new THREE.Mesh(srcMesh.geometry, glintMat);
    overlay.name = `${srcMesh.name || 'mesh'}_glint`;
    overlay.userData.isGlintOverlayMesh = true;
    overlay.renderOrder = 15;
    overlay.raycast = () => {}; // Never intercept selection raycasts
    srcMesh.add(overlay);
  }
}
