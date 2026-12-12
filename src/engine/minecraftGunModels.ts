import * as THREE from 'three';

export interface GunCatalogSpec {
  id: string;
  name: string;
  subCategory: 'Pistols' | 'SMGs' | 'Rifles' | 'Shotguns' | 'Snipers' | 'Heavy';
  previewColor: string;
  previewAccent: string;
  /** Muzzle tip coordinates in local gun space (gun points along +Z, grip at origin 0,0,0) */
  muzzlePos: [number, number, number];
  defaultMuzzleFlash: boolean;
  flashColor: string;
  sparkColor: string;
}

export const GUN_CATALOG_SPECS: GunCatalogSpec[] = [
  // Pistols
  {
    id: 'gun_deagle',
    name: 'Desert Eagle .50',
    subCategory: 'Pistols',
    previewColor: '#CBD5E1',
    previewAccent: '#1E293B',
    muzzlePos: [0, 0.145, 0.36],
    defaultMuzzleFlash: false,
    flashColor: '#FFBA49',
    sparkColor: '#FFF3B0',
  },
  {
    id: 'gun_pistol',
    name: 'USP-S Tactical',
    subCategory: 'Pistols',
    previewColor: '#334155',
    previewAccent: '#0F172A',
    muzzlePos: [0, 0.132, 0.45],
    defaultMuzzleFlash: false,
    flashColor: '#FDBA74',
    sparkColor: '#FEF3C7',
  },

  // SMGs
  {
    id: 'gun_mp40',
    name: 'MP40 Cobra',
    subCategory: 'SMGs',
    previewColor: '#475569',
    previewAccent: '#9A3412',
    muzzlePos: [0, 0.13, 0.60],
    defaultMuzzleFlash: false,
    flashColor: '#F59E0B',
    sparkColor: '#FEF08A',
  },
  {
    id: 'gun_smg',
    name: 'MP5 Tactical',
    subCategory: 'SMGs',
    previewColor: '#272B33',
    previewAccent: '#EF4444',
    muzzlePos: [0, 0.135, 0.56],
    defaultMuzzleFlash: false,
    flashColor: '#FB923C',
    sparkColor: '#FDE68A',
  },
  {
    id: 'gun_vector',
    name: 'KRISS Vector',
    subCategory: 'SMGs',
    previewColor: '#3F444E',
    previewAccent: '#B49A78',
    muzzlePos: [0, 0.115, 0.54],
    defaultMuzzleFlash: false,
    flashColor: '#F59E0B',
    sparkColor: '#FEF9C3',
  },

  // Assault Rifles
  {
    id: 'gun_ak47',
    name: 'AK-47 / AKM',
    subCategory: 'Rifles',
    previewColor: '#8B5228',
    previewAccent: '#2B3038',
    muzzlePos: [0, 0.138, 0.78],
    defaultMuzzleFlash: false,
    flashColor: '#FF9F1C',
    sparkColor: '#FFF3B0',
  },
  {
    id: 'gun_m4a1',
    name: 'M416 / M4A1-S',
    subCategory: 'Rifles',
    previewColor: '#262B34',
    previewAccent: '#64748B',
    muzzlePos: [0, 0.14, 0.80],
    defaultMuzzleFlash: false,
    flashColor: '#F59E0B',
    sparkColor: '#FDE68A',
  },
  {
    id: 'gun_scar',
    name: 'SCAR-L Tactical',
    subCategory: 'Rifles',
    previewColor: '#C2A87E',
    previewAccent: '#33373E',
    muzzlePos: [0, 0.145, 0.76],
    defaultMuzzleFlash: false,
    flashColor: '#FBBF24',
    sparkColor: '#FEF3C7',
  },
  {
    id: 'gun_groza',
    name: 'OTs-14 Groza',
    subCategory: 'Rifles',
    previewColor: '#31363F',
    previewAccent: '#7C4A27',
    muzzlePos: [0, 0.135, 0.54],
    defaultMuzzleFlash: false,
    flashColor: '#FB923C',
    sparkColor: '#FEF08A',
  },

  // Shotguns
  {
    id: 'gun_shotgun',
    name: 'M1887 / SPAS-12',
    subCategory: 'Shotguns',
    previewColor: '#525866',
    previewAccent: '#8B4F2B',
    muzzlePos: [0, 0.148, 0.78],
    defaultMuzzleFlash: false,
    flashColor: '#FF7B00',
    sparkColor: '#FFE066',
  },

  // Snipers
  {
    id: 'gun_sniper',
    name: 'AWM / AWP Sniper',
    subCategory: 'Snipers',
    previewColor: '#4A5D3F',
    previewAccent: '#1E242B',
    muzzlePos: [0, 0.145, 1.06],
    defaultMuzzleFlash: false,
    flashColor: '#FFA62B',
    sparkColor: '#FFF7AE',
  },
  {
    id: 'gun_kar98k',
    name: 'Kar98k Sniper',
    subCategory: 'Snipers',
    previewColor: '#7C4B27',
    previewAccent: '#333A45',
    muzzlePos: [0, 0.142, 1.02],
    defaultMuzzleFlash: false,
    flashColor: '#FF9F1C',
    sparkColor: '#FEF08A',
  },

  // Heavy & Special
  {
    id: 'gun_m249',
    name: 'M249 SAW LMG',
    subCategory: 'Heavy',
    previewColor: '#2F3640',
    previewAccent: '#3D5236',
    muzzlePos: [0, 0.15, 0.88],
    defaultMuzzleFlash: false,
    flashColor: '#FF9500',
    sparkColor: '#FFF3B0',
  },
  {
    id: 'gun_minigun',
    name: 'M134 Minigun',
    subCategory: 'Heavy',
    previewColor: '#4B5563',
    previewAccent: '#94A3B8',
    muzzlePos: [0, 0.10, 0.88],
    defaultMuzzleFlash: false,
    flashColor: '#FF8800',
    sparkColor: '#FFE66D',
  },
  {
    id: 'gun_rpg',
    name: 'RPG-7 Launcher',
    subCategory: 'Heavy',
    previewColor: '#3F5238',
    previewAccent: '#7E4F2B',
    muzzlePos: [0, 0.175, 0.82],
    defaultMuzzleFlash: false,
    flashColor: '#FF5E1A',
    sparkColor: '#FDE047',
  },
  {
    id: 'gun_pulse_spark',
    name: 'Gauss Railgun',
    subCategory: 'Heavy',
    previewColor: '#26303D',
    previewAccent: '#38BDF8',
    muzzlePos: [0, 0.145, 0.84],
    defaultMuzzleFlash: true,
    flashColor: '#38BDF8',
    sparkColor: '#E0F2FE',
  },
];

export function getGunSpecById(id: string): GunCatalogSpec | undefined {
  return GUN_CATALOG_SPECS.find((g) => g.id === id);
}

// =========================================================================
// Procedural Realistic Gun Materials & Optional Isolated PMREM EnvMap
// =========================================================================

let sharedGunEnvMap: THREE.Texture | null = null;

interface RegisteredGunMat {
  mat: THREE.MeshStandardMaterial;
  targetMetalness: number;
  envIntensity: number;
}

const gunMatRegistry = new Map<string, RegisteredGunMat>();
let cachedBrushedBumpTex: THREE.CanvasTexture | null = null;
let cachedPolymerBumpTex: THREE.CanvasTexture | null = null;
let cachedWalnutAlbedoTex: THREE.CanvasTexture | null = null;
let cachedWalnutBumpTex: THREE.CanvasTexture | null = null;

/**
 * Sets an isolated RoomEnvironment PMREM texture used ONLY by realistic 3D firearm materials.
 * Never sets scene.environment so Minecraft skins & blocks stay 100% crisp true-color!
 */
export function setGunEnvironmentMap(envMap: THREE.Texture | null): void {
  sharedGunEnvMap = envMap;
  for (const entry of gunMatRegistry.values()) {
    entry.mat.envMap = envMap;
    entry.mat.envMapIntensity = envMap ? entry.envIntensity : 0;
    entry.mat.metalness = envMap
      ? entry.targetMetalness
      : Math.min(entry.targetMetalness, 0.24);
    entry.mat.needsUpdate = true;
  }
}

function getBrushedMetalBumpTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  if (cachedBrushedBumpTex) return cachedBrushedBumpTex;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 128, 128);
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let y = 0; y < 128; y++) {
    const shade = 104 + Math.floor(rand() * 48);
    ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
    ctx.fillRect(0, y, 128, 1);
    if (rand() > 0.65) {
      const sx = Math.floor(rand() * 96);
      const sw = 18 + Math.floor(rand() * 40);
      const s2 = 85 + Math.floor(rand() * 85);
      ctx.fillStyle = `rgb(${s2},${s2},${s2})`;
      ctx.fillRect(sx, y, sw, 1);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  cachedBrushedBumpTex = tex;
  return tex;
}

function getPolymerGripBumpTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  if (cachedPolymerBumpTex) return cachedPolymerBumpTex;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = '#787878';
  ctx.fillRect(0, 0, 64, 64);
  for (let y = 0; y < 64; y += 4) {
    for (let x = 0; x < 64; x += 4) {
      const checker = ((x + y) / 4) % 2 === 0;
      ctx.fillStyle = checker ? '#9E9E9E' : '#585858';
      ctx.fillRect(x, y, 3, 3);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  cachedPolymerBumpTex = tex;
  return tex;
}

function getWalnutWoodTextures(): {
  albedo: THREE.CanvasTexture | null;
  bump: THREE.CanvasTexture | null;
} {
  if (typeof document === 'undefined') return { albedo: null, bump: null };
  if (cachedWalnutAlbedoTex && cachedWalnutBumpTex) {
    return { albedo: cachedWalnutAlbedoTex, bump: cachedWalnutBumpTex };
  }
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  const b = document.createElement('canvas');
  b.width = 128;
  b.height = 128;
  const bctx = b.getContext('2d');
  if (!ctx || !bctx) return { albedo: null, bump: null };

  ctx.fillStyle = '#7D4A24';
  ctx.fillRect(0, 0, 128, 128);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 128, 128);

  for (let y = 0; y < 128; y++) {
    const wave = Math.sin(y * 0.22) * 0.5 + Math.sin(y * 0.08 + 1.4) * 0.5;
    const r = Math.round(118 + wave * 24);
    const g = Math.round(68 + wave * 16);
    const bl = Math.round(33 + wave * 9);
    ctx.fillStyle = `rgb(${r},${g},${bl})`;
    ctx.fillRect(0, y, 128, 1);

    const bv = Math.round(128 + wave * 34);
    bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bctx.fillRect(0, y, 128, 1);

    if (y % 7 === 0) {
      ctx.fillStyle = 'rgba(42,20,8,0.28)';
      ctx.fillRect(0, y, 128, 1);
    }
  }

  const albedo = new THREE.CanvasTexture(c);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.wrapS = THREE.RepeatWrapping;
  albedo.wrapT = THREE.RepeatWrapping;
  albedo.repeat.set(2, 2);

  const bump = new THREE.CanvasTexture(b);
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(2, 2);

  cachedWalnutAlbedoTex = albedo;
  cachedWalnutBumpTex = bump;
  return { albedo, bump };
}

type GunFinishKey =
  | 'gunmetal'
  | 'darkSteel'
  | 'bluedSteel'
  | 'chrome'
  | 'titanium'
  | 'polymer'
  | 'polymerGrip'
  | 'tanPolymer'
  | 'oliveChassis'
  | 'walnut'
  | 'bakelite'
  | 'brass'
  | 'rubber'
  | 'boreBlack'
  | 'rpgGreen'
  | 'opticLens'
  | 'redDot'
  | 'cyanGlow';

function getGunMaterial(finish: GunFinishKey): THREE.MeshStandardMaterial {
  const existing = gunMatRegistry.get(finish);
  if (existing) return existing.mat;

  const metalBump = getBrushedMetalBumpTexture();
  const gripBump = getPolymerGripBumpTexture();
  const wood = getWalnutWoodTextures();

  let mat: THREE.MeshStandardMaterial;
  let targetMetalness = 0.2;
  let envIntensity = 0.9;

  switch (finish) {
    case 'gunmetal':
      targetMetalness = 0.82;
      envIntensity = 1.1;
      mat = new THREE.MeshStandardMaterial({
        color: 0x3b424d,
        roughness: 0.30,
        metalness: sharedGunEnvMap ? targetMetalness : 0.22,
        bumpMap: metalBump ?? undefined,
        bumpScale: 0.0022,
      });
      break;
    case 'darkSteel':
      targetMetalness = 0.78;
      envIntensity = 1.0;
      mat = new THREE.MeshStandardMaterial({
        color: 0x252930,
        roughness: 0.36,
        metalness: sharedGunEnvMap ? targetMetalness : 0.22,
        bumpMap: metalBump ?? undefined,
        bumpScale: 0.002,
      });
      break;
    case 'bluedSteel':
      targetMetalness = 0.86;
      envIntensity = 1.15;
      mat = new THREE.MeshStandardMaterial({
        color: 0x2a313c,
        roughness: 0.24,
        metalness: sharedGunEnvMap ? targetMetalness : 0.22,
        bumpMap: metalBump ?? undefined,
        bumpScale: 0.0018,
      });
      break;
    case 'chrome':
      targetMetalness = 0.92;
      envIntensity = 1.3;
      mat = new THREE.MeshStandardMaterial({
        color: 0xd8dfe6,
        roughness: 0.16,
        metalness: sharedGunEnvMap ? targetMetalness : 0.24,
        bumpMap: metalBump ?? undefined,
        bumpScale: 0.0014,
      });
      break;
    case 'titanium':
      targetMetalness = 0.85;
      envIntensity = 1.15;
      mat = new THREE.MeshStandardMaterial({
        color: 0x6f7885,
        roughness: 0.26,
        metalness: sharedGunEnvMap ? targetMetalness : 0.22,
        bumpMap: metalBump ?? undefined,
        bumpScale: 0.0018,
      });
      break;
    case 'polymer':
      targetMetalness = 0.12;
      envIntensity = 0.6;
      mat = new THREE.MeshStandardMaterial({
        color: 0x22262d,
        roughness: 0.68,
        metalness: targetMetalness,
      });
      break;
    case 'polymerGrip':
      targetMetalness = 0.08;
      envIntensity = 0.45;
      mat = new THREE.MeshStandardMaterial({
        color: 0x1a1d23,
        roughness: 0.82,
        metalness: targetMetalness,
        bumpMap: gripBump ?? undefined,
        bumpScale: 0.0045,
      });
      break;
    case 'tanPolymer':
      targetMetalness = 0.12;
      envIntensity = 0.65;
      mat = new THREE.MeshStandardMaterial({
        color: 0xc2a77d,
        roughness: 0.64,
        metalness: targetMetalness,
      });
      break;
    case 'oliveChassis':
      targetMetalness = 0.14;
      envIntensity = 0.65;
      mat = new THREE.MeshStandardMaterial({
        color: 0x4b5f41,
        roughness: 0.58,
        metalness: targetMetalness,
      });
      break;
    case 'walnut':
      targetMetalness = 0.05;
      envIntensity = 0.5;
      mat = new THREE.MeshStandardMaterial({
        color: wood.albedo ? 0xffffff : 0x7e4a25,
        map: wood.albedo ?? undefined,
        bumpMap: wood.bump ?? undefined,
        bumpScale: 0.0032,
        roughness: 0.54,
        metalness: targetMetalness,
      });
      break;
    case 'bakelite':
      targetMetalness = 0.08;
      envIntensity = 0.55;
      mat = new THREE.MeshStandardMaterial({
        color: 0x8f4024,
        roughness: 0.48,
        metalness: targetMetalness,
      });
      break;
    case 'brass':
      targetMetalness = 0.90;
      envIntensity = 1.25;
      mat = new THREE.MeshStandardMaterial({
        color: 0xd9a841,
        roughness: 0.22,
        metalness: sharedGunEnvMap ? targetMetalness : 0.24,
      });
      break;
    case 'rubber':
      targetMetalness = 0.04;
      envIntensity = 0.35;
      mat = new THREE.MeshStandardMaterial({
        color: 0x16181d,
        roughness: 0.90,
        metalness: targetMetalness,
      });
      break;
    case 'boreBlack':
      targetMetalness = 0.05;
      envIntensity = 0.15;
      mat = new THREE.MeshStandardMaterial({
        color: 0x07080a,
        roughness: 0.95,
        metalness: targetMetalness,
      });
      break;
    case 'rpgGreen':
      targetMetalness = 0.35;
      envIntensity = 0.8;
      mat = new THREE.MeshStandardMaterial({
        color: 0x3f5437,
        roughness: 0.48,
        metalness: sharedGunEnvMap ? targetMetalness : 0.18,
      });
      break;
    case 'opticLens':
      targetMetalness = 0.22;
      envIntensity = 1.4;
      mat = new THREE.MeshStandardMaterial({
        color: 0x1d4ed8,
        roughness: 0.06,
        metalness: targetMetalness,
        emissive: new THREE.Color('#0ea5e9'),
        emissiveIntensity: 0.28,
      });
      break;
    case 'redDot':
      targetMetalness = 0.0;
      envIntensity = 0.2;
      mat = new THREE.MeshStandardMaterial({
        color: 0xef4444,
        emissive: new THREE.Color('#ef4444'),
        emissiveIntensity: 1.6,
        roughness: 0.1,
      });
      break;
    case 'cyanGlow':
      targetMetalness = 0.15;
      envIntensity = 0.8;
      mat = new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: new THREE.Color('#0ea5e9'),
        emissiveIntensity: 1.35,
        roughness: 0.18,
      });
      break;
  }

  if (sharedGunEnvMap) {
    mat.envMap = sharedGunEnvMap;
    mat.envMapIntensity = envIntensity;
  }
  gunMatRegistry.set(finish, { mat, targetMetalness, envIntensity });
  return mat;
}

// =========================================================================
// Precision Sculpted Firearm Geometry Helpers (Extrude, Lathe, Cylinder)
// =========================================================================

/**
 * Extrudes a 2D side-profile polygon defined in (z, y) coordinates along X (gun width),
 * centered symmetrically on X = 0 with crisp machined bevels!
 */
function addProfileExtrude(
  parent: THREE.Group,
  ptsZY: Array<[number, number]>,
  widthX: number,
  finish: GunFinishKey,
  bevel = 0.0045
): THREE.Mesh {
  const shape = new THREE.Shape();
  // Map shape X -> -Z so after rotateY(Math.PI/2), shape X maps to +Z (forward!) and shape Y maps to +Y (up!)
  ptsZY.forEach(([z, y], idx) => {
    if (idx === 0) shape.moveTo(-z, y);
    else shape.lineTo(-z, y);
  });
  shape.closePath();

  const innerDepth = Math.max(0.006, widthX - bevel * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: innerDepth,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 8,
  });
  // Center extrusion along Z before rotating so final mesh is centered on X = 0!
  geo.translate(0, 0, -innerDepth / 2);
  geo.rotateY(Math.PI / 2);
  geo.computeVertexNormals();

  const mesh = new THREE.Mesh(geo, getGunMaterial(finish));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

/**
 * Adds a round cylinder aligned along +Z (barrels, suppressors, gas tubes, scope tubes, stock tubes).
 */
function addCylinderZ(
  parent: THREE.Group,
  rBack: number,
  rFront: number,
  lengthZ: number,
  x: number,
  y: number,
  zCenter: number,
  finish: GunFinishKey,
  radialSegments = 18
): THREE.Mesh {
  // CylinderGeometry axis is Y (+Y top, -Y bottom). rotateX(PI/2) puts +Y -> +Z (front) and -Y -> -Z (back)!
  const geo = new THREE.CylinderGeometry(rFront, rBack, lengthZ, radialSegments);
  geo.rotateX(Math.PI / 2);
  const mesh = new THREE.Mesh(geo, getGunMaterial(finish));
  mesh.position.set(x, y, zCenter);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

/**
 * Adds a Lathe-turned axisymmetric component aligned along +Z (profile: [radius, zCoord]).
 */
function addLatheZ(
  parent: THREE.Group,
  profileRZ: Array<[number, number]>,
  x: number,
  y: number,
  finish: GunFinishKey,
  segments = 20
): THREE.Mesh {
  const vecs = profileRZ.map(([r, z]) => new THREE.Vector2(Math.max(0.0005, r), z));
  const geo = new THREE.LatheGeometry(vecs, segments);
  geo.rotateX(Math.PI / 2);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, getGunMaterial(finish));
  mesh.position.set(x, y, 0);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

/**
 * Adds a machined box part (Picatinny rail slots, iron sights, magwells, ejection ports).
 */
function addPartBox(
  parent: THREE.Group,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  finish: GunFinishKey,
  rotX = 0,
  rotY = 0,
  rotZ = 0
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), getGunMaterial(finish));
  mesh.position.set(x, y, z);
  if (rotX) mesh.rotation.x = rotX;
  if (rotY) mesh.rotation.y = rotY;
  if (rotZ) mesh.rotation.z = rotZ;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

/**
 * Adds crisp Picatinny rail teeth along top (or side) of a receiver/handguard.
 */
function addPicatinnyRail(
  parent: THREE.Group,
  yBase: number,
  zStart: number,
  zEnd: number,
  width = 0.036,
  finish: GunFinishKey = 'darkSteel'
): void {
  const len = Math.max(0.04, zEnd - zStart);
  addPartBox(parent, width, 0.008, len, 0, yBase, (zStart + zEnd) / 2, finish);
  const toothCount = Math.max(3, Math.min(14, Math.floor(len / 0.022)));
  const step = len / toothCount;
  for (let i = 0; i < toothCount; i++) {
    const zPos = zStart + step * (i + 0.5);
    addPartBox(parent, width * 1.06, 0.007, step * 0.48, 0, yBase + 0.006, zPos, finish);
  }
}

/**
 * Adds an ergonomic trigger guard loop + curved trigger in front of the grip.
 */
function addTriggerGroup(
  parent: THREE.Group,
  yTop: number,
  zGripFront: number,
  finish: GunFinishKey = 'darkSteel'
): void {
  addPartBox(parent, 0.012, 0.008, 0.068, 0, yTop - 0.042, zGripFront + 0.032, finish);
  addPartBox(parent, 0.012, 0.044, 0.008, 0, yTop - 0.022, zGripFront + 0.064, finish, 0.22);
  addPartBox(parent, 0.007, 0.028, 0.007, 0, yTop - 0.018, zGripFront + 0.024, 'titanium', -0.35);
}

/**
 * Adds a realistic Lathe-sculpted telescopic sniper scope (4x / 8x) with twin rings, turrets, and sapphire glass!
 */
function addTelescopicScope(
  parent: THREE.Group,
  yMount: number,
  zCenter: number,
  lengthScale = 1.0
): void {
  const s = lengthScale;
  const z0 = zCenter - 0.16 * s;
  // Twin scope mounting rings
  addPartBox(parent, 0.038, 0.036, 0.018, 0, yMount + 0.018, zCenter - 0.055 * s, 'darkSteel');
  addPartBox(parent, 0.038, 0.036, 0.018, 0, yMount + 0.018, zCenter + 0.055 * s, 'darkSteel');

  const yAxis = yMount + 0.044;
  // Axisymmetric Lathe scope body: eyepiece -> ocular bell -> main 30mm tube -> objective bell -> sunshade
  addLatheZ(
    parent,
    [
      [0.018, z0],
      [0.023, z0 + 0.012 * s],
      [0.023, z0 + 0.065 * s],
      [0.0155, z0 + 0.095 * s],
      [0.0155, z0 + 0.22 * s],
      [0.027, z0 + 0.265 * s],
      [0.027, z0 + 0.34 * s],
      [0.024, z0 + 0.345 * s],
    ],
    0,
    yAxis,
    'darkSteel',
    20
  );
  // Front & rear sapphire glass lenses
  addCylinderZ(parent, 0.023, 0.023, 0.006, 0, yAxis, z0 + 0.342 * s, 'opticLens', 18);
  addCylinderZ(parent, 0.018, 0.018, 0.006, 0, yAxis, z0 + 0.002 * s, 'opticLens', 18);
  // Elevation (top) & windage (right) adjustment turrets
  const elev = new THREE.Mesh(
    new THREE.CylinderGeometry(0.010, 0.010, 0.022, 12),
    getGunMaterial('gunmetal')
  );
  elev.position.set(0, yAxis + 0.022, zCenter);
  parent.add(elev);
  const wind = new THREE.Mesh(
    new THREE.CylinderGeometry(0.009, 0.009, 0.022, 12),
    getGunMaterial('gunmetal')
  );
  wind.rotation.z = Math.PI / 2;
  wind.position.set(0.022, yAxis, zCenter);
  parent.add(wind);
}

/**
 * Adds a compact EOTech / Holographic Red-Dot tactical optic with glowing crimson dot!
 */
function addHoloSight(parent: THREE.Group, yMount: number, zCenter: number): void {
  addPartBox(parent, 0.044, 0.020, 0.088, 0, yMount + 0.010, zCenter, 'darkSteel');
  // Protective hood arches (left, right, top)
  addPartBox(parent, 0.008, 0.036, 0.056, -0.020, yMount + 0.034, zCenter - 0.005, 'gunmetal');
  addPartBox(parent, 0.008, 0.036, 0.056, 0.020, yMount + 0.034, zCenter - 0.005, 'gunmetal');
  addPartBox(parent, 0.048, 0.008, 0.056, 0, yMount + 0.052, zCenter - 0.005, 'gunmetal');
  // Subtle tinted optic glass & glowing red dot
  addPartBox(parent, 0.032, 0.028, 0.004, 0, yMount + 0.034, zCenter + 0.002, 'opticLens');
  addPartBox(parent, 0.005, 0.005, 0.005, 0, yMount + 0.034, zCenter - 0.001, 'redDot');
}

/**
 * Adds a folding tactical bipod under the front forend (for AWM / M249).
 */
function addBipod(parent: THREE.Group, yAttach: number, zAttach: number): void {
  addPartBox(parent, 0.036, 0.022, 0.032, 0, yAttach, zAttach, 'darkSteel');
  for (const sign of [-1, 1]) {
    const leg = new THREE.Mesh(
      new THREE.CylinderGeometry(0.006, 0.008, 0.16, 10),
      getGunMaterial('gunmetal')
    );
    leg.position.set(sign * 0.052, yAttach - 0.068, zAttach + 0.035);
    leg.rotation.z = sign * 0.42;
    leg.rotation.x = 0.28;
    leg.castShadow = true;
    parent.add(leg);
    const foot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.011, 0.011, 0.018, 10),
      getGunMaterial('rubber')
    );
    foot.position.set(sign * 0.085, yAttach - 0.135, zAttach + 0.055);
    parent.add(foot);
  }
}

/**
 * Adds a realistic hollowed muzzle bore cap so barrels never look like solid plugs!
 */
function addMuzzleBore(parent: THREE.Group, y: number, zTip: number, radius: number): void {
  addCylinderZ(parent, radius, radius, 0.006, 0, y, zTip + 0.001, 'boreBlack', 14);
}

/**
 * Adds a realistic curved AK / MP5 banana magazine using ExtrudeGeometry!
 */
function addCurvedMagazine(
  parent: THREE.Group,
  yTop: number,
  zTop: number,
  length: number,
  curveFwd: number,
  widthX: number,
  finish: GunFinishKey
): void {
  const depth = 0.058;
  const pts: Array<[number, number]> = [
    [zTop - depth * 0.5, yTop],
    [zTop + depth * 0.5, yTop],
    [zTop + depth * 0.5 + curveFwd * 0.35, yTop - length * 0.48],
    [zTop + depth * 0.45 + curveFwd, yTop - length],
    [zTop - depth * 0.48 + curveFwd * 0.92, yTop - length - 0.014],
    [zTop - depth * 0.5 + curveFwd * 0.30, yTop - length * 0.50],
  ];
  addProfileExtrude(parent, pts, widthX, finish, 0.003);
}

// =========================================================================
// 16 Pro Tactical 3D Firearms Builders (Grip Origin at 0,0,0 -> Barrel +Z)
// =========================================================================

function buildDesertEagle(root: THREE.Group): void {
  // Ergonomic angled grip seated right inside Steve's palm (0,0,0)
  addProfileExtrude(
    root,
    [
      [-0.068, -0.095],
      [0.012, -0.095],
      [0.048, 0.088],
      [-0.032, 0.088],
    ],
    0.054,
    'polymerGrip',
    0.005
  );
  // Chrome magazine baseplate
  addPartBox(root, 0.052, 0.014, 0.082, 0, -0.098, -0.028, 'chrome');
  // Lower frame + beaver-tail tang
  addProfileExtrude(
    root,
    [
      [-0.075, 0.080],
      [0.32, 0.080],
      [0.33, 0.115],
      [-0.045, 0.115],
    ],
    0.056,
    'chrome',
    0.004
  );
  // Iconic heavy Desert Eagle triangular barrel shroud & reciprocating slide
  addProfileExtrude(
    root,
    [
      [-0.058, 0.112],
      [0.345, 0.112],
      [0.352, 0.176],
      [0.14, 0.178],
      [-0.052, 0.174],
    ],
    0.058,
    'chrome',
    0.005
  );
  // Top ventilated Picatinny rib & dark ejection port cutout
  addPicatinnyRail(root, 0.180, 0.12, 0.33, 0.034, 'darkSteel');
  addPartBox(root, 0.062, 0.026, 0.068, 0, 0.148, 0.055, 'darkSteel');
  // Heavy .50 AE barrel bore + front/rear combat sights + hammer
  addCylinderZ(root, 0.018, 0.018, 0.028, 0, 0.145, 0.348, 'darkSteel', 16);
  addMuzzleBore(root, 0.145, 0.360, 0.013);
  addPartBox(root, 0.012, 0.016, 0.018, 0, 0.186, 0.335, 'darkSteel');
  addPartBox(root, 0.034, 0.015, 0.014, 0, 0.184, -0.042, 'darkSteel');
  addPartBox(root, 0.014, 0.022, 0.018, 0, 0.132, -0.064, 'darkSteel', -0.45);
  addTriggerGroup(root, 0.082, 0.045, 'chrome');
}

function buildUSPTactical(root: THREE.Group): void {
  // Compact tactical grip
  addProfileExtrude(
    root,
    [
      [-0.056, -0.088],
      [0.016, -0.088],
      [0.045, 0.082],
      [-0.026, 0.082],
    ],
    0.048,
    'polymerGrip',
    0.0045
  );
  // Polymer lower frame with under-barrel tactical rail
  addProfileExtrude(
    root,
    [
      [-0.052, 0.078],
      [0.245, 0.078],
      [0.252, 0.108],
      [-0.038, 0.108],
    ],
    0.048,
    'polymer',
    0.004
  );
  // Matte blued-steel upper slide
  addProfileExtrude(
    root,
    [
      [-0.046, 0.106],
      [0.258, 0.106],
      [0.258, 0.158],
      [-0.040, 0.158],
    ],
    0.050,
    'darkSteel',
    0.004
  );
  // Slide serrations & ejection port
  for (let i = 0; i < 4; i++) {
    addPartBox(root, 0.053, 0.034, 0.006, 0, 0.132, -0.030 + i * 0.012, 'gunmetal');
  }
  addPartBox(root, 0.052, 0.022, 0.052, 0, 0.136, 0.068, 'titanium');
  // Cylindrical matte tactical suppressor (CS:GO USP-S signature!)
  addCylinderZ(root, 0.015, 0.015, 0.024, 0, 0.132, 0.268, 'titanium', 16);
  addCylinderZ(root, 0.021, 0.021, 0.175, 0, 0.132, 0.362, 'darkSteel', 20);
  addMuzzleBore(root, 0.132, 0.450, 0.011);
  // Suppressor-height iron sights & trigger guard
  addPartBox(root, 0.010, 0.018, 0.012, 0, 0.166, 0.244, 'titanium');
  addPartBox(root, 0.030, 0.016, 0.012, 0, 0.165, -0.034, 'titanium');
  addTriggerGroup(root, 0.080, 0.042, 'polymer');
}

function buildMP40(root: THREE.Group): void {
  // Bakelite angled pistol grip
  addProfileExtrude(
    root,
    [
      [-0.058, -0.095],
      [0.010, -0.095],
      [0.040, 0.075],
      [-0.026, 0.075],
    ],
    0.044,
    'bakelite',
    0.004
  );
  // Lower bakelite body housing
  addProfileExtrude(
    root,
    [
      [-0.075, 0.068],
      [0.28, 0.068],
      [0.29, 0.115],
      [-0.070, 0.115],
    ],
    0.046,
    'bakelite',
    0.004
  );
  // Iconic tubular blued-steel upper receiver
  addCylinderZ(root, 0.025, 0.025, 0.38, 0, 0.130, 0.115, 'bluedSteel', 20);
  // Long exposed slim barrel + under-barrel resting hook + front hooded sight
  addCylinderZ(root, 0.012, 0.011, 0.30, 0, 0.130, 0.445, 'gunmetal', 16);
  addPartBox(root, 0.014, 0.024, 0.055, 0, 0.108, 0.50, 'darkSteel');
  addCylinderZ(root, 0.014, 0.014, 0.022, 0, 0.156, 0.565, 'darkSteel', 14);
  addMuzzleBore(root, 0.130, 0.596, 0.008);
  // Signature long straight vertical stick magazine & magwell
  addPartBox(root, 0.040, 0.048, 0.046, 0, 0.062, 0.265, 'gunmetal');
  addPartBox(root, 0.028, 0.24, 0.036, 0, -0.065, 0.265, 'darkSteel');
  // Classic under-folding steel wire buttstock (extended)
  for (const sign of [-1, 1]) {
    addCylinderZ(root, 0.007, 0.007, 0.25, sign * 0.018, 0.088, -0.195, 'gunmetal', 10);
  }
  addProfileExtrude(
    root,
    [
      [-0.34, 0.015],
      [-0.31, 0.015],
      [-0.30, 0.125],
      [-0.33, 0.125],
    ],
    0.048,
    'darkSteel',
    0.003
  );
  addTriggerGroup(root, 0.072, 0.038, 'darkSteel');
}

function buildMP5(root: THREE.Group): void {
  // Navy-style ergonomic polymer grip
  addProfileExtrude(
    root,
    [
      [-0.056, -0.095],
      [0.014, -0.095],
      [0.042, 0.080],
      [-0.028, 0.080],
    ],
    0.048,
    'polymerGrip',
    0.0045
  );
  // Lower trigger housing & upper stamped steel receiver
  addProfileExtrude(
    root,
    [
      [-0.095, 0.074],
      [0.24, 0.074],
      [0.25, 0.156],
      [-0.095, 0.156],
    ],
    0.054,
    'darkSteel',
    0.0045
  );
  // Ribbed triangular polymer handguard + upper cocking tube
  addProfileExtrude(
    root,
    [
      [0.23, 0.084],
      [0.44, 0.092],
      [0.44, 0.152],
      [0.23, 0.154],
    ],
    0.052,
    'polymer',
    0.005
  );
  addCylinderZ(root, 0.016, 0.016, 0.23, 0, 0.156, 0.345, 'gunmetal', 16);
  // Barrel + 3-lug flash hider
  addCylinderZ(root, 0.013, 0.013, 0.14, 0, 0.135, 0.49, 'bluedSteel', 16);
  addCylinderZ(root, 0.017, 0.016, 0.038, 0, 0.135, 0.545, 'darkSteel', 16);
  addMuzzleBore(root, 0.135, 0.564, 0.009);
  // Iconic MP5 curved 9mm magazine
  addCurvedMagazine(root, 0.078, 0.165, 0.21, 0.045, 0.030, 'bluedSteel');
  // Collapsible twin-rail sliding buttstock
  for (const sign of [-1, 1]) {
    addPartBox(root, 0.008, 0.014, 0.23, sign * 0.026, 0.118, -0.195, 'gunmetal');
  }
  addProfileExtrude(
    root,
    [
      [-0.33, 0.030],
      [-0.295, 0.030],
      [-0.295, 0.148],
      [-0.33, 0.148],
    ],
    0.052,
    'rubber',
    0.004
  );
  // Picatinny rail + Holographic Red-Dot optic + hooded front sight
  addPicatinnyRail(root, 0.160, -0.05, 0.20, 0.034, 'darkSteel');
  addHoloSight(root, 0.166, 0.075);
  addCylinderZ(root, 0.015, 0.015, 0.022, 0, 0.175, 0.455, 'darkSteel', 14);
  addTriggerGroup(root, 0.076, 0.042, 'polymer');
}

function buildKrissVector(root: THREE.Group): void {
  // High-axis ergonomic pistol grip
  addProfileExtrude(
    root,
    [
      [-0.052, -0.092],
      [0.016, -0.092],
      [0.044, 0.082],
      [-0.024, 0.082],
    ],
    0.048,
    'polymerGrip',
    0.0045
  );
  // Signature Vector Super-V angled front recoil housing (Tan/Dark two-tone!)
  addProfileExtrude(
    root,
    [
      [-0.065, 0.080],
      [0.09, 0.080],
      [0.14, 0.005],
      [0.24, 0.005],
      [0.30, 0.085],
      [0.34, 0.160],
      [-0.065, 0.160],
    ],
    0.058,
    'polymer',
    0.005
  );
  // Desert tan upper shroud accent & full-length top rail
  addProfileExtrude(
    root,
    [
      [-0.060, 0.125],
      [0.335, 0.125],
      [0.335, 0.166],
      [-0.060, 0.166],
    ],
    0.062,
    'tanPolymer',
    0.004
  );
  addPicatinnyRail(root, 0.168, -0.05, 0.32, 0.036, 'darkSteel');
  addHoloSight(root, 0.174, 0.095);
  // Low-bore tactical suppressor
  addCylinderZ(root, 0.022, 0.022, 0.22, 0, 0.115, 0.43, 'darkSteel', 18);
  addMuzzleBore(root, 0.115, 0.542, 0.011);
  // Long angled extended stick magazine + vertical foregrip
  addPartBox(root, 0.030, 0.21, 0.036, 0, -0.065, 0.175, 'darkSteel', 0.24);
  addPartBox(root, 0.034, 0.088, 0.034, 0, 0.020, 0.275, 'polymerGrip', -0.06);
  // Skeletonized side-folding stock
  addProfileExtrude(
    root,
    [
      [-0.31, 0.045],
      [-0.275, 0.045],
      [-0.275, 0.155],
      [-0.065, 0.155],
      [-0.065, 0.125],
      [-0.275, 0.125],
      [-0.275, 0.075],
      [-0.065, 0.095],
      [-0.065, 0.075],
      [-0.31, 0.045],
    ],
    0.036,
    'polymer',
    0.003
  );
  addTriggerGroup(root, 0.082, 0.042, 'polymer');
}

function buildAK47(root: THREE.Group): void {
  // Classic angled bakelite/walnut pistol grip (centered at 0,0,0)
  addProfileExtrude(
    root,
    [
      [-0.058, -0.098],
      [0.012, -0.098],
      [0.042, 0.075],
      [-0.026, 0.075],
    ],
    0.046,
    'walnut',
    0.0045
  );
  // Iconic sloped oiled-walnut Russian buttstock
  addProfileExtrude(
    root,
    [
      [-0.38, -0.015],
      [-0.36, -0.015],
      [-0.082, 0.074],
      [-0.082, 0.138],
      [-0.38, 0.118],
    ],
    0.050,
    'walnut',
    0.005
  );
  addPartBox(root, 0.052, 0.135, 0.014, 0, 0.052, -0.384, 'darkSteel');

  // Stamped blued-steel AK receiver + ribbed top dust cover
  addProfileExtrude(
    root,
    [
      [-0.088, 0.072],
      [0.245, 0.072],
      [0.245, 0.145],
      [-0.088, 0.145],
    ],
    0.054,
    'bluedSteel',
    0.004
  );
  addProfileExtrude(
    root,
    [
      [-0.084, 0.142],
      [0.225, 0.142],
      [0.205, 0.172],
      [-0.068, 0.168],
    ],
    0.048,
    'gunmetal',
    0.004
  );
  // Right-side steel charging handle & selector lever
  addPartBox(root, 0.028, 0.014, 0.045, 0.032, 0.132, 0.13, 'chrome');

  // Signature two-piece oiled walnut lower & upper handguard
  addProfileExtrude(
    root,
    [
      [0.24, 0.082],
      [0.48, 0.090],
      [0.48, 0.150],
      [0.24, 0.150],
    ],
    0.054,
    'walnut',
    0.005
  );
  addCylinderZ(root, 0.022, 0.022, 0.21, 0, 0.166, 0.355, 'walnut', 16);

  // Exposed steel gas tube, angled gas block, heavy barrel, cleaning rod, front sight tower & slant brake
  addCylinderZ(root, 0.013, 0.013, 0.12, 0, 0.166, 0.51, 'bluedSteel', 14);
  addProfileExtrude(
    root,
    [
      [0.54, 0.125],
      [0.585, 0.125],
      [0.57, 0.178],
      [0.54, 0.178],
    ],
    0.024,
    'darkSteel',
    0.002
  );
  addCylinderZ(root, 0.013, 0.012, 0.30, 0, 0.138, 0.615, 'bluedSteel', 16);
  addCylinderZ(root, 0.005, 0.005, 0.24, 0, 0.116, 0.59, 'gunmetal', 10);
  // Front sight post tower
  addProfileExtrude(
    root,
    [
      [0.68, 0.132],
      [0.725, 0.132],
      [0.715, 0.205],
      [0.692, 0.205],
    ],
    0.022,
    'darkSteel',
    0.002
  );
  // Slant muzzle brake
  addCylinderZ(root, 0.016, 0.015, 0.044, 0, 0.138, 0.762, 'darkSteel', 16);
  addMuzzleBore(root, 0.138, 0.784, 0.009);

  // Iconic curved 30-round AK steel banana magazine!
  addCurvedMagazine(root, 0.078, 0.175, 0.245, 0.072, 0.036, 'darkSteel');
  addTriggerGroup(root, 0.074, 0.040, 'bluedSteel');
}

function buildM416(root: THREE.Group): void {
  // Tactical polymer pistol grip
  addProfileExtrude(
    root,
    [
      [-0.056, -0.096],
      [0.014, -0.096],
      [0.042, 0.078],
      [-0.026, 0.078],
    ],
    0.048,
    'polymerGrip',
    0.0045
  );
  // Buffer tube + collapsible crane buttstock
  addCylinderZ(root, 0.022, 0.022, 0.24, 0, 0.136, -0.20, 'darkSteel', 16);
  addProfileExtrude(
    root,
    [
      [-0.36, 0.032],
      [-0.33, 0.032],
      [-0.22, 0.098],
      [-0.22, 0.164],
      [-0.36, 0.162],
    ],
    0.056,
    'polymer',
    0.005
  );
  addPartBox(root, 0.058, 0.132, 0.016, 0, 0.097, -0.365, 'rubber');

  // Forged AR-15 / HK416 lower + flat-top upper receiver
  addProfileExtrude(
    root,
    [
      [-0.088, 0.074],
      [0.225, 0.074],
      [0.225, 0.168],
      [-0.088, 0.168],
    ],
    0.056,
    'darkSteel',
    0.0045
  );
  // Forward assist + brass deflector + dust cover
  addPartBox(root, 0.062, 0.024, 0.072, 0, 0.134, 0.065, 'gunmetal');

  // Free-float ventilated Quad-Rail handguard
  addProfileExtrude(
    root,
    [
      [0.22, 0.098],
      [0.52, 0.098],
      [0.52, 0.168],
      [0.22, 0.168],
    ],
    0.054,
    'gunmetal',
    0.0045
  );
  // Ventilated cooling cutouts along handguard sides
  for (let i = 0; i < 5; i++) {
    addPartBox(root, 0.058, 0.016, 0.034, 0, 0.133, 0.265 + i * 0.052, 'boreBlack');
  }
  // Full-length monolithic top Picatinny rail + Holographic Red-Dot optic
  addPicatinnyRail(root, 0.172, -0.07, 0.51, 0.036, 'darkSteel');
  addHoloSight(root, 0.178, 0.085);

  // Angled tactical vertical foregrip + STANAG 30-rd magazine
  addPartBox(root, 0.034, 0.098, 0.034, 0, 0.048, 0.365, 'polymerGrip', -0.08);
  addCurvedMagazine(root, 0.076, 0.168, 0.20, 0.028, 0.034, 'gunmetal');

  // Barrel + sleek tactical suppressor (M4A1-S / M416 suppressed look!)
  addCylinderZ(root, 0.014, 0.014, 0.12, 0, 0.140, 0.56, 'bluedSteel', 16);
  addCylinderZ(root, 0.023, 0.023, 0.20, 0, 0.140, 0.70, 'darkSteel', 20);
  addMuzzleBore(root, 0.140, 0.802, 0.010);
  // Flip-up front & rear backup iron sights
  addPartBox(root, 0.022, 0.028, 0.016, 0, 0.188, 0.49, 'darkSteel');
  addTriggerGroup(root, 0.076, 0.040, 'darkSteel');
}

function buildSCAR(root: THREE.Group): void {
  // Black polymer pistol grip
  addProfileExtrude(
    root,
    [
      [-0.056, -0.096],
      [0.014, -0.096],
      [0.042, 0.078],
      [-0.026, 0.078],
    ],
    0.048,
    'polymerGrip',
    0.0045
  );
  // Signature SCAR "UGG-boot" FDE tan adjustable cheek-rest stock
  addProfileExtrude(
    root,
    [
      [-0.365, 0.020],
      [-0.31, 0.020],
      [-0.28, 0.082],
      [-0.085, 0.092],
      [-0.085, 0.166],
      [-0.34, 0.174],
      [-0.365, 0.150],
    ],
    0.056,
    'tanPolymer',
    0.005
  );
  addPartBox(root, 0.058, 0.132, 0.016, 0, 0.085, -0.370, 'rubber');

  // Monolithic FDE tan extruded SCAR upper receiver + black polymer lower
  addProfileExtrude(
    root,
    [
      [-0.088, 0.075],
      [0.23, 0.075],
      [0.23, 0.118],
      [-0.088, 0.118],
    ],
    0.056,
    'tanPolymer',
    0.004
  );
  addProfileExtrude(
    root,
    [
      [-0.088, 0.114],
      [0.50, 0.114],
      [0.50, 0.178],
      [-0.088, 0.178],
    ],
    0.060,
    'tanPolymer',
    0.0045
  );
  // Black side Picatinny rails, charging handle & full top rail
  addPicatinnyRail(root, 0.182, -0.075, 0.49, 0.038, 'darkSteel');
  addPartBox(root, 0.066, 0.014, 0.22, 0, 0.145, 0.37, 'darkSteel');
  addPartBox(root, 0.030, 0.014, 0.020, -0.034, 0.150, 0.24, 'darkSteel');
  addHoloSight(root, 0.188, 0.10);

  // Heavy exposed blued-steel barrel + gas block + 3-prong compensator
  addCylinderZ(root, 0.014, 0.013, 0.24, 0, 0.145, 0.61, 'bluedSteel', 16);
  addPartBox(root, 0.026, 0.044, 0.036, 0, 0.156, 0.535, 'darkSteel');
  addCylinderZ(root, 0.019, 0.017, 0.048, 0, 0.145, 0.742, 'darkSteel', 14);
  addMuzzleBore(root, 0.145, 0.766, 0.010);

  // FDE tan curved magazine & black vertical foregrip
  addCurvedMagazine(root, 0.078, 0.17, 0.20, 0.026, 0.034, 'tanPolymer');
  addPartBox(root, 0.032, 0.092, 0.032, 0, 0.065, 0.37, 'polymerGrip');
  addTriggerGroup(root, 0.078, 0.040, 'polymer');
}

function buildGroza(root: THREE.Group): void {
  // Forward bullpup pistol grip at (0,0,0)
  addProfileExtrude(
    root,
    [
      [-0.052, -0.094],
      [0.014, -0.094],
      [0.040, 0.076],
      [-0.024, 0.076],
    ],
    0.046,
    'bakelite',
    0.004
  );
  // Compact bullpup receiver extending behind grip
  addProfileExtrude(
    root,
    [
      [-0.29, 0.072],
      [0.21, 0.072],
      [0.21, 0.168],
      [-0.29, 0.168],
    ],
    0.056,
    'darkSteel',
    0.0045
  );
  // Rubber rear buttpad directly behind receiver
  addPartBox(root, 0.058, 0.118, 0.022, 0, 0.115, -0.298, 'rubber');
  // Signature Groza raised carry handle & top sight bar
  addProfileExtrude(
    root,
    [
      [-0.14, 0.166],
      [-0.10, 0.166],
      [-0.08, 0.218],
      [0.14, 0.218],
      [0.16, 0.166],
      [0.19, 0.166],
      [0.16, 0.236],
      [-0.11, 0.236],
    ],
    0.026,
    'gunmetal',
    0.003
  );
  // Heavy thick integral suppressor extending from compact bullpup nose
  addCylinderZ(root, 0.029, 0.029, 0.32, 0, 0.135, 0.375, 'darkSteel', 20);
  addMuzzleBore(root, 0.135, 0.538, 0.012);
  // Bullpup curved 7.62 magazine BEHIND the pistol grip!
  addCurvedMagazine(root, 0.075, -0.175, 0.225, 0.058, 0.036, 'bakelite');
  addTriggerGroup(root, 0.076, 0.040, 'darkSteel');
}

function buildCombatShotgun(root: THREE.Group): void {
  // Classic angled walnut shotgun grip + stock flowing seamlessly back
  addProfileExtrude(
    root,
    [
      [-0.38, -0.022],
      [-0.35, -0.022],
      [-0.05, 0.052],
      [0.02, 0.080],
      [-0.04, 0.125],
      [-0.38, 0.112],
    ],
    0.050,
    'walnut',
    0.0055
  );
  addPartBox(root, 0.052, 0.136, 0.016, 0, 0.045, -0.386, 'rubber');
  // Pistol-palm swell around origin
  addProfileExtrude(
    root,
    [
      [-0.062, -0.068],
      [0.008, -0.068],
      [0.042, 0.078],
      [-0.035, 0.078],
    ],
    0.048,
    'walnut',
    0.005
  );

  // Heavy machined steel shotgun receiver with side shell saddle (4 red/brass 12-gauge shells!)
  addProfileExtrude(
    root,
    [
      [-0.045, 0.076],
      [0.24, 0.076],
      [0.24, 0.165],
      [-0.045, 0.160],
    ],
    0.058,
    'gunmetal',
    0.005
  );
  addPartBox(root, 0.060, 0.024, 0.072, 0, 0.134, 0.10, 'chrome');
  for (let i = 0; i < 4; i++) {
    const zS = 0.035 + i * 0.038;
    const shell = new THREE.Mesh(
      new THREE.CylinderGeometry(0.010, 0.010, 0.048, 10),
      getGunMaterial('bakelite')
    );
    shell.position.set(-0.036, 0.124, zS);
    root.add(shell);
    const rim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.011, 0.011, 0.014, 10),
      getGunMaterial('brass')
    );
    rim.position.set(-0.036, 0.102, zS);
    root.add(rim);
  }

  // Twin-tube iconic shotgun assembly: upper heavy 12ga barrel + lower tubular magazine + barrel clamp
  addCylinderZ(root, 0.021, 0.020, 0.54, 0, 0.148, 0.505, 'bluedSteel', 18);
  addCylinderZ(root, 0.017, 0.017, 0.46, 0, 0.105, 0.465, 'darkSteel', 16);
  addPartBox(root, 0.044, 0.064, 0.022, 0, 0.126, 0.65, 'gunmetal');
  addMuzzleBore(root, 0.148, 0.778, 0.015);
  // Ventilated heatshield along upper barrel + ribbed pump forend!
  addPicatinnyRail(root, 0.168, 0.25, 0.62, 0.030, 'darkSteel');
  addCylinderZ(root, 0.028, 0.028, 0.22, 0, 0.104, 0.41, 'walnut', 16);
  // Brass bead front sight
  addPartBox(root, 0.010, 0.014, 0.012, 0, 0.172, 0.755, 'brass');
  addTriggerGroup(root, 0.078, 0.036, 'darkSteel');
}

function buildAWMSniper(root: THREE.Group): void {
  // Signature AWM / AWP olive-drab thumbhole polymer sniper chassis!
  addProfileExtrude(
    root,
    [
      [-0.41, 0.010],
      [-0.36, 0.010],
      [-0.24, 0.040],
      [-0.08, 0.038],
      [-0.055, -0.095],
      [0.012, -0.095],
      [0.048, 0.070],
      [0.52, 0.088],
      [0.54, 0.132],
      [-0.14, 0.138],
      [-0.22, 0.162],
      [-0.37, 0.162],
      [-0.41, 0.140],
    ],
    0.058,
    'oliveChassis',
    0.005
  );
  // Adjustable black cheek-piece & rubber recoil pad
  addPartBox(root, 0.052, 0.028, 0.13, 0, 0.168, -0.28, 'rubber');
  addPartBox(root, 0.060, 0.138, 0.020, 0, 0.078, -0.418, 'rubber');

  // Heavy machined steel sniper action receiver + turned-down bolt handle with oversized knob!
  addProfileExtrude(
    root,
    [
      [-0.08, 0.125],
      [0.28, 0.125],
      [0.28, 0.174],
      [-0.08, 0.174],
    ],
    0.054,
    'darkSteel',
    0.004
  );
  addPartBox(root, 0.038, 0.012, 0.012, 0.038, 0.142, -0.015, 'chrome', 0, 0, -0.45);
  const boltKnob = new THREE.Mesh(
    new THREE.SphereGeometry(0.015, 12, 12),
    getGunMaterial('darkSteel')
  );
  boltKnob.position.set(0.060, 0.125, -0.015);
  root.add(boltKnob);

  // Free-floating long heavy fluted sniper barrel + rectangular multi-baffle muzzle brake!
  addCylinderZ(root, 0.019, 0.015, 0.72, 0, 0.145, 0.62, 'bluedSteel', 20);
  addPartBox(root, 0.044, 0.036, 0.088, 0, 0.145, 1.015, 'darkSteel');
  addPartBox(root, 0.048, 0.014, 0.016, 0, 0.145, 0.995, 'boreBlack');
  addPartBox(root, 0.048, 0.014, 0.016, 0, 0.145, 1.028, 'boreBlack');
  addMuzzleBore(root, 0.145, 1.060, 0.011);

  // 8x High-Magnification Lathe Telescopic Scope + Picatinny rail + Box Mag + Folding Bipod!
  addPicatinnyRail(root, 0.178, -0.06, 0.26, 0.036, 'darkSteel');
  addTelescopicScope(root, 0.184, 0.10, 1.15);
  addPartBox(root, 0.038, 0.095, 0.082, 0, 0.042, 0.155, 'darkSteel');
  addBipod(root, 0.082, 0.46);
  addTriggerGroup(root, 0.075, 0.042, 'darkSteel');
}

function buildKar98k(root: THREE.Group): void {
  // Full-length classic oiled walnut Mauser rifle stock & forend
  addProfileExtrude(
    root,
    [
      [-0.40, -0.012],
      [-0.36, -0.012],
      [-0.08, 0.056],
      [-0.03, 0.072],
      [0.58, 0.100],
      [0.62, 0.132],
      [-0.04, 0.134],
      [-0.14, 0.128],
      [-0.40, 0.118],
    ],
    0.052,
    'walnut',
    0.0055
  );
  // Palm grip contour
  addProfileExtrude(
    root,
    [
      [-0.062, -0.062],
      [0.006, -0.062],
      [0.035, 0.074],
      [-0.036, 0.074],
    ],
    0.048,
    'walnut',
    0.005
  );
  addPartBox(root, 0.054, 0.132, 0.016, 0, 0.054, -0.405, 'gunmetal');
  // Steel barrel bands holding upper wood handguard
  addPartBox(root, 0.056, 0.046, 0.022, 0, 0.128, 0.34, 'gunmetal');
  addPartBox(root, 0.054, 0.044, 0.022, 0, 0.130, 0.56, 'gunmetal');

  // Blued-steel Mauser cylindrical receiver, turned-down bolt & long tapered rifle barrel
  addCylinderZ(root, 0.024, 0.024, 0.24, 0, 0.142, 0.09, 'bluedSteel', 18);
  addCylinderZ(root, 0.017, 0.013, 0.80, 0, 0.142, 0.61, 'bluedSteel', 18);
  addMuzzleBore(root, 0.142, 1.016, 0.009);
  // Turned-down bolt handle
  addPartBox(root, 0.032, 0.010, 0.010, 0.032, 0.136, -0.005, 'chrome', 0, 0, -0.65);
  // Front hooded sight & classic 8x telescopic scope
  addCylinderZ(root, 0.013, 0.013, 0.022, 0, 0.168, 0.96, 'darkSteel', 14);
  addTelescopicScope(root, 0.168, 0.10, 1.05);
  addTriggerGroup(root, 0.074, 0.034, 'gunmetal');
}

function buildM249SAW(root: THREE.Group): void {
  // Pistol grip
  addProfileExtrude(
    root,
    [
      [-0.056, -0.096],
      [0.014, -0.096],
      [0.042, 0.076],
      [-0.026, 0.076],
    ],
    0.048,
    'polymerGrip',
    0.0045
  );
  // Heavy tubular LMG buttstock with shoulder rest
  addProfileExtrude(
    root,
    [
      [-0.36, 0.018],
      [-0.32, 0.018],
      [-0.28, 0.075],
      [-0.09, 0.075],
      [-0.09, 0.162],
      [-0.36, 0.162],
    ],
    0.056,
    'polymer',
    0.005
  );
  // Boxy heavy steel SAW receiver + hinged feed tray cover with Picatinny rail
  addProfileExtrude(
    root,
    [
      [-0.095, 0.074],
      [0.36, 0.074],
      [0.36, 0.184],
      [-0.095, 0.184],
    ],
    0.072,
    'darkSteel',
    0.005
  );
  addPicatinnyRail(root, 0.188, -0.06, 0.28, 0.044, 'gunmetal');
  addHoloSight(root, 0.194, 0.08);
  // 200-round olive-green box magazine + gleaming brass bullet belt feeding into receiver!
  addPartBox(root, 0.105, 0.135, 0.115, 0, 0.012, 0.19, 'oliveChassis');
  for (let i = 0; i < 4; i++) {
    addCylinderZ(root, 0.007, 0.005, 0.042, -0.042, 0.085 + i * 0.018, 0.19, 'brass', 10);
  }
  // Ventilated perforated heatshield & heavy quick-change barrel + birdcage flash hider
  addProfileExtrude(
    root,
    [
      [0.35, 0.096],
      [0.64, 0.102],
      [0.64, 0.180],
      [0.35, 0.180],
    ],
    0.064,
    'gunmetal',
    0.0045
  );
  addCylinderZ(root, 0.018, 0.017, 0.44, 0, 0.150, 0.64, 'bluedSteel', 18);
  addCylinderZ(root, 0.022, 0.021, 0.055, 0, 0.150, 0.855, 'darkSteel', 16);
  addMuzzleBore(root, 0.150, 0.884, 0.011);
  // Gas cylinder below barrel + carry handle + bipod!
  addCylinderZ(root, 0.014, 0.014, 0.28, 0, 0.112, 0.56, 'darkSteel', 14);
  addBipod(root, 0.095, 0.56);
  addTriggerGroup(root, 0.076, 0.040, 'darkSteel');
}

function buildMinigun(root: THREE.Group): void {
  // Rear spade/chainsaw handle at origin so Steve holds it comfortably forward
  addProfileExtrude(
    root,
    [
      [-0.048, -0.085],
      [0.018, -0.085],
      [0.042, 0.075],
      [-0.024, 0.075],
    ],
    0.052,
    'polymerGrip',
    0.0045
  );
  // Heavy rotary motor housing cylinder & upper chainsaw carry bar
  addCylinderZ(root, 0.088, 0.088, 0.30, 0, 0.10, 0.13, 'darkSteel', 20);
  addCylinderZ(root, 0.094, 0.094, 0.045, 0, 0.10, 0.26, 'gunmetal', 20);
  addProfileExtrude(
    root,
    [
      [-0.02, 0.175],
      [0.02, 0.175],
      [0.04, 0.255],
      [0.24, 0.255],
      [0.26, 0.175],
      [0.29, 0.175],
      [0.26, 0.278],
      [0.01, 0.278],
    ],
    0.028,
    'gunmetal',
    0.004
  );
  // Side ammo chute box
  addPartBox(root, 0.068, 0.095, 0.12, -0.092, 0.045, 0.12, 'oliveChassis');

  // 6-barrel rotary gatling cluster arranged symmetrically in a circle!
  const ringR = 0.044;
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2;
    const bx = Math.cos(ang) * ringR;
    const by = 0.10 + Math.sin(ang) * ringR;
    addCylinderZ(root, 0.0115, 0.0115, 0.62, bx, by, 0.56, 'titanium', 12);
    addMuzzleBore(root, by, 0.872, 0.007);
  }
  // Twin ventilated rotary barrel clamp discs
  addCylinderZ(root, 0.066, 0.066, 0.028, 0, 0.10, 0.46, 'darkSteel', 20);
  addCylinderZ(root, 0.066, 0.066, 0.032, 0, 0.10, 0.78, 'darkSteel', 20);
}

function buildRPG7(root: THREE.Group): void {
  // Primary front firing grip at (0,0,0) + secondary rear support grip
  addProfileExtrude(
    root,
    [
      [-0.048, -0.095],
      [0.018, -0.095],
      [0.042, 0.095],
      [-0.022, 0.095],
    ],
    0.044,
    'walnut',
    0.004
  );
  addProfileExtrude(
    root,
    [
      [-0.22, -0.04],
      [-0.17, -0.04],
      [-0.15, 0.11],
      [-0.20, 0.11],
    ],
    0.040,
    'walnut',
    0.004
  );
  addTriggerGroup(root, 0.096, 0.036, 'darkSteel');

  // Axisymmetric Lathe RPG-7 steel tube + rear flared exhaust venturi cone!
  addLatheZ(
    root,
    [
      [0.056, -0.58],
      [0.032, -0.45],
      [0.032, -0.26],
      [0.046, -0.22],
      [0.046, 0.16],
      [0.033, 0.20],
      [0.033, 0.48],
      [0.038, 0.50],
    ],
    0,
    0.175,
    'gunmetal',
    20
  );
  // Iconic wooden barrel heatshield wrapped around mid-tube!
  addCylinderZ(root, 0.049, 0.049, 0.34, 0, 0.175, -0.03, 'walnut', 18);
  // Side iron sight ladders
  addPartBox(root, 0.010, 0.065, 0.016, 0.036, 0.225, 0.36, 'darkSteel');
  addPartBox(root, 0.010, 0.055, 0.016, 0.036, 0.220, 0.02, 'darkSteel');

  // Iconic conical olive-green PG-7V rocket warhead protruding cleanly from front!
  addLatheZ(
    root,
    [
      [0.020, 0.49],
      [0.022, 0.54],
      [0.068, 0.62],
      [0.068, 0.67],
      [0.018, 0.80],
      [0.007, 0.84],
    ],
    0,
    0.175,
    'rpgGreen',
    20
  );
  // Silver nose piezo fuse cap
  addCylinderZ(root, 0.010, 0.006, 0.028, 0, 0.175, 0.838, 'chrome', 14);
}

function buildGaussRailgun(root: THREE.Group): void {
  // Sleek tactical dark-titanium futuristic railgun (no blocky toy look!)
  addProfileExtrude(
    root,
    [
      [-0.056, -0.095],
      [0.014, -0.095],
      [0.042, 0.080],
      [-0.026, 0.080],
    ],
    0.048,
    'polymerGrip',
    0.0045
  );
  // Sleek angled futuristic stock + main dark titanium receiver chassis
  addProfileExtrude(
    root,
    [
      [-0.35, 0.025],
      [-0.31, 0.025],
      [-0.08, 0.080],
      [0.36, 0.080],
      [0.42, 0.135],
      [0.36, 0.185],
      [-0.08, 0.185],
      [-0.35, 0.155],
    ],
    0.062,
    'darkSteel',
    0.005
  );
  // Twin parallel electromagnetic accelerator rails (upper + lower) with glowing plasma core slit between them!
  addPartBox(root, 0.046, 0.028, 0.46, 0, 0.170, 0.60, 'titanium');
  addPartBox(root, 0.046, 0.028, 0.46, 0, 0.118, 0.60, 'titanium');
  addCylinderZ(root, 0.012, 0.012, 0.48, 0, 0.144, 0.58, 'cyanGlow', 14);
  // Capacitor coils along rails
  for (let i = 0; i < 4; i++) {
    addPartBox(root, 0.056, 0.018, 0.026, 0, 0.144, 0.44 + i * 0.10, 'gunmetal');
  }
  // Precision tactical rail optic & energy cell mag
  addPicatinnyRail(root, 0.188, -0.04, 0.34, 0.036, 'gunmetal');
  addTelescopicScope(root, 0.194, 0.12, 0.85);
  addPartBox(root, 0.038, 0.11, 0.064, 0, 0.035, 0.18, 'gunmetal');
  addPartBox(root, 0.042, 0.055, 0.012, 0, 0.035, 0.214, 'cyanGlow');
  addTriggerGroup(root, 0.080, 0.040, 'titanium');
}

// =========================================================================
// Realistic Muzzle Flash & High-Velocity Sparks FX (Toggleable!)
// =========================================================================

/**
 * Builds a sleek, cinematic multi-fin star-cone muzzle blast + fine metallic sparks
 * (replaces the old boxy neon cubes).
 */
export function buildGunMuzzleFlashGroup(spec: GunCatalogSpec): THREE.Group {
  const fx = new THREE.Group();
  fx.name = 'gun_muzzle_fx';
  fx.position.set(...spec.muzzlePos);

  const coreMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.96,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const flashMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(spec.flashColor),
    transparent: true,
    opacity: 0.78,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const sparkMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(spec.sparkColor),
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  // White-hot ignition core right at muzzle crown
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.038, 12, 10), coreMat);
  core.scale.set(0.85, 0.85, 1.55);
  core.position.z = 0.04;
  fx.add(core);

  // Forward jet cone (tapered flame tongue)
  const mainConeGeo = new THREE.ConeGeometry(0.068, 0.28, 10, 1, true);
  mainConeGeo.rotateX(Math.PI / 2);
  const mainCone = new THREE.Mesh(mainConeGeo, flashMat);
  mainCone.position.z = 0.16;
  fx.add(mainCone);

  // 4-point star-burst lateral flash fins (realistic muzzle brake flash!)
  const finGeo = new THREE.ConeGeometry(0.032, 0.18, 6, 1, true);
  for (let i = 0; i < 4; i++) {
    const ang = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const fin = new THREE.Mesh(finGeo, flashMat);
    fin.position.set(Math.cos(ang) * 0.085, Math.sin(ang) * 0.085, 0.055);
    fin.rotation.z = ang - Math.PI / 2;
    fin.rotation.x = 0.25;
    fx.add(fin);
  }

  // Fine high-velocity elongated spark streaks
  const sparkGeo = new THREE.BoxGeometry(0.007, 0.007, 0.075);
  const sparkOffsets: Array<[number, number, number, number, number]> = [
    [0.09, 0.06, 0.24, -0.22, 0.28],
    [-0.10, 0.04, 0.28, -0.15, -0.32],
    [0.06, -0.09, 0.22, 0.30, 0.20],
    [-0.07, -0.07, 0.30, 0.24, -0.24],
    [0.02, 0.11, 0.34, -0.36, 0.08],
    [-0.03, -0.11, 0.36, 0.32, -0.10],
    [0.14, -0.02, 0.20, 0.08, 0.45],
    [-0.13, 0.02, 0.22, -0.08, -0.42],
  ];
  for (const [x, y, z, rx, ry] of sparkOffsets) {
    const sp = new THREE.Mesh(sparkGeo, sparkMat);
    sp.position.set(x, y, z);
    sp.rotation.set(rx, ry, 0);
    fx.add(sp);
  }

  return fx;
}

/**
 * Builds the complete pro tactical 3D firearm Group (grip seated at origin 0,0,0; barrel points +Z).
 */
export function build3DVoxelGunMesh(
  gunId: string,
  options?: { muzzleFlash?: boolean }
): THREE.Group {
  const root = new THREE.Group();
  root.name = `gun_${gunId}`;

  switch (gunId) {
    case 'gun_deagle':
      buildDesertEagle(root);
      break;
    case 'gun_pistol':
      buildUSPTactical(root);
      break;
    case 'gun_mp40':
      buildMP40(root);
      break;
    case 'gun_smg':
      buildMP5(root);
      break;
    case 'gun_vector':
      buildKrissVector(root);
      break;
    case 'gun_ak47':
      buildAK47(root);
      break;
    case 'gun_m4a1':
      buildM416(root);
      break;
    case 'gun_scar':
      buildSCAR(root);
      break;
    case 'gun_groza':
      buildGroza(root);
      break;
    case 'gun_shotgun':
      buildCombatShotgun(root);
      break;
    case 'gun_sniper':
      buildAWMSniper(root);
      break;
    case 'gun_kar98k':
      buildKar98k(root);
      break;
    case 'gun_m249':
      buildM249SAW(root);
      break;
    case 'gun_minigun':
      buildMinigun(root);
      break;
    case 'gun_rpg':
      buildRPG7(root);
      break;
    case 'gun_pulse_spark':
      buildGaussRailgun(root);
      break;
    default:
      buildAK47(root);
      break;
  }

  const spec = getGunSpecById(gunId);
  const showFlash = options?.muzzleFlash ?? spec?.defaultMuzzleFlash ?? false;
  if (showFlash && spec) {
    root.add(buildGunMuzzleFlashGroup(spec));
  }

  return root;
}

// =========================================================================
// High-Resolution Shaded Tactical Armory Preview Icons (128x72 Canvas)
// =========================================================================

const gunPreviewCache = new Map<string, string>();

export function getGunPreviewDataUrl(gunId: string): string {
  const cached = gunPreviewCache.get(gunId);
  if (cached) return cached;
  if (typeof document === 'undefined') return '';

  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 72;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 128, 72);

  // Subtle weapon rim glow behind silhouette for crisp readability on dark card
  const bg = ctx.createRadialGradient(64, 38, 6, 64, 38, 56);
  bg.addColorStop(0, 'rgba(148, 163, 184, 0.14)');
  bg.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 128, 72);

  const metalGrad = (y1: number, y2: number, top = '#64748B', mid = '#334155', bot = '#1E293B') => {
    const g = ctx.createLinearGradient(0, y1, 0, y2);
    g.addColorStop(0, top);
    g.addColorStop(0.45, mid);
    g.addColorStop(1, bot);
    return g;
  };
  const chromeGrad = (y1: number, y2: number) =>
    metalGrad(y1, y2, '#F8FAFC', '#CBD5E1', '#64748B');
  const woodGrad = (y1: number, y2: number) =>
    metalGrad(y1, y2, '#B46F38', '#864C23', '#522B12');
  const tanGrad = (y1: number, y2: number) =>
    metalGrad(y1, y2, '#DEC59B', '#BFA377', '#8B724E');
  const oliveGrad = (y1: number, y2: number) =>
    metalGrad(y1, y2, '#6A835C', '#4B5F41', '#2E3B28');

  const drawPoly = (pts: Array<[number, number]>, fill: string | CanvasGradient, stroke = '#0F172A') => {
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = stroke;
    ctx.stroke();
  };

  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (gunId === 'gun_deagle') {
    drawPoly([[32, 34], [46, 34], [41, 60], [26, 60]], '#1E293B');
    drawPoly([[30, 18], [98, 18], [100, 31], [76, 33], [30, 35]], chromeGrad(18, 35));
    drawPoly([[42, 34], [58, 34], [56, 44], [42, 44]], 'rgba(0,0,0,0)', '#94A3B8');
    ctx.fillStyle = '#334155';
    ctx.fillRect(62, 16, 30, 3);
  } else if (gunId === 'gun_pistol') {
    drawPoly([[26, 35], [40, 35], [35, 58], [21, 58]], '#1E293B');
    drawPoly([[24, 23], [68, 23], [68, 36], [24, 36]], metalGrad(23, 36));
    drawPoly([[68, 25], [108, 25], [108, 33], [68, 33]], metalGrad(25, 33, '#475569', '#1E293B', '#0F172A'));
  } else if (gunId === 'gun_ak47') {
    // Stock
    drawPoly([[8, 33], [34, 28], [34, 39], [8, 48]], woodGrad(28, 48));
    // Grip
    drawPoly([[38, 38], [47, 38], [42, 56], [33, 56]], woodGrad(38, 56));
    // Curved banana mag
    drawPoly([[62, 38], [72, 38], [78, 54], [83, 62], [72, 64], [66, 54]], metalGrad(38, 64, '#475569', '#1F2937', '#111827'));
    // Receiver + gas tube + barrel + wood handguard
    drawPoly([[34, 26], [76, 26], [76, 39], [34, 39]], metalGrad(26, 39));
    drawPoly([[76, 28], [96, 28], [96, 37], [76, 37]], woodGrad(28, 37));
    drawPoly([[96, 29], [120, 29], [120, 34], [96, 34]], metalGrad(29, 34));
    drawPoly([[108, 22], [113, 22], [114, 30], [108, 30]], '#1E293B');
  } else if (gunId === 'gun_m4a1') {
    // Stock
    drawPoly([[8, 27], [28, 28], [28, 40], [12, 46], [8, 46]], '#1F2937');
    // Grip & mag
    drawPoly([[38, 38], [46, 38], [41, 56], [33, 56]], '#1E293B');
    drawPoly([[60, 38], [70, 38], [72, 57], [62, 57]], metalGrad(38, 57));
    // Receiver + quad rail + suppressor
    drawPoly([[28, 26], [94, 26], [94, 38], [28, 38]], metalGrad(26, 38));
    drawPoly([[94, 28], [121, 28], [121, 35], [94, 35]], metalGrad(28, 35, '#475569', '#1E293B', '#0F172A'));
    // Holo sight + foregrip
    drawPoly([[48, 17], [64, 17], [64, 26], [48, 26]], '#334155');
    ctx.fillStyle = '#EF4444';
    ctx.fillRect(55, 20, 3, 3);
    drawPoly([[79, 38], [86, 38], [85, 50], [79, 50]], '#1E293B');
  } else if (gunId === 'gun_scar') {
    drawPoly([[9, 25], [30, 26], [30, 39], [15, 45], [9, 45]], tanGrad(25, 45));
    drawPoly([[39, 38], [47, 38], [42, 56], [34, 56]], '#1E293B');
    drawPoly([[60, 38], [70, 38], [72, 56], [62, 56]], tanGrad(38, 56));
    drawPoly([[30, 24], [94, 24], [94, 38], [30, 38]], tanGrad(24, 38));
    drawPoly([[94, 28], [118, 28], [118, 34], [94, 34]], metalGrad(28, 34));
    drawPoly([[48, 16], [64, 16], [64, 24], [48, 24]], '#334155');
  } else if (gunId === 'gun_sniper') {
    // AWM olive thumbhole chassis
    drawPoly([[7, 29], [36, 28], [42, 42], [44, 56], [36, 56], [33, 41], [7, 46]], oliveGrad(28, 56));
    drawPoly([[34, 28], [84, 29], [84, 38], [34, 39]], oliveGrad(28, 39));
    // Long fluted barrel + muzzle brake
    drawPoly([[78, 26], [116, 26], [116, 31], [78, 31]], metalGrad(26, 31));
    drawPoly([[114, 24], [123, 24], [123, 33], [114, 33]], '#1E293B');
    // Big 8x telescopic scope
    drawPoly([[38, 14], [52, 16], [70, 16], [82, 13], [82, 23], [70, 21], [52, 21], [38, 22]], metalGrad(13, 23));
    ctx.fillStyle = '#38BDF8';
    ctx.fillRect(80, 14, 2, 8);
    // Bipod
    drawPoly([[76, 38], [88, 52], [84, 53], [72, 38]], '#334155');
  } else if (gunId === 'gun_kar98k') {
    drawPoly([[7, 32], [36, 29], [88, 30], [88, 38], [36, 40], [7, 47]], woodGrad(29, 47));
    drawPoly([[36, 26], [120, 27], [120, 31], [36, 31]], metalGrad(26, 31));
    drawPoly([[40, 15], [82, 14], [82, 22], [40, 22]], metalGrad(14, 22));
    ctx.fillStyle = '#38BDF8';
    ctx.fillRect(80, 15, 2, 6);
  } else if (gunId === 'gun_shotgun') {
    drawPoly([[8, 33], [36, 29], [36, 40], [8, 48]], woodGrad(29, 48));
    drawPoly([[36, 26], [68, 26], [68, 39], [36, 39]], metalGrad(26, 39));
    drawPoly([[68, 27], [118, 27], [118, 32], [68, 32]], metalGrad(27, 32));
    drawPoly([[68, 33], [108, 33], [108, 38], [68, 38]], '#334155');
    drawPoly([[74, 32], [96, 32], [96, 40], [74, 40]], woodGrad(32, 40));
  } else if (gunId === 'gun_mp40') {
    drawPoly([[12, 30], [38, 30], [38, 34], [14, 44], [10, 44]], '#475569');
    drawPoly([[38, 37], [46, 37], [41, 56], [33, 56]], woodGrad(37, 56));
    drawPoly([[36, 26], [84, 26], [84, 37], [36, 37]], metalGrad(26, 37));
    drawPoly([[84, 28], [116, 28], [116, 33], [84, 33]], '#475569');
    drawPoly([[72, 37], [80, 37], [80, 65], [72, 65]], '#1E293B');
  } else if (gunId === 'gun_smg' || gunId === 'gun_vector' || gunId === 'gun_groza') {
    const bodyFill = gunId === 'gun_vector' ? tanGrad(24, 38) : metalGrad(24, 38);
    drawPoly([[16, 28], [36, 28], [36, 39], [16, 42]], '#1F2937');
    drawPoly([[40, 38], [48, 38], [43, 56], [35, 56]], '#1E293B');
    drawPoly([[36, 24], [86, 24], [86, 39], [36, 39]], bodyFill);
    drawPoly([[86, 26], [112, 26], [112, 35], [86, 35]], metalGrad(26, 35));
    const magX = gunId === 'gun_groza' ? 24 : 64;
    drawPoly([[magX, 39], [magX + 10, 39], [magX + 14, 60], [magX + 4, 60]], '#1E293B');
    drawPoly([[50, 16], [66, 16], [66, 24], [50, 24]], '#334155');
  } else if (gunId === 'gun_m249') {
    drawPoly([[9, 27], [30, 27], [30, 40], [12, 46], [9, 46]], '#1F2937');
    drawPoly([[38, 39], [46, 39], [41, 56], [33, 56]], '#1E293B');
    drawPoly([[30, 23], [92, 23], [92, 40], [30, 40]], metalGrad(23, 40));
    drawPoly([[58, 40], [78, 40], [78, 59], [58, 59]], oliveGrad(40, 59));
    drawPoly([[92, 27], [119, 27], [119, 33], [92, 33]], metalGrad(27, 33));
    drawPoly([[82, 40], [94, 54], [90, 55], [78, 40]], '#334155');
  } else if (gunId === 'gun_minigun') {
    drawPoly([[24, 24], [58, 24], [58, 48], [24, 48]], metalGrad(24, 48));
    drawPoly([[30, 14], [52, 14], [54, 24], [49, 24], [47, 18], [35, 18], [33, 24], [28, 24]], '#475569');
    for (let y = 26; y <= 44; y += 6) {
      drawPoly([[58, y], [118, y], [118, y + 3.5], [58, y + 3.5]], chromeGrad(y, y + 4));
    }
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(76, 24, 6, 25);
    ctx.fillRect(104, 24, 6, 25);
  } else if (gunId === 'gun_rpg') {
    // Flared exhaust + tube + wooden heatshield + conical green warhead
    drawPoly([[8, 26], [22, 31], [84, 31], [84, 39], [22, 39], [8, 44]], metalGrad(26, 44));
    drawPoly([[34, 29], [66, 29], [66, 41], [34, 41]], woodGrad(29, 41));
    drawPoly([[84, 32], [96, 24], [104, 24], [122, 35], [104, 46], [96, 46], [84, 38]], oliveGrad(24, 46));
    drawPoly([[54, 40], [62, 40], [58, 56], [50, 56]], woodGrad(40, 56));
  } else {
    // Gauss Railgun
    drawPoly([[10, 26], [68, 24], [74, 39], [14, 44], [10, 44]], metalGrad(24, 44));
    drawPoly([[40, 39], [48, 39], [43, 56], [35, 56]], '#1E293B');
    drawPoly([[68, 24], [118, 25], [118, 30], [68, 30]], chromeGrad(24, 30));
    drawPoly([[68, 34], [118, 34], [118, 39], [68, 39]], chromeGrad(34, 39));
    ctx.fillStyle = '#38BDF8';
    ctx.fillRect(68, 30.5, 48, 3);
    drawPoly([[44, 15], [70, 15], [70, 24], [44, 24]], '#334155');
  }

  const url = c.toDataURL('image/png');
  gunPreviewCache.set(gunId, url);
  return url;
}
