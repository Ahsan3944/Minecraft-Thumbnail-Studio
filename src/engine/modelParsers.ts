import type {
  CubeFaceName,
  FaceUV,
  ImportValidationIssue,
  ImportValidationReport,
  ModelCube,
  ModelGroup,
  Vec3,
} from '../types/studio';

const ALL_FACES: CubeFaceName[] = ['north', 'south', 'east', 'west', 'up', 'down'];

export function createDefaultFaces(w = 16, h = 16): Record<CubeFaceName, FaceUV> {
  const face = (): FaceUV => ({
    uv: [0, 0, w, h],
    rotation: 0,
    visible: true,
  });
  return {
    north: face(),
    south: face(),
    east: face(),
    west: face(),
    up: face(),
    down: face(),
  };
}

export function createDefaultEnchantment() {
  return {
    enabled: false,
    intensity: 0.75,
    speed: 1.0,
    vanillaStyle: true,
    customColor: '#A855F7',
  };
}

function makeId(prefix: string, idx: number): string {
  return `${prefix}-${Date.now().toString(36)}-${idx}-${Math.random().toString(36).slice(2, 6)}`;
}

function toVec3(arr: unknown, fallback: Vec3 = [0, 0, 0]): Vec3 {
  if (Array.isArray(arr) && arr.length >= 3) {
    const x = Number(arr[0]);
    const y = Number(arr[1]);
    const z = Number(arr[2]);
    if (Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z)) {
      return [x, y, z];
    }
  }
  return [...fallback];
}

function clampRotation(deg: unknown): 0 | 90 | 180 | 270 {
  const n = ((Number(deg) || 0) % 360 + 360) % 360;
  if (n === 90 || n === 180 || n === 270) return n;
  return 0;
}

export interface ParsedModelResult {
  name: string;
  cubes: ModelCube[];
  groups: ModelGroup[];
  textures: Record<string, string>;
  validation: ImportValidationReport;
}

/**
 * Parses a Blockbench `.bbmodel` JSON file (format versions 3.x, 4.x, 5.x+).
 * Supports: cubes, groups/outliner hierarchy, box_uv and per-face UVs,
 * embedded base64 textures, pivots, rotations, and strict validation reporting.
 */
export function parseBBModel(rawText: string, fileName = 'model.bbmodel'): ParsedModelResult {
  const issues: ImportValidationIssue[] = [];
  const missingTextures: string[] = [];
  const unsupportedProperties: string[] = [];
  let invalidUVs = 0;

  let data: Record<string, unknown>;
  try {
    data = JSON.parse(rawText);
  } catch (err) {
    return {
      name: fileName.replace(/\.bbmodel$/i, ''),
      cubes: [],
      groups: [],
      textures: {},
      validation: {
        format: 'bbmodel',
        valid: false,
        elementCount: 0,
        textureCount: 0,
        missingTextures: [],
        missingParents: [],
        invalidUVs: 0,
        unsupportedProperties: [],
        issues: [
          {
            severity: 'error',
            code: 'INVALID_JSON',
            message: `Could not parse .bbmodel JSON: ${err instanceof Error ? err.message : String(err)}`,
          },
        ],
      },
    };
  }

  const meta = (data.meta as Record<string, unknown> | undefined) ?? {};
  const formatVersion = String(meta.format_version ?? data.format_version ?? 'unknown');
  const modelName = String(data.name ?? fileName.replace(/\.bbmodel$/i, ''));

  const majorVer = parseFloat(formatVersion);
  if (!Number.isNaN(majorVer) && majorVer < 3.0) {
    issues.push({
      severity: 'warning',
      code: 'LEGACY_BBMODEL_VERSION',
      message: `Format version ${formatVersion} is older than 3.0; some legacy fields may differ.`,
    });
  }

  const resolution = (data.resolution as { width?: number; height?: number } | undefined) ?? {};
  const texW = Number(resolution.width) || 16;
  const texH = Number(resolution.height) || 16;
  const boxUvMode = Boolean(meta.box_uv);

  // Extract textures
  const textures: Record<string, string> = {};
  const texIndexToKey: Record<number, string> = {};
  const rawTextures = Array.isArray(data.textures) ? (data.textures as Record<string, unknown>[]) : [];

  rawTextures.forEach((tex, idx) => {
    const key = String(tex.id ?? tex.uuid ?? tex.name ?? idx);
    texIndexToKey[idx] = key;
    if (typeof tex.source === 'string' && tex.source.startsWith('data:image/')) {
      textures[key] = tex.source;
    } else if (typeof tex.path === 'string' && tex.path.length > 0) {
      missingTextures.push(tex.path);
      issues.push({
        severity: 'warning',
        code: 'EXTERNAL_TEXTURE_REF',
        message: `Texture "${tex.name ?? key}" references external path "${tex.path}" without embedded base64 data.`,
      });
    } else {
      missingTextures.push(String(tex.name ?? key));
    }
  });

  // Parse outliner hierarchy -> groups & element-to-group mapping
  const groups: ModelGroup[] = [];
  const elementToGroup = new Map<string, string>();
  const rawOutliner = Array.isArray(data.outliner) ? data.outliner : [];

  function walkOutliner(nodes: unknown[], parentGroupId: string | null) {
    nodes.forEach((node, i) => {
      if (typeof node === 'string') {
        if (parentGroupId) {
          elementToGroup.set(node, parentGroupId);
        }
      } else if (node && typeof node === 'object') {
        const g = node as Record<string, unknown>;
        const gid = String(g.uuid ?? makeId('bbgrp', i));
        groups.push({
          id: gid,
          name: String(g.name ?? `Group ${groups.length + 1}`),
          parentId: parentGroupId,
          pivot: toVec3(g.origin, [0, 0, 0]),
          rotation: toVec3(g.rotation, [0, 0, 0]),
          visible: g.visibility !== false,
        });
        if (Array.isArray(g.children)) {
          walkOutliner(g.children, gid);
        }
      }
    });
  }
  walkOutliner(rawOutliner, null);

  // Parse elements (cubes; detect unsupported meshes/locators honestly)
  const rawElements = Array.isArray(data.elements)
    ? (data.elements as Record<string, unknown>[])
    : [];
  const cubes: ModelCube[] = [];

  if (rawElements.length === 0) {
    issues.push({
      severity: 'error',
      code: 'NO_ELEMENTS',
      message: 'No geometric elements found in .bbmodel file.',
    });
  }

  rawElements.forEach((el, idx) => {
    const elType = String(el.type ?? 'cube');
    if (elType !== 'cube') {
      if (!unsupportedProperties.includes(`element.type:${elType}`)) {
        unsupportedProperties.push(`element.type:${elType}`);
      }
      issues.push({
        severity: 'warning',
        code: 'UNSUPPORTED_ELEMENT_TYPE',
        message: `Element "${el.name ?? idx}" has type "${elType}"; only cube elements are editable natively.`,
      });
      return;
    }

    const from = toVec3(el.from, [0, 0, 0]);
    const to = toVec3(el.to, [from[0] + 4, from[1] + 4, from[2] + 4]);
    const size: Vec3 = [
      Math.max(0.01, Math.abs(to[0] - from[0])),
      Math.max(0.01, Math.abs(to[1] - from[1])),
      Math.max(0.01, Math.abs(to[2] - from[2])),
    ];
    const minFrom: Vec3 = [
      Math.min(from[0], to[0]),
      Math.min(from[1], to[1]),
      Math.min(from[2], to[2]),
    ];

    const origin = toVec3(el.origin, [
      minFrom[0] + size[0] / 2,
      minFrom[1] + size[1] / 2,
      minFrom[2] + size[2] / 2,
    ]);
    const rotation = toVec3(el.rotation, [0, 0, 0]);
    const uuid = String(el.uuid ?? makeId('bbcube', idx));

    const faces = createDefaultFaces(texW, texH);
    const rawFaces = el.faces as Record<string, Record<string, unknown>> | undefined;
    let firstTextureUrl: string | undefined;

    if (rawFaces && typeof rawFaces === 'object') {
      for (const faceName of ALL_FACES) {
        const rf = rawFaces[faceName];
        if (!rf) {
          faces[faceName].visible = false;
          continue;
        }
        if (Array.isArray(rf.uv) && rf.uv.length === 4) {
          const uvVals = rf.uv.map(Number);
          if (uvVals.every(Number.isFinite)) {
            faces[faceName].uv = [uvVals[0], uvVals[1], uvVals[2], uvVals[3]];
          } else {
            invalidUVs++;
          }
        } else if (boxUvMode && Array.isArray(el.uv_offset) && el.uv_offset.length >= 2) {
          const [ou, ov] = el.uv_offset.map(Number);
          faces[faceName].uv = [ou, ov, ou + size[0], ov + size[1]];
        }
        faces[faceName].rotation = clampRotation(rf.rotation);
        const texIdx = typeof rf.texture === 'number' ? rf.texture : null;
        if (texIdx !== null && texIndexToKey[texIdx]) {
          const tKey = texIndexToKey[texIdx];
          faces[faceName].textureId = tKey;
          if (!firstTextureUrl && textures[tKey]) {
            firstTextureUrl = textures[tKey];
          }
        }
      }
    }

    if (!firstTextureUrl && Object.keys(textures).length > 0) {
      firstTextureUrl = Object.values(textures)[0];
    }

    cubes.push({
      id: uuid,
      name: String(el.name ?? `Cube ${idx + 1}`),
      groupId: elementToGroup.get(uuid) ?? null,
      from: minFrom,
      size,
      rotation,
      pivot: origin,
      visible: el.visibility !== false,
      locked: Boolean(el.locked),
      color: '#94A3B8',
      textureDataUrl: firstTextureUrl,
      faces,
      enchantment: createDefaultEnchantment(),
    });
  });

  if (Array.isArray(data.animations) && data.animations.length > 0) {
    issues.push({
      severity: 'info',
      code: 'BBMODEL_ANIMATIONS_DETECTED',
      message: `Detected ${data.animations.length} Blockbench animation clip(s) in metadata.`,
    });
  }

  return {
    name: modelName,
    cubes,
    groups,
    textures,
    validation: {
      format: 'bbmodel',
      formatVersion,
      valid: cubes.length > 0 && !issues.some((i) => i.severity === 'error'),
      elementCount: cubes.length,
      textureCount: Object.keys(textures).length,
      missingTextures,
      missingParents: [],
      invalidUVs,
      unsupportedProperties,
      issues,
    },
  };
}

/**
 * Resolves Minecraft Java model `#variable` texture references recursively.
 */
export function resolveJavaTextureRef(
  ref: string | undefined,
  texturesMap: Record<string, string>,
  maxDepth = 8
): string | null {
  if (!ref) return null;
  let current = ref;
  for (let i = 0; i < maxDepth; i++) {
    if (!current.startsWith('#')) return current;
    const key = current.slice(1);
    const next = texturesMap[key];
    if (!next) return null;
    current = next;
  }
  return null;
}

/**
 * Parses a Minecraft Java Edition Block/Item Model JSON (or 1.21.4+ Item Model Definition).
 * Never fakes missing parent geometry with a placeholder cube — reports missing parents honestly.
 */
export function parseJavaModelJson(
  rawText: string,
  fileName = 'model.json',
  availableTextures: Record<string, string> = {},
  parentLookup?: (parentId: string) => Record<string, unknown> | null
): ParsedModelResult {
  const issues: ImportValidationIssue[] = [];
  const missingTextures: string[] = [];
  const missingParents: string[] = [];
  const unsupportedProperties: string[] = [];
  let invalidUVs = 0;

  let data: Record<string, unknown>;
  try {
    data = JSON.parse(rawText);
  } catch (err) {
    return {
      name: fileName.replace(/\.json$/i, ''),
      cubes: [],
      groups: [],
      textures: {},
      validation: {
        format: 'java-json',
        valid: false,
        elementCount: 0,
        textureCount: 0,
        missingTextures: [],
        missingParents: [],
        invalidUVs: 0,
        unsupportedProperties: [],
        issues: [
          {
            severity: 'error',
            code: 'INVALID_JSON',
            message: `Invalid JSON syntax: ${err instanceof Error ? err.message : String(err)}`,
          },
        ],
      },
    };
  }

  // Handle Minecraft Java 1.21.4+ Item Definition schema (`{ "model": { "type": "minecraft:model", "model": "..." } }`)
  if (data.model && typeof data.model === 'object' && !data.elements && !data.parent) {
    const itemDef = data.model as Record<string, unknown>;
    const defType = String(itemDef.type ?? 'unknown');
    issues.push({
      severity: 'info',
      code: 'JAVA_1_21_4_ITEM_DEF',
      message: `Detected Java 1.21.4+ item model definition (type: ${defType}).`,
    });
    if (typeof itemDef.model === 'string') {
      const resolvedParent = parentLookup?.(itemDef.model);
      if (resolvedParent) {
        data = resolvedParent;
      } else {
        missingParents.push(itemDef.model);
        issues.push({
          severity: 'warning',
          code: 'MISSING_ITEM_MODEL_TARGET',
          message: `Item definition points to "${itemDef.model}", which is not loaded in active Resource Packs.`,
        });
      }
    } else if (defType !== 'minecraft:model') {
      unsupportedProperties.push(`item_definition.type:${defType}`);
      issues.push({
        severity: 'warning',
        code: 'CONDITIONAL_ITEM_DEF',
        message: `Conditional/composite item definition "${defType}" requires Resource Pack state evaluation.`,
      });
    }
  }

  // Merge parent chain if present
  const mergedTextures: Record<string, string> = {};
  let rawElements: Record<string, unknown>[] = [];
  const chain: Record<string, unknown>[] = [data];
  let cursor = data;
  let guard = 0;

  while (typeof cursor.parent === 'string' && guard < 10) {
    guard++;
    const parentId = cursor.parent;
    const parentObj = parentLookup?.(parentId) ?? null;
    if (!parentObj) {
      if (parentId !== 'builtin/generated' && parentId !== 'builtin/entity') {
        missingParents.push(parentId);
        issues.push({
          severity: 'warning',
          code: 'MISSING_PARENT_MODEL',
          message: `Parent model "${parentId}" could not be resolved. Import the matching vanilla JAR or Resource Pack to resolve parent geometry.`,
        });
      } else if (parentId === 'builtin/entity') {
        unsupportedProperties.push('parent:builtin/entity');
        issues.push({
          severity: 'warning',
          code: 'BUILTIN_ENTITY_MODEL',
          message: 'Model inherits from "builtin/entity" (hardcoded Java renderer such as chest/shield/trident).',
        });
      }
      break;
    }
    chain.unshift(parentObj);
    cursor = parentObj;
  }

  for (const layer of chain) {
    if (layer.textures && typeof layer.textures === 'object') {
      Object.assign(mergedTextures, layer.textures as Record<string, string>);
    }
    if (Array.isArray(layer.elements)) {
      rawElements = layer.elements as Record<string, unknown>[];
    }
  }

  const resolvedTextureDataUrls: Record<string, string> = {};
  Object.entries(mergedTextures).forEach(([varName, texPath]) => {
    const resolved = resolveJavaTextureRef(texPath, mergedTextures);
    if (!resolved) return;
    const normalized = resolved.replace(/^minecraft:/, '');
    const found =
      availableTextures[resolved] ??
      availableTextures[normalized] ??
      availableTextures[`textures/${normalized}.png`] ??
      availableTextures[`assets/minecraft/textures/${normalized}.png`];
    if (found) {
      resolvedTextureDataUrls[varName] = found;
    } else if (!missingTextures.includes(resolved)) {
      missingTextures.push(resolved);
    }
  });

  const cubes: ModelCube[] = [];
  rawElements.forEach((el, idx) => {
    const from = toVec3(el.from, [0, 0, 0]);
    const to = toVec3(el.to, [16, 16, 16]);
    const minFrom: Vec3 = [
      Math.min(from[0], to[0]),
      Math.min(from[1], to[1]),
      Math.min(from[2], to[2]),
    ];
    const size: Vec3 = [
      Math.max(0.01, Math.abs(to[0] - from[0])),
      Math.max(0.01, Math.abs(to[1] - from[1])),
      Math.max(0.01, Math.abs(to[2] - from[2])),
    ];

    let pivot: Vec3 = [
      minFrom[0] + size[0] / 2,
      minFrom[1] + size[1] / 2,
      minFrom[2] + size[2] / 2,
    ];
    const rotation: Vec3 = [0, 0, 0];

    if (el.rotation && typeof el.rotation === 'object') {
      const rot = el.rotation as Record<string, unknown>;
      pivot = toVec3(rot.origin, pivot);
      const angle = Number(rot.angle) || 0;
      const axis = String(rot.axis ?? 'y');
      if (axis === 'x') rotation[0] = angle;
      else if (axis === 'y') rotation[1] = angle;
      else if (axis === 'z') rotation[2] = angle;
    }

    const faces = createDefaultFaces(16, 16);
    const rawFaces = el.faces as Record<string, Record<string, unknown>> | undefined;
    let firstTexUrl: string | undefined;

    if (rawFaces && typeof rawFaces === 'object') {
      for (const faceName of ALL_FACES) {
        const rf = rawFaces[faceName];
        if (!rf) {
          faces[faceName].visible = false;
          continue;
        }
        if (Array.isArray(rf.uv) && rf.uv.length === 4) {
          const vals = rf.uv.map(Number);
          if (vals.every(Number.isFinite)) {
            faces[faceName].uv = [vals[0], vals[1], vals[2], vals[3]];
          } else {
            invalidUVs++;
          }
        }
        faces[faceName].rotation = clampRotation(rf.rotation);
        if (typeof rf.texture === 'string') {
          const key = rf.texture.startsWith('#') ? rf.texture.slice(1) : rf.texture;
          faces[faceName].textureId = key;
          if (!firstTexUrl && resolvedTextureDataUrls[key]) {
            firstTexUrl = resolvedTextureDataUrls[key];
          }
        }
      }
    }

    cubes.push({
      id: makeId('javacube', idx),
      name: String(el.name ?? `Element ${idx + 1}`),
      groupId: null,
      from: minFrom,
      size,
      rotation,
      pivot,
      visible: true,
      locked: false,
      color: '#64748B',
      textureDataUrl: firstTexUrl ?? Object.values(resolvedTextureDataUrls)[0],
      faces,
      enchantment: createDefaultEnchantment(),
    });
  });

  if (cubes.length === 0 && missingParents.length === 0 && unsupportedProperties.length === 0) {
    issues.push({
      severity: 'error',
      code: 'EMPTY_JAVA_MODEL',
      message: 'Java model JSON contains no elements array and no resolvable parent elements.',
    });
  }

  return {
    name: fileName.replace(/\.json$/i, ''),
    cubes,
    groups: [],
    textures: resolvedTextureDataUrls,
    validation: {
      format: 'java-json',
      formatVersion: 'Java Block/Item Model',
      valid: cubes.length > 0,
      elementCount: cubes.length,
      textureCount: Object.keys(resolvedTextureDataUrls).length,
      missingTextures,
      missingParents,
      invalidUVs,
      unsupportedProperties,
      issues,
    },
  };
}

/**
 * Exports scene cubes & groups to a valid Blockbench `.bbmodel` v4.10 JSON string.
 */
export function exportToBBModelJson(
  modelName: string,
  cubes: ModelCube[],
  groups: ModelGroup[]
): string {
  const textureEntries: Array<{
    id: string;
    name: string;
    source: string;
    width: number;
    height: number;
  }> = [];
  const texUrlToIndex = new Map<string, number>();

  cubes.forEach((c, idx) => {
    if (c.textureDataUrl && !texUrlToIndex.has(c.textureDataUrl)) {
      const texIdx = textureEntries.length;
      texUrlToIndex.set(c.textureDataUrl, texIdx);
      textureEntries.push({
        id: String(texIdx),
        name: `texture_${idx}.png`,
        source: c.textureDataUrl,
        width: 16,
        height: 16,
      });
    }
  });

  const elements = cubes.map((c) => {
    const texIdx = c.textureDataUrl ? (texUrlToIndex.get(c.textureDataUrl) ?? null) : null;
    const facesOut: Record<string, unknown> = {};
    for (const faceName of ALL_FACES) {
      const f = c.faces[faceName];
      if (!f.visible) continue;
      facesOut[faceName] = {
        uv: f.uv,
        rotation: f.rotation,
        texture: texIdx,
      };
    }
    return {
      name: c.name,
      uuid: c.id,
      type: 'cube',
      from: c.from,
      to: [c.from[0] + c.size[0], c.from[1] + c.size[1], c.from[2] + c.size[2]],
      origin: c.pivot,
      rotation: c.rotation,
      visibility: c.visible,
      locked: c.locked,
      faces: facesOut,
    };
  });

  const buildOutliner = (parentId: string | null): unknown[] => {
    const out: unknown[] = [];
    groups
      .filter((g) => g.parentId === parentId)
      .forEach((g) => {
        out.push({
          name: g.name,
          uuid: g.id,
          origin: g.pivot,
          rotation: g.rotation,
          visibility: g.visible,
          children: [
            ...buildOutliner(g.id),
            ...cubes.filter((c) => c.groupId === g.id).map((c) => c.id),
          ],
        });
      });
    if (parentId === null) {
      cubes.filter((c) => c.groupId === null).forEach((c) => out.push(c.id));
    }
    return out;
  };

  const payload = {
    meta: {
      format_version: '4.10',
      model_format: 'free',
      box_uv: false,
    },
    name: modelName,
    resolution: { width: 16, height: 16 },
    elements,
    outliner: buildOutliner(null),
    textures: textureEntries,
  };

  return JSON.stringify(payload, null, 2);
}

/**
 * Exports editable cubes to Minecraft Java Edition Block/Item Model JSON.
 * Note: Java JSON restricts element rotation to a single axis (-45, -22.5, 0, 22.5, 45).
 * We preserve the dominant rotation axis and document this limitation in the Export Studio.
 */
export function exportToJavaModelJson(modelName: string, cubes: ModelCube[]): string {
  const elements = cubes
    .filter((c) => c.visible)
    .map((c) => {
      const facesOut: Record<string, unknown> = {};
      for (const faceName of ALL_FACES) {
        const f = c.faces[faceName];
        if (!f.visible) continue;
        facesOut[faceName] = {
          uv: f.uv,
          rotation: f.rotation,
          texture: '#0',
        };
      }

      const [rx, ry, rz] = c.rotation;
      const absMax = Math.max(Math.abs(rx), Math.abs(ry), Math.abs(rz));
      let rotationObj: Record<string, unknown> | undefined;
      if (absMax > 0.01) {
        const axis =
          Math.abs(rx) >= Math.abs(ry) && Math.abs(rx) >= Math.abs(rz)
            ? 'x'
            : Math.abs(ry) >= Math.abs(rz)
              ? 'y'
              : 'z';
        const rawAngle = axis === 'x' ? rx : axis === 'y' ? ry : rz;
        // Clamp to Java's [-45, 45] range
        const clamped = Math.max(-45, Math.min(45, rawAngle));
        rotationObj = {
          origin: c.pivot,
          axis,
          angle: Number(clamped.toFixed(2)),
        };
      }

      return {
        name: c.name,
        from: c.from.map((n) => Number(n.toFixed(3))),
        to: [
          Number((c.from[0] + c.size[0]).toFixed(3)),
          Number((c.from[1] + c.size[1]).toFixed(3)),
          Number((c.from[2] + c.size[2]).toFixed(3)),
        ],
        ...(rotationObj ? { rotation: rotationObj } : {}),
        faces: facesOut,
      };
    });

  return JSON.stringify(
    {
      credit: `Exported from UltraOP Minecraft Model Studio (${modelName})`,
      texture_size: [16, 16],
      textures: {
        '0': `ultraop:item/${modelName.toLowerCase().replace(/[^a-z0-9_]/g, '_')}`,
      },
      elements,
    },
    null,
    2
  );
}
