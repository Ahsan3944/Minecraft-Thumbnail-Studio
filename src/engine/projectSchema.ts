import type { StudioProjectFile } from '../types/studio';

export const CURRENT_PROJECT_SCHEMA_VERSION = 1;
export const STUDIO_APP_VERSION = '1.0.0';

export interface ProjectValidationResult {
  valid: boolean;
  migrated: boolean;
  warnings: string[];
  errors: string[];
  project?: StudioProjectFile;
}

/**
 * Serializes a portable `.uoproj` JSON string.
 * All skin PNGs, custom armor textures, cube textures, and imported binary/text models
 * are embedded as self-contained data URLs so projects move cleanly across computers.
 */
export function serializeProject(project: StudioProjectFile): string {
  const payload: StudioProjectFile = {
    ...project,
    format: 'uoproj',
    schemaVersion: CURRENT_PROJECT_SCHEMA_VERSION,
    appVersion: STUDIO_APP_VERSION,
    savedAt: new Date().toISOString(),
  };
  return JSON.stringify(payload, null, 2);
}

/**
 * Parses, validates, and migrates a `.uoproj` project file.
 */
export function parseAndValidateProject(rawText: string): ProjectValidationResult {
  const warnings: string[] = [];
  const errors: string[] = [];

  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(rawText);
  } catch (err) {
    return {
      valid: false,
      migrated: false,
      warnings,
      errors: [
        `Corrupted project file: ${err instanceof Error ? err.message : String(err)}`,
      ],
    };
  }

  if (parsed.format !== 'uoproj') {
    errors.push('Invalid project header: expected format "uoproj".');
  }

  const version = Number(parsed.schemaVersion ?? 0);
  let migrated = false;
  if (version < CURRENT_PROJECT_SCHEMA_VERSION) {
    migrated = true;
    warnings.push(
      `Migrated project from schema v${version} to v${CURRENT_PROJECT_SCHEMA_VERSION}.`
    );
  } else if (version > CURRENT_PROJECT_SCHEMA_VERSION) {
    warnings.push(
      `Project was created by a newer schema (v${version}); attempting best-effort load.`
    );
  }

  if (!Array.isArray(parsed.characters)) {
    errors.push('Missing required "characters" collection.');
  }

  if (errors.length > 0) {
    return { valid: false, migrated, warnings, errors };
  }

  const skins = Array.isArray(parsed.skins) ? (parsed.skins as StudioProjectFile['skins']) : [];
  const skinIds = new Set(skins.map((s) => s.id));
  const characters = parsed.characters as StudioProjectFile['characters'];

  characters.forEach((ch) => {
    if (ch.skinId && !skinIds.has(ch.skinId) && !ch.skinId.startsWith('builtin-skin-')) {
      warnings.push(
        `Character "${ch.name}" references skin "${ch.skinId}" which was not embedded; fallback skin will be used until relinked.`
      );
    }
  });

  const project: StudioProjectFile = {
    format: 'uoproj',
    schemaVersion: CURRENT_PROJECT_SCHEMA_VERSION,
    appVersion: String(parsed.appVersion ?? STUDIO_APP_VERSION),
    name: String(parsed.name ?? 'Untitled Project'),
    savedAt: String(parsed.savedAt ?? new Date().toISOString()),
    characters,
    attachments: Array.isArray(parsed.attachments)
      ? (parsed.attachments as StudioProjectFile['attachments'])
      : [],
    customCubes: Array.isArray(parsed.customCubes)
      ? (parsed.customCubes as StudioProjectFile['customCubes'])
      : [],
    customGroups: Array.isArray(parsed.customGroups)
      ? (parsed.customGroups as StudioProjectFile['customGroups'])
      : [],
    importedModels: Array.isArray(parsed.importedModels)
      ? (parsed.importedModels as StudioProjectFile['importedModels'])
      : [],
    skins,
    customPoses: Array.isArray(parsed.customPoses)
      ? (parsed.customPoses as StudioProjectFile['customPoses'])
      : [],
    animations: Array.isArray(parsed.animations)
      ? (parsed.animations as StudioProjectFile['animations'])
      : [],
    equipmentPresets: Array.isArray(parsed.equipmentPresets)
      ? (parsed.equipmentPresets as StudioProjectFile['equipmentPresets'])
      : [],
    attachmentPresets: Array.isArray(parsed.attachmentPresets)
      ? (parsed.attachmentPresets as StudioProjectFile['attachmentPresets'])
      : [],
    settings: {
      showGrid: Boolean((parsed.settings as Record<string, unknown> | undefined)?.showGrid ?? true),
      showAxes: Boolean((parsed.settings as Record<string, unknown> | undefined)?.showAxes ?? true),
      transparentBackground: Boolean(
        (parsed.settings as Record<string, unknown> | undefined)?.transparentBackground ?? false
      ),
      cameraProjection:
        (parsed.settings as Record<string, unknown> | undefined)?.cameraProjection === 'orthographic'
          ? 'orthographic'
          : 'perspective',
    },
  };

  return {
    valid: true,
    migrated,
    warnings,
    errors,
    project,
  };
}
