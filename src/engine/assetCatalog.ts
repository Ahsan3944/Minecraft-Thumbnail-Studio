import * as THREE from 'three';
import type {
  AssetCategory,
  AttachmentLocation,
  BlockStateOptions,
  Vec3,
} from '../types/studio';
import {
  buildExtrudedSpriteMesh,
  getBuiltInItemSpriteCanvas,
  spriteCanvasToPreviewDataUrl,
} from './minecraftItemExtruder';
import {
  build3DMinecraftBedGroup,
} from './destroyStageEngine';
import { computeMinecraftBoxUVArray } from './minecraftSkinUV';
import { mojangTextureUrl } from './officialMojangAssets';
import { getOfficialAssetIconUrl, onOfficialIconLoaded } from './officialIconRenderer';
import { GUN_CATALOG_SPECS, build3DVoxelGunMesh } from './minecraftGunModels';

export interface CatalogAssetDef {
  id: string;
  name: string;
  category: AssetCategory;
  subCategory: string;
  defaultLocation: AttachmentLocation;
  defaultPosition: Vec3;
  defaultRotation: Vec3;
  defaultScale: Vec3;
  previewColor: string;
  previewAccent: string;
  supportsBlockState?: 'slab' | 'stairs' | 'log' | 'door';
  defaultEnchanted?: boolean;
  defaultMuzzleFlash?: boolean;
  materialTier?: 'wooden' | 'stone' | 'copper' | 'iron' | 'golden' | 'diamond' | 'netherite' | 'special';
  /** Official Minecraft Java texture key inside textures/item/<key>.png */
  officialItemTextureKey?: string;
  /** Optional 3D in-hand item texture key (e.g. Minecraft 1.21.11 *_spear_in_hand) */
  inHandItemTextureKey?: string;
  shapeType:
    | 'sword'
    | 'axe'
    | 'spear'
    | 'pickaxe'
    | 'shovel'
    | 'hoe'
    | 'bow'
    | 'crossbow'
    | 'trident'
    | 'mace'
    | 'arrow'
    | 'flint_and_steel'
    | 'shears'
    | 'bucket'
    | 'compass'
    | 'torch'
    | 'lantern'
    | 'ingot'
    | 'gem'
    | 'book'
    | 'rod'
    | 'rocket'
    | 'orb'
    | 'food'
    | 'star'
    | 'shield'
    | 'totem'
    | 'pearl'
    | 'potion'
    | 'apple'
    | 'fishing_rod'
    | 'spyglass'
    | 'end_crystal'
    | 'gun_3d'
    | 'head_dragon'
    | 'head_mob'
    | 'block_cube'
    | 'block_chest'
    | 'block_bed'
    | 'block_heavy_core'
    | 'block_beacon'
    | 'block_enchanting_table'
    | 'block_anvil'
    | 'block_dragon_egg'
    | 'block_slab'
    | 'block_stairs'
    | 'block_log'
    | 'block_door'
    | 'block_cross';
  blockKey?: string;
}

export interface OfficialTextureLookup {
  getItemImage?: (itemKey: string) => HTMLImageElement | null;
  getBlockTexture?: (blockTexKey: string, tintHex?: string) => THREE.Texture | null;
  getArmorImage?: (material: string, layer: 1 | 2) => HTMLImageElement | null;
}

const TIER_COLORS: Record<string, { main: string; light: string; dark: string; handle: string }> = {
  wooden: { main: '#A07446', light: '#C29460', dark: '#6B4B2A', handle: '#704F2C' },
  stone: { main: '#8E9298', light: '#B4B8BF', dark: '#54585E', handle: '#704F2C' },
  copper: { main: '#D47B52', light: '#F3A882', dark: '#8E4B2B', handle: '#704F2C' },
  iron: { main: '#D8DDE3', light: '#F8FAFC', dark: '#7E8792', handle: '#704F2C' },
  golden: { main: '#F6CA3D', light: '#FEF08A', dark: '#B47C12', handle: '#704F2C' },
  diamond: { main: '#33E1D4', light: '#99F6EE', dark: '#0D7F7A', handle: '#704F2C' },
  netherite: { main: '#4A4349', light: '#736871', dark: '#241F24', handle: '#593C24' },
};

const TIERS: Array<{ id: keyof typeof TIER_COLORS; label: string }> = [
  { id: 'wooden', label: 'Wooden' },
  { id: 'stone', label: 'Stone' },
  { id: 'copper', label: 'Copper' },
  { id: 'iron', label: 'Iron' },
  { id: 'golden', label: 'Golden' },
  { id: 'diamond', label: 'Diamond' },
  { id: 'netherite', label: 'Netherite' },
];

function buildCatalog(): CatalogAssetDef[] {
  const list: CatalogAssetDef[] = [];

  // Official Minecraft item/handheld scale is 0.85 of 1 block (16px sprite)
  for (const t of TIERS) {
    const col = TIER_COLORS[t.id];
    list.push({
      id: `${t.id}_sword`,
      name: `${t.label} Sword`,
      category: 'weapons',
      subCategory: 'Swords',
      defaultLocation: 'rightHand',
      defaultPosition: [0, 0.04, 0.06],
      defaultRotation: [0, 0, 0],
      defaultScale: [0.85, 0.85, 0.85],
      previewColor: col.main,
      previewAccent: col.dark,
      materialTier: t.id as CatalogAssetDef['materialTier'],
      officialItemTextureKey: `${t.id}_sword`,
      shapeType: 'sword',
    });
  }

  for (const t of TIERS) {
    const col = TIER_COLORS[t.id];
    list.push({
      id: `${t.id}_axe`,
      name: `${t.label} Axe`,
      category: 'weapons',
      subCategory: 'Axes',
      defaultLocation: 'rightHand',
      defaultPosition: [0, -0.02, 0.04],
      defaultRotation: [0, 0, 0],
      defaultScale: [0.85, 0.85, 0.85],
      previewColor: col.main,
      previewAccent: col.handle,
      materialTier: t.id as CatalogAssetDef['materialTier'],
      officialItemTextureKey: `${t.id}_axe`,
      shapeType: 'axe',
    });
  }

  // Official Minecraft 1.21.11 Spears (Wooden, Stone, Copper, Iron, Golden, Diamond, Netherite)
  for (const t of TIERS) {
    const col = TIER_COLORS[t.id];
    list.push({
      id: `${t.id}_spear`,
      name: `${t.label} Spear`,
      category: 'weapons',
      subCategory: 'Spears',
      defaultLocation: 'rightHand',
      defaultPosition: [0, -0.02, 0.04],
      defaultRotation: [24, 0, 0],
      defaultScale: [1.32, 1.32, 1.32],
      previewColor: col.main,
      previewAccent: col.handle,
      materialTier: t.id as CatalogAssetDef['materialTier'],
      officialItemTextureKey: `${t.id}_spear`,
      inHandItemTextureKey: `${t.id}_spear_in_hand`,
      shapeType: 'spear',
    });
  }

  list.push(
    {
      id: 'bow',
      name: 'Bow',
      category: 'weapons',
      subCategory: 'Ranged',
      defaultLocation: 'rightHand',
      defaultPosition: [0, 0, 0.06],
      defaultRotation: [0, 0, 0],
      defaultScale: [0.9, 0.9, 0.9],
      previewColor: '#8B5E34',
      previewAccent: '#E2E8F0',
      materialTier: 'special',
      officialItemTextureKey: 'bow',
      shapeType: 'bow',
    },
    {
      id: 'bow_drawn',
      name: 'Drawn Bow',
      category: 'weapons',
      subCategory: 'Ranged',
      defaultLocation: 'rightHand',
      defaultPosition: [0, 0, 0.06],
      defaultRotation: [0, 0, 0],
      defaultScale: [0.9, 0.9, 0.9],
      previewColor: '#8B5E34',
      previewAccent: '#CBD5E1',
      materialTier: 'special',
      officialItemTextureKey: 'bow_pulling_2',
      shapeType: 'bow',
    },
    {
      id: 'crossbow',
      name: 'Crossbow',
      category: 'weapons',
      subCategory: 'Ranged',
      defaultLocation: 'rightHand',
      defaultPosition: [0, -0.02, 0.06],
      defaultRotation: [0, 0, 0],
      defaultScale: [0.85, 0.85, 0.85],
      previewColor: '#7C5331',
      previewAccent: '#94A3B8',
      materialTier: 'special',
      officialItemTextureKey: 'crossbow_standby',
      shapeType: 'crossbow',
    },
    {
      id: 'crossbow_loaded',
      name: 'Loaded Crossbow',
      category: 'weapons',
      subCategory: 'Ranged',
      defaultLocation: 'rightHand',
      defaultPosition: [0, -0.02, 0.06],
      defaultRotation: [0, 0, 0],
      defaultScale: [0.85, 0.85, 0.85],
      previewColor: '#7C5331',
      previewAccent: '#E2E8F0',
      materialTier: 'special',
      officialItemTextureKey: 'crossbow_arrow',
      shapeType: 'crossbow',
    },
    {
      id: 'crossbow_firework',
      name: 'Firework Crossbow',
      category: 'weapons',
      subCategory: 'Ranged',
      defaultLocation: 'rightHand',
      defaultPosition: [0, -0.02, 0.06],
      defaultRotation: [0, 0, 0],
      defaultScale: [0.85, 0.85, 0.85],
      previewColor: '#DC2626',
      previewAccent: '#F8FAFC',
      materialTier: 'special',
      officialItemTextureKey: 'crossbow_firework',
      shapeType: 'crossbow',
    },
    {
      id: 'trident',
      name: 'Trident',
      category: 'weapons',
      subCategory: 'Special',
      defaultLocation: 'rightHand',
      defaultPosition: [0, -0.02, 0.04],
      defaultRotation: [0, 0, 0],
      defaultScale: [1.05, 1.05, 1.05],
      previewColor: '#2DD4BF',
      previewAccent: '#0F766E',
      materialTier: 'special',
      officialItemTextureKey: 'trident',
      shapeType: 'trident',
    },
    {
      id: 'mace',
      name: 'Mace',
      category: 'weapons',
      subCategory: 'Special',
      defaultLocation: 'rightHand',
      defaultPosition: [0, -0.02, 0.04],
      defaultRotation: [0, 0, 0],
      defaultScale: [0.85, 0.85, 0.85],
      previewColor: '#64748B',
      previewAccent: '#38BDF8',
      materialTier: 'special',
      officialItemTextureKey: 'mace',
      shapeType: 'mace',
    },
    {
      id: 'arrow',
      name: 'Arrow',
      category: 'weapons',
      subCategory: 'Ranged',
      defaultLocation: 'rightHand',
      defaultPosition: [0, -0.01, 0.05],
      defaultRotation: [0, 0, 0],
      defaultScale: [0.75, 0.75, 0.75],
      previewColor: '#CBD5E1',
      previewAccent: '#64748B',
      materialTier: 'special',
      officialItemTextureKey: 'arrow',
      shapeType: 'arrow',
    },
    {
      id: 'spectral_arrow',
      name: 'Spectral Arrow',
      category: 'weapons',
      subCategory: 'Ranged',
      defaultLocation: 'rightHand',
      defaultPosition: [0, -0.01, 0.05],
      defaultRotation: [0, 0, 0],
      defaultScale: [0.75, 0.75, 0.75],
      previewColor: '#FACC15',
      previewAccent: '#B45309',
      materialTier: 'special',
      officialItemTextureKey: 'spectral_arrow',
      shapeType: 'arrow',
    },
    {
      id: 'wind_charge',
      name: 'Wind Charge',
      category: 'weapons',
      subCategory: 'Special',
      defaultLocation: 'rightHand',
      defaultPosition: [0, -0.01, 0.06],
      defaultRotation: [0, 0, 0],
      defaultScale: [0.55, 0.55, 0.55],
      previewColor: '#BAE6FD',
      previewAccent: '#38BDF8',
      materialTier: 'special',
      officialItemTextureKey: 'wind_charge',
      shapeType: 'orb',
    },
    {
      id: 'fire_charge',
      name: 'Fire Charge',
      category: 'weapons',
      subCategory: 'Special',
      defaultLocation: 'rightHand',
      defaultPosition: [0, -0.01, 0.06],
      defaultRotation: [0, 0, 0],
      defaultScale: [0.55, 0.55, 0.55],
      previewColor: '#F97316',
      previewAccent: '#991B1B',
      materialTier: 'special',
      officialItemTextureKey: 'fire_charge',
      shapeType: 'orb',
    },
    {
      id: 'snowball',
      name: 'Snowball',
      category: 'weapons',
      subCategory: 'Ranged',
      defaultLocation: 'rightHand',
      defaultPosition: [0, -0.01, 0.06],
      defaultRotation: [0, 0, 0],
      defaultScale: [0.5, 0.5, 0.5],
      previewColor: '#F1F5F9',
      previewAccent: '#94A3B8',
      materialTier: 'special',
      officialItemTextureKey: 'snowball',
      shapeType: 'orb',
    }
  );

  for (const t of TIERS) {
    const col = TIER_COLORS[t.id];
    list.push(
      {
        id: `${t.id}_pickaxe`,
        name: `${t.label} Pickaxe`,
        category: 'tools',
        subCategory: 'Pickaxes',
        defaultLocation: 'rightHand',
        defaultPosition: [0, -0.02, 0.04],
        defaultRotation: [0, 0, 0],
        defaultScale: [0.85, 0.85, 0.85],
        previewColor: col.main,
        previewAccent: col.handle,
        materialTier: t.id as CatalogAssetDef['materialTier'],
        officialItemTextureKey: `${t.id}_pickaxe`,
        shapeType: 'pickaxe',
      },
      {
        id: `${t.id}_shovel`,
        name: `${t.label} Shovel`,
        category: 'tools',
        subCategory: 'Shovels',
        defaultLocation: 'rightHand',
        defaultPosition: [0, -0.02, 0.04],
        defaultRotation: [0, 0, 0],
        defaultScale: [0.85, 0.85, 0.85],
        previewColor: col.main,
        previewAccent: col.handle,
        materialTier: t.id as CatalogAssetDef['materialTier'],
        officialItemTextureKey: `${t.id}_shovel`,
        shapeType: 'shovel',
      },
      {
        id: `${t.id}_hoe`,
        name: `${t.label} Hoe`,
        category: 'tools',
        subCategory: 'Hoes',
        defaultLocation: 'rightHand',
        defaultPosition: [0, -0.02, 0.04],
        defaultRotation: [0, 0, 0],
        defaultScale: [0.85, 0.85, 0.85],
        previewColor: col.main,
        previewAccent: col.handle,
        materialTier: t.id as CatalogAssetDef['materialTier'],
        officialItemTextureKey: `${t.id}_hoe`,
        shapeType: 'hoe',
      }
    );
  }

  list.push(
    {
      id: 'flint_and_steel',
      name: 'Flint & Steel',
      category: 'tools',
      subCategory: 'Utility',
      defaultLocation: 'rightHand',
      defaultPosition: [0, -0.01, 0.05],
      defaultRotation: [0, 0, 0],
      defaultScale: [0.65, 0.65, 0.65],
      previewColor: '#94A3B8',
      previewAccent: '#1E293B',
      officialItemTextureKey: 'flint_and_steel',
      shapeType: 'flint_and_steel',
    },
    {
      id: 'shears',
      name: 'Shears',
      category: 'tools',
      subCategory: 'Utility',
      defaultLocation: 'rightHand',
      defaultPosition: [0, -0.01, 0.05],
      defaultRotation: [0, 0, 0],
      defaultScale: [0.65, 0.65, 0.65],
      previewColor: '#CBD5E1',
      previewAccent: '#EF4444',
      officialItemTextureKey: 'shears',
      shapeType: 'shears',
    },
    {
      id: 'brush',
      name: 'Brush',
      category: 'tools',
      subCategory: 'Utility',
      defaultLocation: 'rightHand',
      defaultPosition: [0, -0.01, 0.05],
      defaultRotation: [0, 0, 0],
      defaultScale: [0.75, 0.75, 0.75],
      previewColor: '#C26A3E',
      previewAccent: '#E2E8F0',
      officialItemTextureKey: 'brush',
      shapeType: 'shovel',
    },
    {
      id: 'fishing_rod',
      name: 'Fishing Rod',
      category: 'tools',
      subCategory: 'Utility',
      defaultLocation: 'rightHand',
      defaultPosition: [0, -0.02, 0.04],
      defaultRotation: [0, 0, 0],
      defaultScale: [0.85, 0.85, 0.85],
      previewColor: '#8B5E34',
      previewAccent: '#E2E8F0',
      officialItemTextureKey: 'fishing_rod',
      shapeType: 'fishing_rod',
    },
    {
      id: 'spyglass',
      name: 'Spyglass',
      category: 'tools',
      subCategory: 'Utility',
      defaultLocation: 'rightHand',
      defaultPosition: [0, -0.02, 0.05],
      defaultRotation: [0, 0, 0],
      defaultScale: [0.7, 0.7, 0.7],
      previewColor: '#C26A3E',
      previewAccent: '#A855F7',
      officialItemTextureKey: 'spyglass',
      shapeType: 'spyglass',
    },
    {
      id: 'compass',
      name: 'Compass',
      category: 'tools',
      subCategory: 'Navigation',
      defaultLocation: 'rightHand',
      defaultPosition: [0, -0.01, 0.05],
      defaultRotation: [0, 0, 0],
      defaultScale: [0.55, 0.55, 0.55],
      previewColor: '#EF4444',
      previewAccent: '#334155',
      officialItemTextureKey: 'compass',
      shapeType: 'compass',
    },
    {
      id: 'clock',
      name: 'Clock',
      category: 'tools',
      subCategory: 'Navigation',
      defaultLocation: 'rightHand',
      defaultPosition: [0, -0.01, 0.05],
      defaultRotation: [0, 0, 0],
      defaultScale: [0.55, 0.55, 0.55],
      previewColor: '#FACC15',
      previewAccent: '#1D4ED8',
      officialItemTextureKey: 'clock',
      shapeType: 'compass',
    },
    {
      id: 'water_bucket',
      name: 'Water Bucket',
      category: 'tools',
      subCategory: 'Buckets',
      defaultLocation: 'rightHand',
      defaultPosition: [0, -0.01, 0.05],
      defaultRotation: [0, 0, 0],
      defaultScale: [0.58, 0.58, 0.58],
      previewColor: '#2563EB',
      previewAccent: '#94A3B8',
      officialItemTextureKey: 'water_bucket',
      shapeType: 'bucket',
    },
    {
      id: 'lava_bucket',
      name: 'Lava Bucket',
      category: 'tools',
      subCategory: 'Buckets',
      defaultLocation: 'rightHand',
      defaultPosition: [0, -0.01, 0.05],
      defaultRotation: [0, 0, 0],
      defaultScale: [0.58, 0.58, 0.58],
      previewColor: '#F97316',
      previewAccent: '#94A3B8',
      officialItemTextureKey: 'lava_bucket',
      shapeType: 'bucket',
    },
    {
      id: 'milk_bucket',
      name: 'Milk Bucket',
      category: 'tools',
      subCategory: 'Buckets',
      defaultLocation: 'rightHand',
      defaultPosition: [0, -0.01, 0.05],
      defaultRotation: [0, 0, 0],
      defaultScale: [0.58, 0.58, 0.58],
      previewColor: '#F8FAFC',
      previewAccent: '#94A3B8',
      officialItemTextureKey: 'milk_bucket',
      shapeType: 'bucket',
    },
    {
      id: 'bucket',
      name: 'Empty Bucket',
      category: 'tools',
      subCategory: 'Buckets',
      defaultLocation: 'rightHand',
      defaultPosition: [0, -0.01, 0.05],
      defaultRotation: [0, 0, 0],
      defaultScale: [0.58, 0.58, 0.58],
      previewColor: '#475569',
      previewAccent: '#94A3B8',
      officialItemTextureKey: 'bucket',
      shapeType: 'bucket',
    },
    {
      id: 'lead',
      name: 'Lead',
      category: 'tools',
      subCategory: 'Utility',
      defaultLocation: 'rightHand',
      defaultPosition: [0, -0.01, 0.05],
      defaultRotation: [0, 0, 0],
      defaultScale: [0.6, 0.6, 0.6],
      previewColor: '#B48858',
      previewAccent: '#6B4B2A',
      officialItemTextureKey: 'lead',
      shapeType: 'fishing_rod',
    },
    {
      id: 'goat_horn',
      name: 'Goat Horn',
      category: 'tools',
      subCategory: 'Utility',
      defaultLocation: 'rightHand',
      defaultPosition: [0, -0.01, 0.05],
      defaultRotation: [0, 0, 0],
      defaultScale: [0.62, 0.62, 0.62],
      previewColor: '#CBD5E1',
      previewAccent: '#64748B',
      officialItemTextureKey: 'goat_horn',
      shapeType: 'rod',
    },
    {
      id: 'recovery_compass',
      name: 'Recovery Compass',
      category: 'tools',
      subCategory: 'Navigation',
      defaultLocation: 'rightHand',
      defaultPosition: [0, -0.01, 0.05],
      defaultRotation: [0, 0, 0],
      defaultScale: [0.55, 0.55, 0.55],
      previewColor: '#0D9488',
      previewAccent: '#134E4A',
      officialItemTextureKey: 'recovery_compass',
      shapeType: 'compass',
    },
    {
      id: 'bundle',
      name: 'Bundle',
      category: 'tools',
      subCategory: 'Utility',
      defaultLocation: 'rightHand',
      defaultPosition: [0, -0.01, 0.05],
      defaultRotation: [0, 0, 0],
      defaultScale: [0.56, 0.56, 0.56],
      previewColor: '#B4693E',
      previewAccent: '#7C4526',
      officialItemTextureKey: 'bundle',
      shapeType: 'bucket',
    },
    {
      id: 'saddle',
      name: 'Saddle',
      category: 'tools',
      subCategory: 'Transport',
      defaultLocation: 'rightHand',
      defaultPosition: [0, -0.01, 0.05],
      defaultRotation: [0, 0, 0],
      defaultScale: [0.58, 0.58, 0.58],
      previewColor: '#9A4D2A',
      previewAccent: '#5C2C16',
      officialItemTextureKey: 'saddle',
      shapeType: 'food',
    },
    {
      id: 'minecart',
      name: 'Minecart',
      category: 'tools',
      subCategory: 'Transport',
      defaultLocation: 'rightHand',
      defaultPosition: [0, -0.01, 0.05],
      defaultRotation: [0, 0, 0],
      defaultScale: [0.6, 0.6, 0.6],
      previewColor: '#94A3B8',
      previewAccent: '#475569',
      officialItemTextureKey: 'minecart',
      shapeType: 'bucket',
    },
    {
      id: 'tnt_minecart',
      name: 'TNT Minecart',
      category: 'tools',
      subCategory: 'Transport',
      defaultLocation: 'rightHand',
      defaultPosition: [0, -0.01, 0.05],
      defaultRotation: [0, 0, 0],
      defaultScale: [0.6, 0.6, 0.6],
      previewColor: '#DC2626',
      previewAccent: '#94A3B8',
      officialItemTextureKey: 'tnt_minecart',
      shapeType: 'bucket',
    },
    {
      id: 'oak_boat',
      name: 'Oak Boat',
      category: 'tools',
      subCategory: 'Transport',
      defaultLocation: 'rightHand',
      defaultPosition: [0, -0.01, 0.05],
      defaultRotation: [0, 0, 0],
      defaultScale: [0.6, 0.6, 0.6],
      previewColor: '#A88751',
      previewAccent: '#7D6237',
      officialItemTextureKey: 'oak_boat',
      shapeType: 'bucket',
    },
    {
      id: 'shield',
      name: 'Shield',
      category: 'items',
      subCategory: 'Defense',
      defaultLocation: 'leftHand',
      defaultPosition: [0.06, -0.02, 0.08],
      defaultRotation: [0, 90, 0],
      defaultScale: [0.85, 0.85, 0.85],
      previewColor: '#8B6239',
      previewAccent: '#94A3B8',
      shapeType: 'shield',
    },
    {
      id: 'totem_of_undying',
      name: 'Totem of Undying',
      category: 'items',
      subCategory: 'Artifacts',
      defaultLocation: 'leftHand',
      defaultPosition: [0, -0.01, 0.06],
      defaultRotation: [0, 0, 0],
      defaultScale: [0.55, 0.55, 0.55],
      previewColor: '#FACC15',
      previewAccent: '#10B981',
      officialItemTextureKey: 'totem_of_undying',
      shapeType: 'totem',
    },
    {
      id: 'ender_pearl',
      name: 'Ender Pearl',
      category: 'items',
      subCategory: 'Utility',
      defaultLocation: 'rightHand',
      defaultPosition: [0, -0.01, 0.06],
      defaultRotation: [0, 0, 0],
      defaultScale: [0.55, 0.55, 0.55],
      previewColor: '#14B8A6',
      previewAccent: '#0F766E',
      officialItemTextureKey: 'ender_pearl',
      shapeType: 'pearl',
    },
    {
      id: 'ender_eye',
      name: 'Eye of Ender',
      category: 'items',
      subCategory: 'Utility',
      defaultLocation: 'rightHand',
      defaultPosition: [0, -0.01, 0.06],
      defaultRotation: [0, 0, 0],
      defaultScale: [0.55, 0.55, 0.55],
      previewColor: '#22C55E',
      previewAccent: '#064E3B',
      officialItemTextureKey: 'ender_eye',
      shapeType: 'pearl',
    },
    {
      id: 'potion',
      name: 'Healing Potion',
      category: 'items',
      subCategory: 'Consumables',
      defaultLocation: 'rightHand',
      defaultPosition: [0, -0.01, 0.06],
      defaultRotation: [0, 0, 0],
      defaultScale: [0.55, 0.55, 0.55],
      previewColor: '#EF4444',
      previewAccent: '#BAE6FD',
      officialItemTextureKey: 'potion',
      shapeType: 'potion',
    },
    {
      id: 'experience_bottle',
      name: 'Bottle o\' Enchanting',
      category: 'items',
      subCategory: 'Consumables',
      defaultLocation: 'rightHand',
      defaultPosition: [0, -0.01, 0.06],
      defaultRotation: [0, 0, 0],
      defaultScale: [0.55, 0.55, 0.55],
      previewColor: '#84CC16',
      previewAccent: '#FEF08A',
      defaultEnchanted: true,
      officialItemTextureKey: 'experience_bottle',
      shapeType: 'potion',
    },
    {
      id: 'golden_apple',
      name: 'Golden Apple',
      category: 'items',
      subCategory: 'Food',
      defaultLocation: 'rightHand',
      defaultPosition: [0, -0.01, 0.06],
      defaultRotation: [0, 0, 0],
      defaultScale: [0.55, 0.55, 0.55],
      previewColor: '#F59E0B',
      previewAccent: '#FEF08A',
      officialItemTextureKey: 'golden_apple',
      shapeType: 'apple',
    },
    {
      id: 'enchanted_golden_apple',
      name: 'Enchanted Golden Apple',
      category: 'items',
      subCategory: 'Food',
      defaultLocation: 'rightHand',
      defaultPosition: [0, -0.01, 0.06],
      defaultRotation: [0, 0, 0],
      defaultScale: [0.55, 0.55, 0.55],
      previewColor: '#F59E0B',
      previewAccent: '#C084FC',
      defaultEnchanted: true,
      officialItemTextureKey: 'golden_apple',
      shapeType: 'apple',
    },
    {
      id: 'cooked_beef',
      name: 'Steak',
      category: 'items',
      subCategory: 'Food',
      defaultLocation: 'rightHand',
      defaultPosition: [0, -0.01, 0.06],
      defaultRotation: [0, 0, 0],
      defaultScale: [0.55, 0.55, 0.55],
      previewColor: '#8B4527',
      previewAccent: '#5C2B16',
      officialItemTextureKey: 'cooked_beef',
      shapeType: 'food',
    },
    {
      id: 'golden_carrot',
      name: 'Golden Carrot',
      category: 'items',
      subCategory: 'Food',
      defaultLocation: 'rightHand',
      defaultPosition: [0, -0.01, 0.06],
      defaultRotation: [0, 0, 0],
      defaultScale: [0.55, 0.55, 0.55],
      previewColor: '#F59E0B',
      previewAccent: '#16A34A',
      officialItemTextureKey: 'golden_carrot',
      shapeType: 'rod',
    },
    {
      id: 'end_crystal',
      name: 'End Crystal',
      category: 'items',
      subCategory: 'Artifacts',
      defaultLocation: 'rightHand',
      defaultPosition: [0, 0.02, 0.15],
      defaultRotation: [0, 25, 0],
      defaultScale: [0.46, 0.46, 0.46],
      previewColor: '#E879F9',
      previewAccent: '#A21CAF',
      defaultEnchanted: false,
      officialItemTextureKey: 'end_crystal',
      shapeType: 'end_crystal',
    },
    {
      id: 'nether_star',
      name: 'Nether Star',
      category: 'items',
      subCategory: 'Artifacts',
      defaultLocation: 'rightHand',
      defaultPosition: [0, -0.04, 0.13],
      defaultRotation: [12, 0, 0],
      defaultScale: [0.55, 0.55, 0.55],
      previewColor: '#E0F2FE',
      previewAccent: '#6366F1',
      defaultEnchanted: true,
      officialItemTextureKey: 'nether_star',
      shapeType: 'star',
    },
    {
      id: 'firework_rocket',
      name: 'Firework Rocket',
      category: 'items',
      subCategory: 'Utility',
      defaultLocation: 'rightHand',
      defaultPosition: [0, -0.01, 0.06],
      defaultRotation: [0, 0, 0],
      defaultScale: [0.65, 0.65, 0.65],
      previewColor: '#DC2626',
      previewAccent: '#F8FAFC',
      officialItemTextureKey: 'firework_rocket',
      shapeType: 'rocket',
    },
    {
      id: 'enchanted_book',
      name: 'Enchanted Book',
      category: 'items',
      subCategory: 'Artifacts',
      defaultLocation: 'rightHand',
      defaultPosition: [0, -0.01, 0.06],
      defaultRotation: [0, 0, 0],
      defaultScale: [0.58, 0.58, 0.58],
      previewColor: '#9A3412',
      previewAccent: '#EF4444',
      defaultEnchanted: true,
      officialItemTextureKey: 'enchanted_book',
      shapeType: 'book',
    },
    {
      id: 'torch',
      name: 'Torch',
      category: 'items',
      subCategory: 'Lighting',
      defaultLocation: 'leftHand',
      defaultPosition: [0, -0.01, 0.06],
      defaultRotation: [0, 0, 0],
      defaultScale: [0.7, 0.7, 0.7],
      previewColor: '#FACC15',
      previewAccent: '#F97316',
      officialItemTextureKey: 'torch',
      shapeType: 'torch',
    },
    {
      id: 'soul_torch',
      name: 'Soul Torch',
      category: 'items',
      subCategory: 'Lighting',
      defaultLocation: 'leftHand',
      defaultPosition: [0, -0.01, 0.06],
      defaultRotation: [0, 0, 0],
      defaultScale: [0.7, 0.7, 0.7],
      previewColor: '#22D3EE',
      previewAccent: '#0284C7',
      officialItemTextureKey: 'soul_torch',
      shapeType: 'torch',
    },
    {
      id: 'lantern',
      name: 'Lantern',
      category: 'items',
      subCategory: 'Lighting',
      defaultLocation: 'leftHand',
      defaultPosition: [0, -0.01, 0.06],
      defaultRotation: [0, 0, 0],
      defaultScale: [0.6, 0.6, 0.6],
      previewColor: '#F59E0B',
      previewAccent: '#475569',
      officialItemTextureKey: 'lantern',
      shapeType: 'lantern',
    },
    {
      id: 'diamond',
      name: 'Diamond',
      category: 'items',
      subCategory: 'Materials',
      defaultLocation: 'rightHand',
      defaultPosition: [0, -0.01, 0.06],
      defaultRotation: [0, 0, 0],
      defaultScale: [0.55, 0.55, 0.55],
      previewColor: '#33E1D4',
      previewAccent: '#0D7F7A',
      officialItemTextureKey: 'diamond',
      shapeType: 'gem',
    },
    {
      id: 'emerald',
      name: 'Emerald',
      category: 'items',
      subCategory: 'Materials',
      defaultLocation: 'rightHand',
      defaultPosition: [0, -0.01, 0.06],
      defaultRotation: [0, 0, 0],
      defaultScale: [0.55, 0.55, 0.55],
      previewColor: '#10B981',
      previewAccent: '#065F46',
      officialItemTextureKey: 'emerald',
      shapeType: 'gem',
    },
    {
      id: 'netherite_ingot',
      name: 'Netherite Ingot',
      category: 'items',
      subCategory: 'Materials',
      defaultLocation: 'rightHand',
      defaultPosition: [0, -0.01, 0.06],
      defaultRotation: [0, 0, 0],
      defaultScale: [0.55, 0.55, 0.55],
      previewColor: '#4A4349',
      previewAccent: '#241F24',
      officialItemTextureKey: 'netherite_ingot',
      shapeType: 'ingot',
    },
    {
      id: 'gold_ingot',
      name: 'Gold Ingot',
      category: 'items',
      subCategory: 'Materials',
      defaultLocation: 'rightHand',
      defaultPosition: [0, -0.01, 0.06],
      defaultRotation: [0, 0, 0],
      defaultScale: [0.55, 0.55, 0.55],
      previewColor: '#F6CA3D',
      previewAccent: '#B47C12',
      officialItemTextureKey: 'gold_ingot',
      shapeType: 'ingot',
    },
    {
      id: 'iron_ingot',
      name: 'Iron Ingot',
      category: 'items',
      subCategory: 'Materials',
      defaultLocation: 'rightHand',
      defaultPosition: [0, -0.01, 0.06],
      defaultRotation: [0, 0, 0],
      defaultScale: [0.55, 0.55, 0.55],
      previewColor: '#D8DDE3',
      previewAccent: '#7E8792',
      officialItemTextureKey: 'iron_ingot',
      shapeType: 'ingot',
    },
    {
      id: 'blaze_rod',
      name: 'Blaze Rod',
      category: 'items',
      subCategory: 'Materials',
      defaultLocation: 'rightHand',
      defaultPosition: [0, -0.04, 0.02],
      defaultRotation: [18, 0, 0],
      defaultScale: [0.85, 0.85, 0.85],
      previewColor: '#F59E0B',
      previewAccent: '#B45309',
      officialItemTextureKey: 'blaze_rod',
      shapeType: 'rod',
    },
    {
      id: 'breeze_rod',
      name: 'Breeze Rod',
      category: 'items',
      subCategory: 'Materials',
      defaultLocation: 'rightHand',
      defaultPosition: [0, -0.04, 0.02],
      defaultRotation: [18, 0, 0],
      defaultScale: [0.85, 0.85, 0.85],
      previewColor: '#A5B4FC',
      previewAccent: '#6366F1',
      officialItemTextureKey: 'breeze_rod',
      shapeType: 'rod',
    },
    {
      id: 'soul_lantern',
      name: 'Soul Lantern',
      category: 'items',
      subCategory: 'Lighting',
      defaultLocation: 'leftHand',
      defaultPosition: [0, -0.01, 0.06],
      defaultRotation: [0, 0, 0],
      defaultScale: [0.6, 0.6, 0.6],
      previewColor: '#22D3EE',
      previewAccent: '#334155',
      officialItemTextureKey: 'soul_lantern',
      shapeType: 'lantern',
    },
    {
      id: 'elytra',
      name: 'Elytra',
      category: 'items',
      subCategory: 'Artifacts',
      defaultLocation: 'rightHand',
      defaultPosition: [0, -0.01, 0.06],
      defaultRotation: [0, 0, 0],
      defaultScale: [0.62, 0.62, 0.62],
      previewColor: '#94A3B8',
      previewAccent: '#475569',
      officialItemTextureKey: 'elytra',
      shapeType: 'totem',
    },
    {
      id: 'apple',
      name: 'Apple',
      category: 'items',
      subCategory: 'Food',
      defaultLocation: 'rightHand',
      defaultPosition: [0, -0.01, 0.06],
      defaultRotation: [0, 0, 0],
      defaultScale: [0.55, 0.55, 0.55],
      previewColor: '#DC2626',
      previewAccent: '#991B1B',
      officialItemTextureKey: 'apple',
      shapeType: 'apple',
    },
    {
      id: 'bread',
      name: 'Bread',
      category: 'items',
      subCategory: 'Food',
      defaultLocation: 'rightHand',
      defaultPosition: [0, -0.01, 0.06],
      defaultRotation: [0, 0, 0],
      defaultScale: [0.55, 0.55, 0.55],
      previewColor: '#C58B39',
      previewAccent: '#8A5A1B',
      officialItemTextureKey: 'bread',
      shapeType: 'food',
    },
    {
      id: 'cake',
      name: 'Cake',
      category: 'items',
      subCategory: 'Food',
      defaultLocation: 'rightHand',
      defaultPosition: [0, -0.01, 0.06],
      defaultRotation: [0, 0, 0],
      defaultScale: [0.56, 0.56, 0.56],
      previewColor: '#F8FAFC',
      previewAccent: '#EF4444',
      officialItemTextureKey: 'cake',
      shapeType: 'food',
    },
    {
      id: 'cooked_porkchop',
      name: 'Cooked Porkchop',
      category: 'items',
      subCategory: 'Food',
      defaultLocation: 'rightHand',
      defaultPosition: [0, -0.01, 0.06],
      defaultRotation: [0, 0, 0],
      defaultScale: [0.55, 0.55, 0.55],
      previewColor: '#D99E6A',
      previewAccent: '#8A562C',
      officialItemTextureKey: 'cooked_porkchop',
      shapeType: 'food',
    },
    {
      id: 'sweet_berries',
      name: 'Sweet Berries',
      category: 'items',
      subCategory: 'Food',
      defaultLocation: 'rightHand',
      defaultPosition: [0, -0.01, 0.06],
      defaultRotation: [0, 0, 0],
      defaultScale: [0.54, 0.54, 0.54],
      previewColor: '#BE123C',
      previewAccent: '#15803D',
      officialItemTextureKey: 'sweet_berries',
      shapeType: 'apple',
    },
    {
      id: 'chorus_fruit',
      name: 'Chorus Fruit',
      category: 'items',
      subCategory: 'Food',
      defaultLocation: 'rightHand',
      defaultPosition: [0, -0.01, 0.06],
      defaultRotation: [0, 0, 0],
      defaultScale: [0.55, 0.55, 0.55],
      previewColor: '#A855F7',
      previewAccent: '#581C87',
      officialItemTextureKey: 'chorus_fruit',
      shapeType: 'apple',
    },
    {
      id: 'splash_potion',
      name: 'Splash Potion',
      category: 'items',
      subCategory: 'Consumables',
      defaultLocation: 'rightHand',
      defaultPosition: [0, -0.01, 0.06],
      defaultRotation: [0, 0, 0],
      defaultScale: [0.55, 0.55, 0.55],
      previewColor: '#EC4899',
      previewAccent: '#BAE6FD',
      officialItemTextureKey: 'splash_potion',
      shapeType: 'potion',
    },
    {
      id: 'lingering_potion',
      name: 'Lingering Potion',
      category: 'items',
      subCategory: 'Consumables',
      defaultLocation: 'rightHand',
      defaultPosition: [0, -0.01, 0.06],
      defaultRotation: [0, 0, 0],
      defaultScale: [0.55, 0.55, 0.55],
      previewColor: '#A855F7',
      previewAccent: '#BAE6FD',
      officialItemTextureKey: 'lingering_potion',
      shapeType: 'potion',
    },
    {
      id: 'ominous_bottle',
      name: 'Ominous Bottle',
      category: 'items',
      subCategory: 'Consumables',
      defaultLocation: 'rightHand',
      defaultPosition: [0, -0.01, 0.06],
      defaultRotation: [0, 0, 0],
      defaultScale: [0.55, 0.55, 0.55],
      previewColor: '#1E293B',
      previewAccent: '#38BDF8',
      officialItemTextureKey: 'ominous_bottle',
      shapeType: 'potion',
    },
    {
      id: 'dragon_breath',
      name: "Dragon's Breath",
      category: 'items',
      subCategory: 'Consumables',
      defaultLocation: 'rightHand',
      defaultPosition: [0, -0.01, 0.06],
      defaultRotation: [0, 0, 0],
      defaultScale: [0.55, 0.55, 0.55],
      previewColor: '#D946EF',
      previewAccent: '#F0ABFC',
      officialItemTextureKey: 'dragon_breath',
      shapeType: 'potion',
    },
    {
      id: 'trial_key',
      name: 'Trial Key',
      category: 'items',
      subCategory: 'Artifacts',
      defaultLocation: 'rightHand',
      defaultPosition: [0, -0.01, 0.06],
      defaultRotation: [0, 0, 0],
      defaultScale: [0.58, 0.58, 0.58],
      previewColor: '#EA580C',
      previewAccent: '#14B8A6',
      officialItemTextureKey: 'trial_key',
      shapeType: 'gem',
    },
    {
      id: 'ominous_trial_key',
      name: 'Ominous Trial Key',
      category: 'items',
      subCategory: 'Artifacts',
      defaultLocation: 'rightHand',
      defaultPosition: [0, -0.01, 0.06],
      defaultRotation: [0, 0, 0],
      defaultScale: [0.58, 0.58, 0.58],
      previewColor: '#0EA5E9',
      previewAccent: '#F97316',
      officialItemTextureKey: 'ominous_trial_key',
      shapeType: 'gem',
    },
    {
      id: 'netherite_upgrade_smithing_template',
      name: 'Netherite Upgrade',
      category: 'items',
      subCategory: 'Artifacts',
      defaultLocation: 'rightHand',
      defaultPosition: [0, -0.01, 0.06],
      defaultRotation: [0, 0, 0],
      defaultScale: [0.56, 0.56, 0.56],
      previewColor: '#991B1B',
      previewAccent: '#4A4349',
      officialItemTextureKey: 'netherite_upgrade_smithing_template',
      shapeType: 'book',
    },
    {
      id: 'heart_of_the_sea',
      name: 'Heart of the Sea',
      category: 'items',
      subCategory: 'Artifacts',
      defaultLocation: 'rightHand',
      defaultPosition: [0, -0.01, 0.06],
      defaultRotation: [0, 0, 0],
      defaultScale: [0.55, 0.55, 0.55],
      previewColor: '#06B6D4',
      previewAccent: '#0E7490',
      officialItemTextureKey: 'heart_of_the_sea',
      shapeType: 'pearl',
    },
    {
      id: 'nautilus_shell',
      name: 'Nautilus Shell',
      category: 'items',
      subCategory: 'Artifacts',
      defaultLocation: 'rightHand',
      defaultPosition: [0, -0.01, 0.06],
      defaultRotation: [0, 0, 0],
      defaultScale: [0.55, 0.55, 0.55],
      previewColor: '#E2D2C0',
      previewAccent: '#9A6B4F',
      officialItemTextureKey: 'nautilus_shell',
      shapeType: 'pearl',
    },
    {
      id: 'echo_shard',
      name: 'Echo Shard',
      category: 'items',
      subCategory: 'Artifacts',
      defaultLocation: 'rightHand',
      defaultPosition: [0, -0.01, 0.06],
      defaultRotation: [0, 0, 0],
      defaultScale: [0.55, 0.55, 0.55],
      previewColor: '#0D9488',
      previewAccent: '#0F172A',
      officialItemTextureKey: 'echo_shard',
      shapeType: 'gem',
    },
    {
      id: 'amethyst_shard',
      name: 'Amethyst Shard',
      category: 'items',
      subCategory: 'Materials',
      defaultLocation: 'rightHand',
      defaultPosition: [0, -0.01, 0.06],
      defaultRotation: [0, 0, 0],
      defaultScale: [0.55, 0.55, 0.55],
      previewColor: '#A855F7',
      previewAccent: '#6B21A8',
      officialItemTextureKey: 'amethyst_shard',
      shapeType: 'gem',
    },
    {
      id: 'prismarine_shard',
      name: 'Prismarine Shard',
      category: 'items',
      subCategory: 'Materials',
      defaultLocation: 'rightHand',
      defaultPosition: [0, -0.01, 0.06],
      defaultRotation: [0, 0, 0],
      defaultScale: [0.55, 0.55, 0.55],
      previewColor: '#2DD4BF',
      previewAccent: '#115E59',
      officialItemTextureKey: 'prismarine_shard',
      shapeType: 'gem',
    },
    {
      id: 'copper_ingot',
      name: 'Copper Ingot',
      category: 'items',
      subCategory: 'Materials',
      defaultLocation: 'rightHand',
      defaultPosition: [0, -0.01, 0.06],
      defaultRotation: [0, 0, 0],
      defaultScale: [0.55, 0.55, 0.55],
      previewColor: '#EA580C',
      previewAccent: '#9A3412',
      officialItemTextureKey: 'copper_ingot',
      shapeType: 'ingot',
    },
    {
      id: 'coal',
      name: 'Coal',
      category: 'items',
      subCategory: 'Materials',
      defaultLocation: 'rightHand',
      defaultPosition: [0, -0.01, 0.06],
      defaultRotation: [0, 0, 0],
      defaultScale: [0.52, 0.52, 0.52],
      previewColor: '#27272A',
      previewAccent: '#18181B',
      officialItemTextureKey: 'coal',
      shapeType: 'gem',
    },
    {
      id: 'redstone',
      name: 'Redstone Dust',
      category: 'items',
      subCategory: 'Materials',
      defaultLocation: 'rightHand',
      defaultPosition: [0, -0.01, 0.06],
      defaultRotation: [0, 0, 0],
      defaultScale: [0.54, 0.54, 0.54],
      previewColor: '#EF4444',
      previewAccent: '#991B1B',
      officialItemTextureKey: 'redstone',
      shapeType: 'gem',
    },
    {
      id: 'lapis_lazuli',
      name: 'Lapis Lazuli',
      category: 'items',
      subCategory: 'Materials',
      defaultLocation: 'rightHand',
      defaultPosition: [0, -0.01, 0.06],
      defaultRotation: [0, 0, 0],
      defaultScale: [0.54, 0.54, 0.54],
      previewColor: '#2563EB',
      previewAccent: '#1E3A8A',
      officialItemTextureKey: 'lapis_lazuli',
      shapeType: 'gem',
    },
    {
      id: 'quartz',
      name: 'Nether Quartz',
      category: 'items',
      subCategory: 'Materials',
      defaultLocation: 'rightHand',
      defaultPosition: [0, -0.01, 0.06],
      defaultRotation: [0, 0, 0],
      defaultScale: [0.54, 0.54, 0.54],
      previewColor: '#F1F5F9',
      previewAccent: '#CBD5E1',
      officialItemTextureKey: 'quartz',
      shapeType: 'gem',
    },
    {
      id: 'glowstone_dust',
      name: 'Glowstone Dust',
      category: 'items',
      subCategory: 'Materials',
      defaultLocation: 'rightHand',
      defaultPosition: [0, -0.01, 0.06],
      defaultRotation: [0, 0, 0],
      defaultScale: [0.54, 0.54, 0.54],
      previewColor: '#FACC15',
      previewAccent: '#CA8A04',
      officialItemTextureKey: 'glowstone_dust',
      shapeType: 'gem',
    },
    {
      id: 'gunpowder',
      name: 'Gunpowder',
      category: 'items',
      subCategory: 'Materials',
      defaultLocation: 'rightHand',
      defaultPosition: [0, -0.01, 0.06],
      defaultRotation: [0, 0, 0],
      defaultScale: [0.54, 0.54, 0.54],
      previewColor: '#64748B',
      previewAccent: '#334155',
      officialItemTextureKey: 'gunpowder',
      shapeType: 'gem',
    },
    {
      id: 'slime_ball',
      name: 'Slimeball',
      category: 'items',
      subCategory: 'Materials',
      defaultLocation: 'rightHand',
      defaultPosition: [0, -0.01, 0.06],
      defaultRotation: [0, 0, 0],
      defaultScale: [0.54, 0.54, 0.54],
      previewColor: '#4ADE80',
      previewAccent: '#16A34A',
      officialItemTextureKey: 'slime_ball',
      shapeType: 'orb',
    },
    {
      id: 'magma_cream',
      name: 'Magma Cream',
      category: 'items',
      subCategory: 'Materials',
      defaultLocation: 'rightHand',
      defaultPosition: [0, -0.01, 0.06],
      defaultRotation: [0, 0, 0],
      defaultScale: [0.54, 0.54, 0.54],
      previewColor: '#F97316',
      previewAccent: '#991B1B',
      officialItemTextureKey: 'magma_cream',
      shapeType: 'orb',
    },
    {
      id: 'ghast_tear',
      name: 'Ghast Tear',
      category: 'items',
      subCategory: 'Materials',
      defaultLocation: 'rightHand',
      defaultPosition: [0, -0.01, 0.06],
      defaultRotation: [0, 0, 0],
      defaultScale: [0.54, 0.54, 0.54],
      previewColor: '#E0F2FE',
      previewAccent: '#94A3B8',
      officialItemTextureKey: 'ghast_tear',
      shapeType: 'pearl',
    },
    {
      id: 'bone',
      name: 'Bone',
      category: 'items',
      subCategory: 'Materials',
      defaultLocation: 'rightHand',
      defaultPosition: [0, -0.01, 0.05],
      defaultRotation: [0, 0, 0],
      defaultScale: [0.65, 0.65, 0.65],
      previewColor: '#F1F5F9',
      previewAccent: '#CBD5E1',
      officialItemTextureKey: 'bone',
      shapeType: 'rod',
    },
    {
      id: 'feather',
      name: 'Feather',
      category: 'items',
      subCategory: 'Materials',
      defaultLocation: 'rightHand',
      defaultPosition: [0, -0.01, 0.05],
      defaultRotation: [0, 0, 0],
      defaultScale: [0.6, 0.6, 0.6],
      previewColor: '#F8FAFC',
      previewAccent: '#94A3B8',
      officialItemTextureKey: 'feather',
      shapeType: 'rod',
    },
    {
      id: 'book',
      name: 'Book',
      category: 'items',
      subCategory: 'Utility',
      defaultLocation: 'rightHand',
      defaultPosition: [0, -0.01, 0.06],
      defaultRotation: [0, 0, 0],
      defaultScale: [0.56, 0.56, 0.56],
      previewColor: '#9A5B2C',
      previewAccent: '#F8FAFC',
      officialItemTextureKey: 'book',
      shapeType: 'book',
    },
    {
      id: 'writable_book',
      name: 'Book & Quill',
      category: 'items',
      subCategory: 'Utility',
      defaultLocation: 'rightHand',
      defaultPosition: [0, -0.01, 0.06],
      defaultRotation: [0, 0, 0],
      defaultScale: [0.58, 0.58, 0.58],
      previewColor: '#9A5B2C',
      previewAccent: '#E2E8F0',
      officialItemTextureKey: 'writable_book',
      shapeType: 'book',
    },
    {
      id: 'filled_map',
      name: 'Map',
      category: 'items',
      subCategory: 'Utility',
      defaultLocation: 'leftHand',
      defaultPosition: [0, -0.01, 0.06],
      defaultRotation: [0, 0, 0],
      defaultScale: [0.6, 0.6, 0.6],
      previewColor: '#E6D6A7',
      previewAccent: '#B59E68',
      officialItemTextureKey: 'filled_map',
      shapeType: 'book',
    },
    {
      id: 'paper',
      name: 'Paper',
      category: 'items',
      subCategory: 'Utility',
      defaultLocation: 'rightHand',
      defaultPosition: [0, -0.01, 0.06],
      defaultRotation: [0, 0, 0],
      defaultScale: [0.55, 0.55, 0.55],
      previewColor: '#F8FAFC',
      previewAccent: '#CBD5E1',
      officialItemTextureKey: 'paper',
      shapeType: 'book',
    },
    {
      id: 'music_disc_pigstep',
      name: 'Music Disc (Pigstep)',
      category: 'items',
      subCategory: 'Music',
      defaultLocation: 'rightHand',
      defaultPosition: [0, -0.01, 0.06],
      defaultRotation: [0, 0, 0],
      defaultScale: [0.56, 0.56, 0.56],
      previewColor: '#DC2626',
      previewAccent: '#FACC15',
      officialItemTextureKey: 'music_disc_pigstep',
      shapeType: 'compass',
    },
    {
      id: 'music_disc_cat',
      name: 'Music Disc (Cat)',
      category: 'items',
      subCategory: 'Music',
      defaultLocation: 'rightHand',
      defaultPosition: [0, -0.01, 0.06],
      defaultRotation: [0, 0, 0],
      defaultScale: [0.56, 0.56, 0.56],
      previewColor: '#22C55E',
      previewAccent: '#1E293B',
      officialItemTextureKey: 'music_disc_cat',
      shapeType: 'compass',
    }
  );

  // Official third-person held block scale in Minecraft Java `block/block.json` is 0.375 (6px)
  const blockDefs: Array<{
    id: string;
    name: string;
    sub: string;
    col: string;
    acc: string;
    shape?: CatalogAssetDef['shapeType'];
    state?: CatalogAssetDef['supportsBlockState'];
    defaultLocation?: AttachmentLocation;
  }> = [
    // Wearable Mob Heads & Carved Pumpkins (defaultLocation: 'head' — auto-centered over Steve's head!)
    { id: 'dragon_head', name: 'Dragon Head', sub: 'Mob Heads', col: '#1B1A22', acc: '#C026D3', shape: 'head_dragon', defaultLocation: 'head' },
    { id: 'creeper_head', name: 'Creeper Head', sub: 'Mob Heads', col: '#4EB845', acc: '#111827', shape: 'head_mob', defaultLocation: 'head' },
    { id: 'skeleton_skull', name: 'Skeleton Skull', sub: 'Mob Heads', col: '#D6D6D6', acc: '#4B5563', shape: 'head_mob', defaultLocation: 'head' },
    { id: 'wither_skeleton_skull', name: 'Wither Skeleton Skull', sub: 'Mob Heads', col: '#2D2D2D', acc: '#111111', shape: 'head_mob', defaultLocation: 'head' },
    { id: 'zombie_head', name: 'Zombie Head', sub: 'Mob Heads', col: '#4E7A3E', acc: '#26421D', shape: 'head_mob', defaultLocation: 'head' },
    { id: 'piglin_head', name: 'Piglin Head', sub: 'Mob Heads', col: '#D99E82', acc: '#78350F', shape: 'head_mob', defaultLocation: 'head' },
    { id: 'carved_pumpkin', name: 'Carved Pumpkin', sub: 'Mob Heads', col: '#D97706', acc: '#451A03', defaultLocation: 'head' },
    { id: 'jack_o_lantern', name: "Jack o'Lantern", sub: 'Mob Heads', col: '#EA580C', acc: '#FEF08A', defaultLocation: 'head' },

    // Wood Logs, Planks & Building Timber
    { id: 'oak_log', name: 'Oak Log', sub: 'Wood', col: '#6E5233', acc: '#B98D57', shape: 'block_log', state: 'log' },
    { id: 'spruce_log', name: 'Spruce Log', sub: 'Wood', col: '#3B2512', acc: '#6E4F32', shape: 'block_log', state: 'log' },
    { id: 'birch_log', name: 'Birch Log', sub: 'Wood', col: '#D8D6CF', acc: '#474744', shape: 'block_log', state: 'log' },
    { id: 'jungle_log', name: 'Jungle Log', sub: 'Wood', col: '#58441E', acc: '#9E734B', shape: 'block_log', state: 'log' },
    { id: 'acacia_log', name: 'Acacia Log', sub: 'Wood', col: '#6B655E', acc: '#B25E34', shape: 'block_log', state: 'log' },
    { id: 'dark_oak_log', name: 'Dark Oak Log', sub: 'Wood', col: '#3E2914', acc: '#4B3219', shape: 'block_log', state: 'log' },
    { id: 'mangrove_log', name: 'Mangrove Log', sub: 'Wood', col: '#543C2F', acc: '#7D3530', shape: 'block_log', state: 'log' },
    { id: 'cherry_log', name: 'Cherry Log', sub: 'Wood', col: '#3D232E', acc: '#E4B2BC', shape: 'block_log', state: 'log' },
    { id: 'bamboo_block', name: 'Bamboo Block', sub: 'Wood', col: '#7D993B', acc: '#C6AF53', shape: 'block_log', state: 'log' },
    { id: 'crimson_stem', name: 'Crimson Stem', sub: 'Wood', col: '#6B213A', acc: '#9B345A', shape: 'block_log', state: 'log' },
    { id: 'warped_stem', name: 'Warped Stem', sub: 'Wood', col: '#2A6B69', acc: '#3FA4A0', shape: 'block_log', state: 'log' },
    { id: 'oak_planks', name: 'Oak Planks', sub: 'Wood', col: '#A88751', acc: '#7D6237' },
    { id: 'spruce_planks', name: 'Spruce Planks', sub: 'Wood', col: '#725432', acc: '#4E381F' },
    { id: 'birch_planks', name: 'Birch Planks', sub: 'Wood', col: '#C4B57E', acc: '#9E905F' },
    { id: 'jungle_planks', name: 'Jungle Planks', sub: 'Wood', col: '#A47551', acc: '#7D5639' },
    { id: 'acacia_planks', name: 'Acacia Planks', sub: 'Wood', col: '#AD5C33', acc: '#854423' },
    { id: 'dark_oak_planks', name: 'Dark Oak Planks', sub: 'Wood', col: '#442B16', acc: '#2E1C0D' },
    { id: 'mangrove_planks', name: 'Mangrove Planks', sub: 'Wood', col: '#793632', acc: '#572421' },
    { id: 'cherry_planks', name: 'Cherry Planks', sub: 'Wood', col: '#E4B2BC', acc: '#C58F9A' },
    { id: 'bamboo_planks', name: 'Bamboo Planks', sub: 'Wood', col: '#C9B356', acc: '#9E8B3A' },
    { id: 'bamboo_mosaic', name: 'Bamboo Mosaic', sub: 'Wood', col: '#C6AF53', acc: '#9B8534' },
    { id: 'crimson_planks', name: 'Crimson Planks', sub: 'Wood', col: '#693048', acc: '#4A1F31' },
    { id: 'warped_planks', name: 'Warped Planks', sub: 'Wood', col: '#2D6B69', acc: '#1E4C4A' },
    { id: 'oak_stairs', name: 'Oak Stairs', sub: 'Wood', col: '#A88751', acc: '#7D6237', shape: 'block_stairs', state: 'stairs' },
    { id: 'oak_door', name: 'Oak Door', sub: 'Wood', col: '#9B6F3E', acc: '#5C3D1F', shape: 'block_door', state: 'door' },

    // Ores & Mineral Blocks (Complete Overworld, Deepslate & Nether Ores!)
    { id: 'coal_ore', name: 'Coal Ore', sub: 'Ores', col: '#7F848A', acc: '#1F2024' },
    { id: 'copper_ore', name: 'Copper Ore', sub: 'Ores', col: '#7F848A', acc: '#D97B4F' },
    { id: 'iron_ore', name: 'Iron Ore', sub: 'Ores', col: '#7F848A', acc: '#D8B89A' },
    { id: 'gold_ore', name: 'Gold Ore', sub: 'Ores', col: '#7F848A', acc: '#FACC15' },
    { id: 'redstone_ore', name: 'Redstone Ore', sub: 'Ores', col: '#7F848A', acc: '#EF4444' },
    { id: 'lapis_ore', name: 'Lapis Ore', sub: 'Ores', col: '#7F848A', acc: '#2563EB' },
    { id: 'diamond_ore', name: 'Diamond Ore', sub: 'Ores', col: '#7F848A', acc: '#38E0D2' },
    { id: 'emerald_ore', name: 'Emerald Ore', sub: 'Ores', col: '#7F848A', acc: '#10B981' },
    { id: 'deepslate_coal_ore', name: 'Deepslate Coal Ore', sub: 'Ores', col: '#4D5057', acc: '#18181B' },
    { id: 'deepslate_copper_ore', name: 'Deepslate Copper Ore', sub: 'Ores', col: '#4D5057', acc: '#D97B4F' },
    { id: 'deepslate_iron_ore', name: 'Deepslate Iron Ore', sub: 'Ores', col: '#4D5057', acc: '#D8B89A' },
    { id: 'deepslate_gold_ore', name: 'Deepslate Gold Ore', sub: 'Ores', col: '#4D5057', acc: '#FACC15' },
    { id: 'deepslate_redstone_ore', name: 'Deepslate Redstone Ore', sub: 'Ores', col: '#4D5057', acc: '#EF4444' },
    { id: 'deepslate_lapis_ore', name: 'Deepslate Lapis Ore', sub: 'Ores', col: '#4D5057', acc: '#2563EB' },
    { id: 'deepslate_diamond_ore', name: 'Deepslate Diamond Ore', sub: 'Ores', col: '#4D5057', acc: '#38E0D2' },
    { id: 'deepslate_emerald_ore', name: 'Deepslate Emerald Ore', sub: 'Ores', col: '#4D5057', acc: '#10B981' },
    { id: 'nether_gold_ore', name: 'Nether Gold Ore', sub: 'Ores', col: '#6A2B2B', acc: '#FACC15' },
    { id: 'nether_quartz_ore', name: 'Nether Quartz Ore', sub: 'Ores', col: '#6A2B2B', acc: '#F1F5F9' },
    { id: 'ancient_debris', name: 'Ancient Debris', sub: 'Ores', col: '#634840', acc: '#3E2B26' },
    { id: 'iron_block', name: 'Iron Block', sub: 'Ores', col: '#DCE0E5', acc: '#B4BCC6' },
    { id: 'copper_block', name: 'Copper Block', sub: 'Ores', col: '#C26A3E', acc: '#8A4828' },
    { id: 'oxidized_copper', name: 'Oxidized Copper', sub: 'Ores', col: '#52A388', acc: '#3B7A65' },
    { id: 'gold_block', name: 'Gold Block', sub: 'Ores', col: '#F8CE3B', acc: '#C28A14' },
    { id: 'diamond_block', name: 'Diamond Block', sub: 'Ores', col: '#4EECE0', acc: '#1AB7AE' },
    { id: 'emerald_block', name: 'Emerald Block', sub: 'Ores', col: '#18C964', acc: '#0F8E47' },
    { id: 'lapis_block', name: 'Lapis Block', sub: 'Ores', col: '#2563EB', acc: '#1D4ED8' },
    { id: 'netherite_block', name: 'Netherite Block', sub: 'Ores', col: '#443F44', acc: '#282428' },
    { id: 'amethyst_block', name: 'Amethyst Block', sub: 'Ores', col: '#9B5DE5', acc: '#6B21A8' },

    // All 16 Official Wool Colors + Concrete & Terracotta
    { id: 'white_wool', name: 'White Wool', sub: 'Wool', col: '#E8EBEF', acc: '#CBD5E1' },
    { id: 'light_gray_wool', name: 'Light Gray Wool', sub: 'Wool', col: '#9D9D97', acc: '#7D7D77' },
    { id: 'gray_wool', name: 'Gray Wool', sub: 'Wool', col: '#474F52', acc: '#343A3D' },
    { id: 'black_wool', name: 'Black Wool', sub: 'Wool', col: '#1D1D21', acc: '#111114' },
    { id: 'brown_wool', name: 'Brown Wool', sub: 'Wool', col: '#724728', acc: '#52321B' },
    { id: 'red_wool', name: 'Red Wool', sub: 'Wool', col: '#B02E26', acc: '#82201A' },
    { id: 'orange_wool', name: 'Orange Wool', sub: 'Wool', col: '#F07613', acc: '#BD5809' },
    { id: 'yellow_wool', name: 'Yellow Wool', sub: 'Wool', col: '#F8C627', acc: '#CA9C14' },
    { id: 'lime_wool', name: 'Lime Wool', sub: 'Wool', col: '#70B919', acc: '#528B10' },
    { id: 'green_wool', name: 'Green Wool', sub: 'Wool', col: '#546D1B', acc: '#3C4F12' },
    { id: 'cyan_wool', name: 'Cyan Wool', sub: 'Wool', col: '#158991', acc: '#0E666C' },
    { id: 'light_blue_wool', name: 'Light Blue Wool', sub: 'Wool', col: '#3AB3DA', acc: '#2889A8' },
    { id: 'blue_wool', name: 'Blue Wool', sub: 'Wool', col: '#3C44AA', acc: '#2A3080' },
    { id: 'purple_wool', name: 'Purple Wool', sub: 'Wool', col: '#792AAC', acc: '#581D7E' },
    { id: 'magenta_wool', name: 'Magenta Wool', sub: 'Wool', col: '#BD44B3', acc: '#8F3187' },
    { id: 'pink_wool', name: 'Pink Wool', sub: 'Wool', col: '#ED8DAC', acc: '#C56D89' },
    { id: 'white_concrete', name: 'White Concrete', sub: 'Wool', col: '#CFD5D6', acc: '#B0B6B8' },
    { id: 'red_concrete', name: 'Red Concrete', sub: 'Wool', col: '#8E2121', acc: '#6E1717' },
    { id: 'blue_concrete', name: 'Blue Concrete', sub: 'Wool', col: '#2D2F8F', acc: '#1F206B' },
    { id: 'yellow_concrete', name: 'Yellow Concrete', sub: 'Wool', col: '#F0AF15', acc: '#C48B0E' },
    { id: 'lime_concrete', name: 'Lime Concrete', sub: 'Wool', col: '#5EA818', acc: '#447D10' },
    { id: 'black_concrete', name: 'Black Concrete', sub: 'Wool', col: '#080A0F', acc: '#1E222B' },
    { id: 'magenta_glazed_terracotta', name: 'Magenta Terracotta', sub: 'Wool', col: '#C026D3', acc: '#F0ABFC' },

    // Official Minecraft Flowers, Plants & Foliage (Authentic 3D Crossed Plants + Cactus!)
    { id: 'poppy', name: 'Poppy', sub: 'Flowers', col: '#DC2626', acc: '#16A34A', shape: 'block_cross' },
    { id: 'dandelion', name: 'Dandelion', sub: 'Flowers', col: '#FACC15', acc: '#16A34A', shape: 'block_cross' },
    { id: 'blue_orchid', name: 'Blue Orchid', sub: 'Flowers', col: '#38BDF8', acc: '#15803D', shape: 'block_cross' },
    { id: 'allium', name: 'Allium', sub: 'Flowers', col: '#D946EF', acc: '#15803D', shape: 'block_cross' },
    { id: 'cornflower', name: 'Cornflower', sub: 'Flowers', col: '#3B82F6', acc: '#15803D', shape: 'block_cross' },
    { id: 'oxeye_daisy', name: 'Oxeye Daisy', sub: 'Flowers', col: '#F8FAFC', acc: '#FACC15', shape: 'block_cross' },
    { id: 'red_tulip', name: 'Red Tulip', sub: 'Flowers', col: '#EF4444', acc: '#16A34A', shape: 'block_cross' },
    { id: 'pink_tulip', name: 'Pink Tulip', sub: 'Flowers', col: '#F472B6', acc: '#16A34A', shape: 'block_cross' },
    { id: 'wither_rose', name: 'Wither Rose', sub: 'Flowers', col: '#1F2937', acc: '#111827', shape: 'block_cross' },
    { id: 'torchflower', name: 'Torchflower', sub: 'Flowers', col: '#F97316', acc: '#15803D', shape: 'block_cross' },
    { id: 'lily_of_the_valley', name: 'Lily of the Valley', sub: 'Flowers', col: '#F8FAFC', acc: '#15803D', shape: 'block_cross' },
    { id: 'oak_sapling', name: 'Oak Sapling', sub: 'Flowers', col: '#4D8B31', acc: '#6E4C2E', shape: 'block_cross' },
    { id: 'cherry_sapling', name: 'Cherry Sapling', sub: 'Flowers', col: '#F4A6C1', acc: '#6E4C2E', shape: 'block_cross' },
    { id: 'red_mushroom', name: 'Red Mushroom', sub: 'Flowers', col: '#DC2626', acc: '#F8FAFC', shape: 'block_cross' },
    { id: 'brown_mushroom', name: 'Brown Mushroom', sub: 'Flowers', col: '#9A6B4F', acc: '#E2D2C0', shape: 'block_cross' },
    { id: 'sugar_cane', name: 'Sugar Cane', sub: 'Flowers', col: '#84CC16', acc: '#4D7C0F', shape: 'block_cross' },
    { id: 'fern', name: 'Fern', sub: 'Flowers', col: '#4D8B31', acc: '#366322', shape: 'block_cross' },
    { id: 'dead_bush', name: 'Dead Bush', sub: 'Flowers', col: '#8B5E34', acc: '#5C3D1F', shape: 'block_cross' },
    { id: 'cactus', name: 'Cactus', sub: 'Flowers', col: '#4A7C2F', acc: '#2F521D' },

    // Terrain, Stone & Building Blocks
    { id: 'grass_block', name: 'Grass Block', sub: 'Stone & Nature', col: '#79C05A', acc: '#866043' },
    { id: 'dirt', name: 'Dirt', sub: 'Stone & Nature', col: '#866043', acc: '#634329' },
    { id: 'podzol', name: 'Podzol', sub: 'Stone & Nature', col: '#6B4828', acc: '#4A311B' },
    { id: 'moss_block', name: 'Moss Block', sub: 'Stone & Nature', col: '#5E7C26', acc: '#445C1A' },
    { id: 'oak_leaves', name: 'Oak Leaves', sub: 'Stone & Nature', col: '#59983B', acc: '#3B6F23' },
    { id: 'cherry_leaves', name: 'Cherry Leaves', sub: 'Stone & Nature', col: '#F2A2BE', acc: '#D97B9C' },
    { id: 'sand', name: 'Sand', sub: 'Stone & Nature', col: '#DFD2A1', acc: '#C5B582' },
    { id: 'sandstone', name: 'Sandstone', sub: 'Stone & Nature', col: '#DCCE9A', acc: '#B9A974' },
    { id: 'snow_block', name: 'Snow Block', sub: 'Stone & Nature', col: '#F0F7F9', acc: '#CBDCE2' },
    { id: 'blue_ice', name: 'Blue Ice', sub: 'Stone & Nature', col: '#74A7FF', acc: '#4D82E6' },
    { id: 'stone', name: 'Stone', sub: 'Stone & Nature', col: '#7F8388', acc: '#61666C' },
    { id: 'cobblestone', name: 'Cobblestone', sub: 'Stone & Nature', col: '#7A7E84', acc: '#4A4E54' },
    { id: 'mossy_cobblestone', name: 'Mossy Cobblestone', sub: 'Stone & Nature', col: '#6E7D63', acc: '#4A5E3F' },
    { id: 'stone_bricks', name: 'Stone Bricks', sub: 'Stone & Nature', col: '#7E8288', acc: '#52565C' },
    { id: 'stone_slab', name: 'Stone Brick Slab', sub: 'Stone & Nature', col: '#7E8288', acc: '#555A61', shape: 'block_slab', state: 'slab' },
    { id: 'deepslate', name: 'Deepslate', sub: 'Stone & Nature', col: '#505259', acc: '#383A40' },
    { id: 'deepslate_bricks', name: 'Deepslate Bricks', sub: 'Stone & Nature', col: '#474A52', acc: '#2A2C32' },
    { id: 'bricks', name: 'Bricks', sub: 'Stone & Nature', col: '#9B4C3B', acc: '#C9C4BA' },
    { id: 'quartz_block', name: 'Quartz Block', sub: 'Stone & Nature', col: '#ECE8DF', acc: '#CFC9BD' },
    { id: 'prismarine_bricks', name: 'Prismarine Bricks', sub: 'Stone & Nature', col: '#63A89E', acc: '#3F7A72' },
    { id: 'copper_grate', name: 'Copper Grate', sub: 'Stone & Nature', col: '#C26A3E', acc: '#7C4124' },
    { id: 'chiseled_copper', name: 'Chiseled Copper', sub: 'Stone & Nature', col: '#C26A3E', acc: '#8A4828' },
    { id: 'obsidian', name: 'Obsidian', sub: 'Stone & Nature', col: '#1D122C', acc: '#3B235C' },
    { id: 'bedrock', name: 'Bedrock', sub: 'Stone & Nature', col: '#3E4147', acc: '#1F2126' },
    { id: 'bone_block', name: 'Bone Block', sub: 'Stone & Nature', col: '#E8E4D3', acc: '#C5BEA6' },
    { id: 'sponge', name: 'Sponge', sub: 'Stone & Nature', col: '#D4CE52', acc: '#9C962A' },
    { id: 'honeycomb_block', name: 'Honeycomb Block', sub: 'Stone & Nature', col: '#F59E0B', acc: '#B45309' },
    { id: 'bee_nest', name: 'Bee Nest', sub: 'Stone & Nature', col: '#E5B84B', acc: '#B45309' },
    { id: 'hay_block', name: 'Hay Bale', sub: 'Stone & Nature', col: '#C9A83B', acc: '#9A2E2E' },
    { id: 'melon', name: 'Melon', sub: 'Stone & Nature', col: '#78A83B', acc: '#4E7022' },

    // Utility, Workstations & Redstone
    { id: 'tnt', name: 'TNT', sub: 'Utility & Redstone', col: '#DB3E2D', acc: '#F1F5F9' },
    { id: 'crafting_table', name: 'Crafting Table', sub: 'Utility & Redstone', col: '#A07042', acc: '#634329' },
    { id: 'furnace', name: 'Furnace', sub: 'Utility & Redstone', col: '#7A7E85', acc: '#3B3F46' },
    { id: 'blast_furnace', name: 'Blast Furnace', sub: 'Utility & Redstone', col: '#64748B', acc: '#F97316' },
    { id: 'smoker', name: 'Smoker', sub: 'Utility & Redstone', col: '#6E5233', acc: '#F97316' },
    { id: 'bookshelf', name: 'Bookshelf', sub: 'Utility & Redstone', col: '#A88751', acc: '#B91C1C' },
    { id: 'chest', name: 'Chest', sub: 'Utility & Redstone', col: '#A87336', acc: '#1F2937', shape: 'block_chest' },
    { id: 'ender_chest', name: 'Ender Chest', sub: 'Utility & Redstone', col: '#1C2E35', acc: '#2DD4BF', shape: 'block_chest' },
    { id: 'barrel', name: 'Barrel', sub: 'Utility & Redstone', col: '#8B6239', acc: '#4A331C' },
    { id: 'enchanting_table', name: 'Enchanting Table', sub: 'Utility & Redstone', col: '#221336', acc: '#DC2626', shape: 'block_enchanting_table' },
    { id: 'anvil', name: 'Anvil', sub: 'Utility & Redstone', col: '#475569', acc: '#1E293B', shape: 'block_anvil' },
    { id: 'smithing_table', name: 'Smithing Table', sub: 'Utility & Redstone', col: '#3B2C38', acc: '#94A3B8' },
    { id: 'cartography_table', name: 'Cartography Table', sub: 'Utility & Redstone', col: '#8B5E34', acc: '#E6D6A7' },
    { id: 'fletching_table', name: 'Fletching Table', sub: 'Utility & Redstone', col: '#C8B87E', acc: '#64748B' },
    { id: 'loom', name: 'Loom', sub: 'Utility & Redstone', col: '#A88751', acc: '#CBD5E1' },
    { id: 'jukebox', name: 'Jukebox', sub: 'Utility & Redstone', col: '#7D4E32', acc: '#3B2314' },
    { id: 'note_block', name: 'Note Block', sub: 'Utility & Redstone', col: '#7D4E32', acc: '#4A2E1B' },
    { id: 'piston', name: 'Piston', sub: 'Utility & Redstone', col: '#8E8E8E', acc: '#A88751' },
    { id: 'sticky_piston', name: 'Sticky Piston', sub: 'Utility & Redstone', col: '#77C95B', acc: '#8E8E8E' },
    { id: 'observer', name: 'Observer', sub: 'Utility & Redstone', col: '#64748B', acc: '#DC2626' },
    { id: 'dispenser', name: 'Dispenser', sub: 'Utility & Redstone', col: '#7A7E85', acc: '#1E293B' },
    { id: 'dropper', name: 'Dropper', sub: 'Utility & Redstone', col: '#7A7E85', acc: '#334155' },
    { id: 'target', name: 'Target Block', sub: 'Utility & Redstone', col: '#F8FAFC', acc: '#DC2626' },
    { id: 'redstone_block', name: 'Redstone Block', sub: 'Utility & Redstone', col: '#DC2626', acc: '#991B1B' },
    { id: 'command_block', name: 'Command Block', sub: 'Utility & Redstone', col: '#C97B4B', acc: '#22C55E' },
    { id: 'honey_block', name: 'Honey Block', sub: 'Utility & Redstone', col: '#F59E0B', acc: '#FBBF24' },
    { id: 'slime_block', name: 'Slime Block', sub: 'Utility & Redstone', col: '#77C95B', acc: '#4E9936' },
    { id: 'lodestone', name: 'Lodestone', sub: 'Utility & Redstone', col: '#7A7E85', acc: '#CBD5E1' },
    { id: 'beehive', name: 'Beehive', sub: 'Utility & Redstone', col: '#C9A85B', acc: '#F59E0B' },
    { id: 'spawner', name: 'Monster Spawner', sub: 'Utility & Redstone', col: '#1E3A5F', acc: '#F97316' },
    { id: 'trial_spawner', name: 'Trial Spawner', sub: 'Utility & Redstone', col: '#2C4251', acc: '#F97316' },
    { id: 'vault', name: 'Vault', sub: 'Utility & Redstone', col: '#2C4251', acc: '#38BDF8' },
    { id: 'heavy_core', name: 'Heavy Core', sub: 'Utility & Redstone', col: '#525864', acc: '#31353D', shape: 'block_heavy_core' },
    { id: 'beacon', name: 'Beacon', sub: 'Utility & Redstone', col: '#67E8F9', acc: '#1E293B', shape: 'block_beacon' },

    // Nether & End Dimensions
    { id: 'netherrack', name: 'Netherrack', sub: 'Nether & End', col: '#6A2B2B', acc: '#4A1B1B' },
    { id: 'nether_bricks', name: 'Nether Bricks', sub: 'Nether & End', col: '#341A1E', acc: '#1F0E11' },
    { id: 'crying_obsidian', name: 'Crying Obsidian', sub: 'Nether & End', col: '#221336', acc: '#A855F7' },
    { id: 'respawn_anchor', name: 'Respawn Anchor', sub: 'Nether & End', col: '#281A3D', acc: '#A855F7' },
    { id: 'polished_blackstone_bricks', name: 'Blackstone Bricks', sub: 'Nether & End', col: '#2A252E', acc: '#19161D' },
    { id: 'gilded_blackstone', name: 'Gilded Blackstone', sub: 'Nether & End', col: '#2A252E', acc: '#F59E0B' },
    { id: 'basalt', name: 'Basalt', sub: 'Nether & End', col: '#52525B', acc: '#27272A' },
    { id: 'soul_sand', name: 'Soul Sand', sub: 'Nether & End', col: '#523E30', acc: '#36271D' },
    { id: 'magma', name: 'Magma Block', sub: 'Nether & End', col: '#9A3412', acc: '#F97316' },
    { id: 'end_stone', name: 'End Stone', sub: 'Nether & End', col: '#DDDFA5', acc: '#BFC184' },
    { id: 'end_stone_bricks', name: 'End Stone Bricks', sub: 'Nether & End', col: '#E3E5B0', acc: '#C2C48D' },
    { id: 'end_portal_frame', name: 'End Portal Frame', sub: 'Nether & End', col: '#3B6F66', acc: '#DDDFA5' },
    { id: 'dragon_egg', name: 'Dragon Egg', sub: 'Nether & End', col: '#181322', acc: '#A855F7', shape: 'block_dragon_egg' },
    { id: 'purpur_block', name: 'Purpur Block', sub: 'Nether & End', col: '#A879A8', acc: '#7D547D' },
    { id: 'sculk', name: 'Sculk', sub: 'Nether & End', col: '#0B242E', acc: '#14B8A6' },
    { id: 'sculk_catalyst', name: 'Sculk Catalyst', sub: 'Nether & End', col: '#123845', acc: '#D6D3B8' },

    // Lighting & Glass
    { id: 'glowstone', name: 'Glowstone', sub: 'Lighting & Glass', col: '#F5C45A', acc: '#9E6E23' },
    { id: 'sea_lantern', name: 'Sea Lantern', sub: 'Lighting & Glass', col: '#B1E0D9', acc: '#67E8F9' },
    { id: 'shroomlight', name: 'Shroomlight', sub: 'Lighting & Glass', col: '#F2994A', acc: '#D97706' },
    { id: 'redstone_lamp', name: 'Redstone Lamp', sub: 'Lighting & Glass', col: '#E29E48', acc: '#FEF08A' },
    { id: 'copper_bulb', name: 'Copper Bulb (Lit)', sub: 'Lighting & Glass', col: '#EA580C', acc: '#FEF08A' },
    { id: 'ochre_froglight', name: 'Ochre Froglight', sub: 'Lighting & Glass', col: '#FEF08A', acc: '#F59E0B' },
    { id: 'verdant_froglight', name: 'Verdant Froglight', sub: 'Lighting & Glass', col: '#BBF7D0', acc: '#22C55E' },
    { id: 'pearlescent_froglight', name: 'Pearlescent Froglight', sub: 'Lighting & Glass', col: '#F5D0FE', acc: '#D946EF' },
    { id: 'glass', name: 'Glass', sub: 'Lighting & Glass', col: '#BAE6FD', acc: '#E0F2FE' },
    { id: 'tinted_glass', name: 'Tinted Glass', sub: 'Lighting & Glass', col: '#2E263B', acc: '#581C87' },
    { id: 'red_stained_glass', name: 'Red Stained Glass', sub: 'Lighting & Glass', col: '#DC2626', acc: '#FCA5A5' },
    { id: 'blue_stained_glass', name: 'Blue Stained Glass', sub: 'Lighting & Glass', col: '#2563EB', acc: '#93C5FD' },
    { id: 'purple_stained_glass', name: 'Purple Stained Glass', sub: 'Lighting & Glass', col: '#9333EA', acc: '#D8B4FE' },
    { id: 'lime_stained_glass', name: 'Lime Stained Glass', sub: 'Lighting & Glass', col: '#65A30D', acc: '#BEF264' },

    // Beds (Bedwars & Survival Classic Colors)
    { id: 'red_bed', name: 'Red Bed', sub: 'Beds', col: '#B02E26', acc: '#F8FAFC', shape: 'block_bed' },
    { id: 'blue_bed', name: 'Blue Bed', sub: 'Beds', col: '#3C44AA', acc: '#F8FAFC', shape: 'block_bed' },
    { id: 'white_bed', name: 'White Bed', sub: 'Beds', col: '#E4E7EB', acc: '#9E7744', shape: 'block_bed' },
    { id: 'yellow_bed', name: 'Yellow Bed', sub: 'Beds', col: '#FED83D', acc: '#F8FAFC', shape: 'block_bed' },
    { id: 'green_bed', name: 'Green Bed', sub: 'Beds', col: '#5E7C16', acc: '#F8FAFC', shape: 'block_bed' },
    { id: 'cyan_bed', name: 'Cyan Bed', sub: 'Beds', col: '#169C9C', acc: '#F8FAFC', shape: 'block_bed' },
    { id: 'purple_bed', name: 'Purple Bed', sub: 'Beds', col: '#8932B8', acc: '#F8FAFC', shape: 'block_bed' },
    { id: 'black_bed', name: 'Black Bed', sub: 'Beds', col: '#24252A', acc: '#F8FAFC', shape: 'block_bed' },
    { id: 'orange_bed', name: 'Orange Bed', sub: 'Beds', col: '#F07613', acc: '#F8FAFC', shape: 'block_bed' },
    { id: 'light_blue_bed', name: 'Light Blue Bed', sub: 'Beds', col: '#3AB3DA', acc: '#F8FAFC', shape: 'block_bed' },
    { id: 'magenta_bed', name: 'Magenta Bed', sub: 'Beds', col: '#BD44B3', acc: '#F8FAFC', shape: 'block_bed' },
    { id: 'pink_bed', name: 'Pink Bed', sub: 'Beds', col: '#ED8DAC', acc: '#F8FAFC', shape: 'block_bed' },
  ];

  for (const b of blockDefs) {
    list.push({
      id: b.id,
      name: b.name,
      category: 'blocks',
      subCategory: b.sub,
      defaultLocation: b.defaultLocation ?? 'rightHand',
      defaultPosition: [0, -0.04, 0.12],
      defaultRotation: [18, 28, 0],
      defaultScale: [0.375, 0.375, 0.375], // Official Minecraft held-block scale!
      previewColor: b.col,
      previewAccent: b.acc,
      shapeType: b.shape ?? 'block_cube',
      supportsBlockState: b.state,
      blockKey: b.id,
    });
  }

  // 3D Voxel Firearms & Spark Blasters (Dedicated 'guns' Asset Library Tab!)
  for (const g of GUN_CATALOG_SPECS) {
    list.push({
      id: g.id,
      name: g.name,
      category: 'guns',
      subCategory: g.subCategory,
      defaultLocation: 'rightHand',
      defaultPosition: [0, 0.01, 0.06],
      defaultRotation: [0, 0, 0],
      defaultScale: [0.92, 0.92, 0.92],
      previewColor: g.previewColor,
      previewAccent: g.previewAccent,
      defaultMuzzleFlash: g.defaultMuzzleFlash,
      materialTier: 'special',
      shapeType: 'gun_3d',
    });
  }

  // Normalize EVERY catalog asset's defaultPosition / defaultRotation / defaultScale
  // to the single-source-of-truth official Minecraft Java Edition hold transform!
  for (const item of list) {
    const official = getOfficialItemHoldTransform(item, item.defaultLocation);
    item.defaultPosition = official.position;
    item.defaultRotation = official.rotation;
    item.defaultScale = official.scale;
  }

  return list;
}

export interface OfficialHoldTransform {
  position: Vec3;
  rotation: Vec3;
  scale: Vec3;
}

/**
 * Pure single-source-of-truth official Minecraft Java Edition third-person item/weapon/block
 * holding transforms for rightHand, leftHand (offhand), back, head, waist, and world.
 * Matches Mojang ItemInHandLayer.java + models/item/{handheld,generated,bow,crossbow,trident,shield}.json
 * and models/block/block.json so every item sits naturally in the palm without manual rotation.
 */
export function getOfficialItemHoldTransform(
  assetDef: Pick<CatalogAssetDef, 'shapeType' | 'category' | 'defaultScale'>,
  location: AttachmentLocation
): OfficialHoldTransform {
  const baseScale: Vec3 = [...assetDef.defaultScale];
  const isLeft = location === 'leftHand';
  const shape = assetDef.shapeType;

  // 1. Official Mojang Shield (ShieldModel.java + models/item/shield.json)
  // Front iron-trimmed oak plate sits parallel to the outer forearm, facing outward away from torso!
  if (shape === 'shield') {
    if (location === 'leftHand') {
      return {
        position: [0.025, 0.04, 0.02],
        rotation: [0, 90, 0],
        scale: [0.76, 0.76, 0.76],
      };
    }
    if (location === 'rightHand') {
      return {
        position: [-0.025, 0.04, 0.02],
        rotation: [0, -90, 0],
        scale: [0.76, 0.76, 0.76],
      };
    }
    if (location === 'back') {
      return {
        position: [0, 0.02, -0.06],
        rotation: [0, 180, 0],
        scale: [0.8, 0.8, 0.8],
      };
    }
    return { position: [0, 0, 0], rotation: [0, 0, 0], scale: [0.76, 0.76, 0.76] };
  }

  // 2. Official Mojang Torch / Soul Torch (models/block/template_torch.json)
  // Held upright with wooden base seated cleanly in the fist and glowing flame rising forward-and-up!
  if (shape === 'torch') {
    if (location === 'rightHand' || location === 'leftHand') {
      return {
        position: [0, -0.02, 0.08],
        rotation: [14, 0, 0],
        scale: [0.85, 0.85, 0.85],
      };
    }
    return { position: [0, 0, 0], rotation: [0, 0, 0], scale: [0.85, 0.85, 0.85] };
  }

  // 3. Official Mojang Bow (models/item/bow.json — verified against item/bow.png pixels!)
  // Curved wooden bow stave faces DEAD FORWARD (+Z), bowstring vertical in back (-Z)!
  if (shape === 'bow') {
    if (location === 'rightHand' || location === 'leftHand') {
      return {
        position: [0, 0, 0.07],
        rotation: [145, 0, 0],
        scale: [0.88, 0.88, 0.88],
      };
    }
    if (location === 'back') {
      return {
        position: [0, 0.04, -0.04],
        rotation: [0, 90, -135],
        scale: [0.88, 0.88, 0.88],
      };
    }
    return { position: [0, 0, 0], rotation: [145, 0, 0], scale: [0.88, 0.88, 0.88] };
  }

  // 4. Official Mojang Crossbow (models/item/crossbow.json — verified against crossbow_standby.png!)
  // Stock gripped in palm, bow prod & arrow rail aiming level & DEAD FORWARD (+Z)!
  if (shape === 'crossbow') {
    if (location === 'rightHand' || location === 'leftHand') {
      return {
        position: [0, 0, 0.05],
        rotation: [142, 0, 0],
        scale: [0.85, 0.85, 0.85],
      };
    }
    return { position: [0, 0, 0], rotation: [142, 0, 0], scale: [0.85, 0.85, 0.85] };
  }

  // 5. Official Mojang Trident (models/item/trident_in_hand.json)
  // Gripped mid-shaft with 3 prongs thrusting strongly FORWARD (+Z)!
  if (shape === 'trident') {
    if (location === 'rightHand' || location === 'leftHand') {
      return {
        position: [0, -0.02, 0.04],
        rotation: [26, 0, 0],
        scale: [1.08, 1.08, 1.08],
      };
    }
    if (location === 'back') {
      return {
        position: [0, 0.04, -0.05],
        rotation: [0, 90, -135],
        scale: [1.08, 1.08, 1.08],
      };
    }
    return { position: [0, 0, 0], rotation: [26, 0, 0], scale: [1.08, 1.08, 1.08] };
  }

  // 5b. Official Mojang 1.21.11 Spears (`*_spear_in_hand.png` 32x32 is flipped inside buildCatalogAssetMesh so +Z/+Y = spearhead tip!)
  // Hand grips the lower-mid wooden shaft (20/32) cleanly INSIDE Steve's palm on BOTH Right Hand and Left Hand,
  // thrusting the spearhead boldly FORWARD (+Z) and slightly UPWARD (+25° above horizontal)!
  if (shape === 'spear') {
    if (location === 'rightHand' || location === 'leftHand') {
      return {
        position: [isLeft ? -0.015 : 0.015, 0.045, 0.02],
        rotation: [20, isLeft ? 3 : -3, 0],
        scale: [1.35, 1.35, 1.35],
      };
    }
    if (location === 'back') {
      return {
        position: [0, 0.04, -0.05],
        rotation: [0, 90, -135],
        scale: [1.22, 1.22, 1.22],
      };
    }
    return { position: [0, 0, 0], rotation: [20, 0, 0], scale: [1.35, 1.35, 1.35] };
  }

  // 5c. Pro Tactical 3D Firearms (angled pistol grip seated snugly inside Steve's palm on both hands, barrel aimed dead forward +Z!)
  if (shape === 'gun_3d') {
    if (location === 'rightHand' || location === 'leftHand') {
      return {
        position: [isLeft ? -0.008 : 0.008, 0.032, 0.012],
        rotation: [0, 0, 0],
        scale: [0.95, 0.95, 0.95],
      };
    }
    if (location === 'back') {
      return {
        position: [0, 0.04, -0.06],
        rotation: [0, 90, -45],
        scale: [0.9, 0.9, 0.9],
      };
    }
    return { position: [0, 0, 0], rotation: [0, 0, 0], scale: [0.95, 0.95, 0.95] };
  }

  // 5d. Wearable 3D Ender Dragon Head (headAnchor sits at top of head +0.50; center is -0.25!)
  if (shape === 'head_dragon') {
    if (location === 'head') {
      return {
        position: [0, -0.25, 0],
        rotation: [0, 0, 0],
        scale: [0.76, 0.76, 0.76],
      };
    }
    if (location === 'rightHand' || location === 'leftHand') {
      return {
        position: [0, 0.02, 0.14],
        rotation: [-10, isLeft ? -35 : 35, 0],
        scale: [0.45, 0.45, 0.45],
      };
    }
    return { position: [0, 0, 0], rotation: [0, 0, 0], scale: [0.76, 0.76, 0.76] };
  }

  // 5e. Wearable 3D Mob Heads (Creeper, Skeleton, Wither Skeleton, Zombie, Piglin)
  if (shape === 'head_mob') {
    if (location === 'head') {
      return {
        position: [0, -0.25, 0],
        rotation: [0, 0, 0],
        scale: [1.0, 1.0, 1.0],
      };
    }
    if (location === 'rightHand' || location === 'leftHand') {
      return {
        position: [0, 0.02, 0.14],
        rotation: [-10, isLeft ? -35 : 35, 0],
        scale: [0.58, 0.58, 0.58],
      };
    }
    return { position: [0, 0, 0], rotation: [0, 0, 0], scale: [1.0, 1.0, 1.0] };
  }

  // 6. Official Mojang Handheld Weapons & Tools (models/item/handheld.json)
  // Swords, Axes, Pickaxes, Shovels, Hoes, Mace, Fishing Rod, Rods, Arrows, Spyglass:
  // Hilt seated cleanly in the fist, blade/head pointing strongly FORWARD (+Z) and slightly UP!
  const isHandheldTool =
    shape === 'sword' ||
    shape === 'axe' ||
    shape === 'pickaxe' ||
    shape === 'shovel' ||
    shape === 'hoe' ||
    shape === 'mace' ||
    shape === 'arrow' ||
    shape === 'rod' ||
    shape === 'fishing_rod' ||
    shape === 'spyglass';

  if (isHandheldTool) {
    if (location === 'rightHand' || location === 'leftHand') {
      return {
        position: [0, -0.04, 0.02],
        rotation: [18, 0, 0],
        scale: baseScale,
      };
    }
    if (location === 'back') {
      return {
        position: [0, 0.06, -0.04],
        rotation: [0, 90, -135],
        scale: baseScale,
      };
    }
    if (location === 'body') {
      return {
        position: [0.22, -0.04, 0.02],
        rotation: [145, 0, 0],
        scale: baseScale,
      };
    }
    return { position: [0, 0, 0], rotation: [18, 0, 0], scale: baseScale };
  }

  // 6b. Official Mojang 3D End Crystal (nested tilted glass cubes + magenta rune core)
  if (shape === 'end_crystal') {
    if (location === 'rightHand' || location === 'leftHand') {
      return {
        position: [0, 0.04, 0.12],
        rotation: [0, isLeft ? -25 : 25, 0],
        scale: [0.46, 0.46, 0.46],
      };
    }
    return { position: [0, 0, 0], rotation: [0, 0, 0], scale: [0.85, 0.85, 0.85] };
  }

  // 6c. Official Mojang 3D Lantern / Soul Lantern (models/block/template_lantern.json)
  if (shape === 'lantern') {
    if (location === 'rightHand' || location === 'leftHand') {
      return {
        position: [0, -0.14, 0.13],
        rotation: [10, 0, 0],
        scale: [0.68, 0.68, 0.68],
      };
    }
    return { position: [0, 0, 0], rotation: [0, 0, 0], scale: [0.85, 0.85, 0.85] };
  }

  // 7. Official Mojang 3D Held Blocks (`models/block/block.json` & `heavy_core.json`)
  // Heavy Core uses official 0.5 scale; Beds use compact 0.30 scale; standard blocks use 0.375 scale + ±45° isometric yaw!
  // On location === 'head', CustomHeadLayer centers the block directly OVER Steve's head (y = -0.25 from headAnchor)!
  if (
    assetDef.category === 'blocks' ||
    shape === 'block_cube' ||
    shape === 'block_chest' ||
    shape === 'block_bed' ||
    shape === 'block_heavy_core' ||
    shape === 'block_beacon' ||
    shape === 'block_enchanting_table' ||
    shape === 'block_anvil' ||
    shape === 'block_dragon_egg' ||
    shape === 'block_slab' ||
    shape === 'block_stairs' ||
    shape === 'block_log' ||
    shape === 'block_door' ||
    shape === 'block_cross'
  ) {
    if (location === 'rightHand' || location === 'leftHand') {
      if (shape === 'block_cross') {
        return {
          position: [0, 0.04, 0.09],
          rotation: [12, isLeft ? -18 : 18, 0],
          scale: [0.58, 0.58, 0.58],
        };
      }
      if (shape === 'block_heavy_core') {
        return {
          position: [0, 0.02, 0.12],
          rotation: [-15, isLeft ? -45 : 45, 0],
          scale: [0.5, 0.5, 0.5],
        };
      }
      if (shape === 'block_bed') {
        return {
          position: [0, -0.02, 0.14],
          rotation: [-15, isLeft ? -45 : 45, 0],
          scale: [0.3, 0.3, 0.3],
        };
      }
      return {
        position: [0, 0.02, 0.12],
        rotation: [-15, isLeft ? -45 : 45, 0],
        scale: [0.375, 0.375, 0.375],
      };
    }
    if (location === 'head') {
      return {
        position: [0, -0.25, 0],
        rotation: [0, 0, 0],
        scale: [0.62, 0.62, 0.62],
      };
    }
    return { position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1] };
  }

  // 7b. Spherical Throwable Charges (Fire Charge, Wind Charge, Snowball):
  // Seated snugly IN the fist/palm rather than dangling below the wrist!
  if (shape === 'orb') {
    if (location === 'rightHand' || location === 'leftHand') {
      return {
        position: [0, 0.05, 0.08],
        rotation: [6, isLeft ? -14 : 14, 0],
        scale: [0.56, 0.56, 0.56],
      };
    }
    return { position: [0, 0, 0], rotation: [0, 0, 0], scale: [0.56, 0.56, 0.56] };
  }

  // 8. Official Mojang Generated Flat Items (models/item/generated.json)
  // Totem of Undying, Ender Pearl, Nether Star, Golden Apple, Potions, Food, Gems, Ingots, Books, Buckets:
  // Seated snugly in front of the fist (+Y = +0.05, +Z = +0.08) so items never dangle awkwardly below the wrist!
  if (location === 'rightHand' || location === 'leftHand') {
    return {
      position: [0, 0.05, 0.08],
      rotation: [8, 0, 0],
      scale: baseScale,
    };
  }
  return { position: [0, 0, 0], rotation: [0, 0, 0], scale: baseScale };
}

/**
 * Computes an arm-pose-aware official hold transform so Shields stay upright facing enemies
 * when blocking/fighting, and raised-arm items (Golden Apple, Totem, Ender Pearl, Potions,
 * Fire/Wind Charge, Torches, Lanterns, Held Blocks) stay upright instead of tipping upside-down!
 */
export function computePoseAwareHoldTransform(
  assetDef: Pick<CatalogAssetDef, 'shapeType' | 'category' | 'defaultScale'>,
  location: AttachmentLocation,
  armBone?: { rotation: Vec3; bend?: number } | null
): OfficialHoldTransform {
  const base = getOfficialItemHoldTransform(assetDef, location);
  if (!armBone || (location !== 'rightHand' && location !== 'leftHand')) {
    return base;
  }

  const isLeft = location === 'leftHand';
  const armRotX = armBone.rotation[0] ?? 0;
  const armRotY = armBone.rotation[1] ?? 0;
  const armRotZ = armBone.rotation[2] ?? 0;
  const armBend = Math.max(0, Math.min(130, armBone.bend ?? 0));
  // Effective wrist pitch in degrees (negative = raised forward/upward toward +Z/+Y)
  const effectivePitch = armRotX - armBend;
  const shape = assetDef.shapeType;

  // Exact parent wrist orientation in character-body space: R_arm(XYZ) * R_elbowBend(-bend, X)
  const solveLocalEulerFromDesiredCharSpace = (
    desiredPitchDeg: number,
    desiredYawDeg: number,
    desiredRollDeg: number
  ): Vec3 => {
    const qArm = new THREE.Quaternion().setFromEuler(
      new THREE.Euler(
        THREE.MathUtils.degToRad(armRotX),
        THREE.MathUtils.degToRad(armRotY),
        THREE.MathUtils.degToRad(armRotZ),
        'XYZ'
      )
    );
    const qBend = new THREE.Quaternion().setFromEuler(
      new THREE.Euler(THREE.MathUtils.degToRad(-armBend), 0, 0, 'XYZ')
    );
    const qWrist = qArm.multiply(qBend);

    // Character-space target orientation: yaw around vertical Y first, then pitch X, then roll Z
    const qDesired = new THREE.Quaternion().setFromEuler(
      new THREE.Euler(
        THREE.MathUtils.degToRad(desiredPitchDeg),
        THREE.MathUtils.degToRad(desiredYawDeg),
        THREE.MathUtils.degToRad(desiredRollDeg),
        'YXZ'
      )
    );
    const qLocal = qWrist.invert().multiply(qDesired);
    const euler = new THREE.Euler().setFromQuaternion(qLocal, 'XYZ');
    return [
      Math.round(THREE.MathUtils.radToDeg(euler.x) * 10) / 10,
      Math.round(THREE.MathUtils.radToDeg(euler.y) * 10) / 10,
      Math.round(THREE.MathUtils.radToDeg(euler.z) * 10) / 10,
    ];
  };

  // 1. Official Shield blocking / combat auto-leveling:
  // Keeps the shield 100% plumb vertical (0° tilt/lean) with the FRONT iron-rimmed plate facing forward!
  if (shape === 'shield') {
    if (effectivePitch < -18) {
      const desiredYaw = isLeft
        ? Math.max(8, Math.min(30, 18 + armRotY * 0.25))
        : Math.max(-30, Math.min(-8, -18 + armRotY * 0.25));
      return {
        position: [isLeft ? 0.03 : -0.03, 0.04, 0.05],
        rotation: solveLocalEulerFromDesiredCharSpace(0, desiredYaw, 0),
        scale: [...base.scale] as Vec3,
      };
    }
    return base;
  }

  // 2. Melee weapons & tools (Swords, Axes, Pickaxes, Hoes, Shovels, Maces, Spears, Tridents):
  // Applies natural combat wrist flex so raised arms thrust blades/axes/spears FORWARD at enemies
  // instead of tipping backwards over the character's head, while overhead victory poses lift heroically skyward!
  const isMeleeWeapon =
    shape === 'sword' ||
    shape === 'axe' ||
    shape === 'pickaxe' ||
    shape === 'shovel' ||
    shape === 'hoe' ||
    shape === 'mace' ||
    shape === 'spear' ||
    shape === 'trident' ||
    shape === 'rod' ||
    shape === 'fishing_rod' ||
    shape === 'spyglass';

  if (isMeleeWeapon && effectivePitch < -24) {
    const raiseMag = -effectivePitch;
    const desiredPitchOffset =
      raiseMag <= 112
        ? -((raiseMag - 24) / 88) * 18
        : -(18 + Math.min(1, (raiseMag - 112) / 55) * 36);
    const desiredCharPitch = base.rotation[0] + desiredPitchOffset;
    const desiredCharYaw = Math.max(-28, Math.min(28, base.rotation[1] + armRotY * 0.42));
    const desiredCharRoll = Math.max(-16, Math.min(16, armRotZ * 0.25));
    return {
      position: [...base.position] as Vec3,
      rotation: solveLocalEulerFromDesiredCharSpace(
        desiredCharPitch,
        desiredCharYaw,
        desiredCharRoll
      ),
      scale: [...base.scale] as Vec3,
    };
  }

  // 3. Ranged weapons & 3D firearms (Bow, Crossbow, Tactical 3D Guns):
  // Keeps barrels and drawn bow staves level & dead-on target instead of shooting into the sky!
  if ((shape === 'bow' || shape === 'crossbow' || shape === 'gun_3d') && effectivePitch < -20) {
    const desiredCharYaw = Math.max(-32, Math.min(32, base.rotation[1] + armRotY * 0.45));
    return {
      position: [...base.position] as Vec3,
      rotation: solveLocalEulerFromDesiredCharSpace(base.rotation[0], desiredCharYaw, 0),
      scale: [...base.scale] as Vec3,
    };
  }

  // 4. Upright hand-held consumables, orbs, torches, lanterns, crystals & blocks:
  // Keeps Golden Apples, Totems, Torches, Ender Pearls, Potions, Charges & Blocks strictly upright with zero sideways tilt!
  const needsUprightCounterPitch =
    shape === 'apple' ||
    shape === 'food' ||
    shape === 'totem' ||
    shape === 'pearl' ||
    shape === 'potion' ||
    shape === 'star' ||
    shape === 'orb' ||
    shape === 'gem' ||
    shape === 'ingot' ||
    shape === 'book' ||
    shape === 'bucket' ||
    shape === 'compass' ||
    shape === 'rocket' ||
    shape === 'torch' ||
    shape === 'lantern' ||
    shape === 'end_crystal' ||
    assetDef.category === 'blocks' ||
    shape.startsWith('block_');

  if (needsUprightCounterPitch && effectivePitch < -20) {
    const yawOffset = Math.max(-24, Math.min(24, armRotY * 0.35));
    const desiredCharYaw = base.rotation[1] + yawOffset;
    return {
      position: [...base.position] as Vec3,
      rotation: solveLocalEulerFromDesiredCharSpace(base.rotation[0], desiredCharYaw, 0),
      scale: [...base.scale] as Vec3,
    };
  }

  return base;
}

export const ASSET_CATALOG: CatalogAssetDef[] = buildCatalog();

export function getCatalogAssetById(id: string): CatalogAssetDef | undefined {
  return ASSET_CATALOG.find((a) => a.id === id);
}

// =========================================================================
// Official Mojang Entity/Block Texture Loader for Shield, Torch & Chest
// =========================================================================

const catalogTexCache = new Map<string, THREE.Texture>();
const catalogTexLoader = new THREE.TextureLoader();
const catalogTexListeners = new Set<() => void>();

export function onOfficialCatalogTextureLoaded(listener: () => void): () => void {
  catalogTexListeners.add(listener);
  return () => catalogTexListeners.delete(listener);
}

function loadOfficialCatalogTexture(relativePath: string): THREE.Texture | null {
  if (typeof document === 'undefined') return null;
  const cached = catalogTexCache.get(relativePath);
  if (cached) return cached;

  const tex = catalogTexLoader.load(mojangTextureUrl(relativePath), (loaded) => {
    loaded.magFilter = THREE.NearestFilter;
    loaded.minFilter = THREE.NearestFilter;
    loaded.colorSpace = THREE.SRGBColorSpace;
    loaded.generateMipmaps = false;
    loaded.needsUpdate = true;
    catalogTexListeners.forEach((fn) => fn());
  });
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = false;
  catalogTexCache.set(relativePath, tex);
  return tex;
}

/**
 * Builds the exact official Mojang `models/block/template_torch.json` 2x10x2 pixel box
 * with exact UV rects cropped straight from 16x16 `block/torch.png` / `block/soul_torch.png`.
 */
export function buildOfficialTorchBoxGeometry(): THREE.BoxGeometry {
  const px = 1 / 16;
  const geo = new THREE.BoxGeometry(2 * px, 10 * px, 2 * px);
  const uv = new Float32Array(48);

  const setFace = (faceIdx: number, u0Px: number, v0Px: number, u1Px: number, v1Px: number) => {
    const u0 = u0Px / 16 + 0.0005;
    const u1 = u1Px / 16 - 0.0005;
    const vTop = 1 - v0Px / 16 - 0.0005;
    const vBot = 1 - v1Px / 16 + 0.0005;
    const o = faceIdx * 8;
    uv[o] = u0; uv[o + 1] = vTop;
    uv[o + 2] = u1; uv[o + 3] = vTop;
    uv[o + 4] = u0; uv[o + 5] = vBot;
    uv[o + 6] = u1; uv[o + 7] = vBot;
  };

  // Three.js BoxGeometry face indices: 0=+X, 1=-X, 2=+Y(top), 3=-Y(bottom), 4=+Z, 5=-Z
  setFace(0, 7, 6, 9, 16); // Right side (flame top -> wood bottom)
  setFace(1, 7, 6, 9, 16); // Left side
  setFace(2, 7, 6, 9, 8);  // Top glowing flame tip
  setFace(3, 7, 14, 9, 16); // Bottom wood base
  setFace(4, 7, 6, 9, 16); // Front side
  setFace(5, 7, 6, 9, 16); // Back side

  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geo;
}

/**
 * Builds an official Mojang `ShieldModel.java` UV-mapped BoxGeometry (plate or handle) on 64x64 texture.
 */
function buildOfficialEntityUvBox(
  wPx: number,
  hPx: number,
  dPx: number,
  u: number,
  v: number,
  texW = 64,
  texH = 64
): THREE.BoxGeometry {
  const px = 1 / 16;
  const geo = new THREE.BoxGeometry(wPx * px, hPx * px, dPx * px);
  const uvArr = computeMinecraftBoxUVArray({ u, v, w: wPx, h: hPx, d: dPx }, texW, texH);
  geo.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));
  return geo;
}

export interface MojangModelFaceUVs {
  east: [number, number, number, number];
  west: [number, number, number, number];
  up: [number, number, number, number];
  down: [number, number, number, number];
  south: [number, number, number, number];
  north: [number, number, number, number];
}

/**
 * Pure converter from ANY official Mojang block model JSON element
 * (`from: [x1,y1,z1]`, `to: [x2,y2,z2]` in [0..16] pixel space + per-face UV rects)
 * to a Three.js BoxGeometry with exact pixel-accurate UVs!
 */
export function buildMojangModelBoxGeometry(
  from: Vec3,
  to: Vec3,
  faceUvs: MojangModelFaceUVs,
  texW = 16,
  texH = 16
): THREE.BoxGeometry {
  const px = 1 / 16;
  const w = Math.max(0.01, to[0] - from[0]) * px;
  const h = Math.max(0.01, to[1] - from[1]) * px;
  const d = Math.max(0.01, to[2] - from[2]) * px;
  const geo = new THREE.BoxGeometry(w, h, d);
  const uv = new Float32Array(48);

  const ordered: Array<[number, number, number, number]> = [
    faceUvs.east,  // 0: +X
    faceUvs.west,  // 1: -X
    faceUvs.up,    // 2: +Y
    faceUvs.down,  // 3: -Y
    faceUvs.south, // 4: +Z
    faceUvs.north, // 5: -Z
  ];

  const epsU = 0.0005;
  const epsV = 0.0005;
  for (let i = 0; i < 6; i++) {
    const [x1, y1, x2, y2] = ordered[i];
    const u0 = x1 / texW + epsU;
    const u1 = x2 / texW - epsU;
    const vTop = 1 - y1 / texH - epsV;
    const vBot = 1 - y2 / texH + epsV;
    const o = i * 8;
    uv[o] = u0;     uv[o + 1] = vTop;
    uv[o + 2] = u1; uv[o + 3] = vTop;
    uv[o + 4] = u0; uv[o + 5] = vBot;
    uv[o + 6] = u1; uv[o + 7] = vBot;
  }

  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geo;
}

function positionMojangElementMesh(mesh: THREE.Mesh, from: Vec3, to: Vec3, yCenterOffset = 0) {
  const px = 1 / 16;
  mesh.position.set(
    ((from[0] + to[0]) * 0.5 - 8) * px,
    ((from[1] + to[1]) * 0.5 - 8) * px + yCenterOffset,
    ((from[2] + to[2]) * 0.5 - 8) * px
  );
  mesh.castShadow = true;
  mesh.receiveShadow = true;
}

// =========================================================================
// True-Color Pixel-Art 16x16 Block Texture Engine + Official JAR Override
// =========================================================================

const blockTexCache = new Map<string, THREE.CanvasTexture>();

function makePixelCanvas(
  size: number,
  drawFn: (ctx: CanvasRenderingContext2D) => void,
  cacheKey: string
): THREE.CanvasTexture {
  const existing = blockTexCache.get(cacheKey);
  if (existing) return existing;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  drawFn(ctx);
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  blockTexCache.set(cacheKey, tex);
  return tex;
}

function drawNoisePixels(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  w: number,
  h: number,
  palette: string[],
  seed: number
) {
  for (let y = y0; y < y0 + h; y++) {
    for (let x = x0; x < x0 + w; x++) {
      // Proper 2D integer hash (Murmur3 finalizer) so 16x16 Minecraft pixels never stripe!
      let n = (Math.imul(x + 37, 374761393) + Math.imul(y + 17, 668265263) + Math.imul(seed + 1, 1442695041)) | 0;
      n = Math.imul(n ^ (n >>> 13), 1274126177);
      n = (n ^ (n >>> 16)) >>> 0;
      ctx.fillStyle = palette[n % palette.length];
      ctx.fillRect(x, y, 1, 1);
    }
  }
}

function makeLambertMat(
  tex: THREE.Texture,
  options?: { transparent?: boolean; alphaTest?: number; emissiveHex?: number }
): THREE.MeshLambertMaterial {
  // Crop vertical animated Mojang block strips (e.g., lava_still 16x320, water_still 16x512, prismarine 16x64)
  // to Frame 0 (top square tile) so blocks never look stretched vertically!
  const img = tex.image as { width?: number; height?: number; naturalWidth?: number; naturalHeight?: number } | undefined;
  const w = img?.naturalWidth || img?.width || 0;
  const h = img?.naturalHeight || img?.height || 0;
  if (w > 0 && h > w && tex.repeat.y === 1) {
    const ratio = w / h;
    tex.repeat.set(1, ratio);
    tex.offset.set(0, 1 - ratio);
    tex.needsUpdate = true;
  }
  const hasEmissive = Boolean(options?.emissiveHex);
  return new THREE.MeshLambertMaterial({
    map: tex,
    color: 0xffffff,
    transparent: options?.transparent ?? false,
    alphaTest: options?.alphaTest ?? 0,
    // Self-illuminate using the official Mojang texture itself so Lava, Shroomlight,
    // Sea Lantern, Glowstone, Magma, Lanterns & Crying Obsidian keep 100% authentic pixel colors!
    emissive: hasEmissive ? new THREE.Color(0xffffff) : new THREE.Color(0x000000),
    emissiveMap: hasEmissive ? tex : null,
    emissiveIntensity: hasEmissive ? 0.48 : 0,
  });
}

/**
 * Resolves 6 official Minecraft face materials [+X, -X, +Y, -Y, +Z, -Z] for any block key.
 * ALWAYS checks the user's imported official Minecraft JAR / Resource Pack first!
 * Falls back to faithful 16x16 Minecraft-style pixel art with exact true-color MeshLambertMaterial.
 */
export function getBlockFaceMaterials(
  blockKey: string,
  officialLookup?: OfficialTextureLookup | null,
  textureOverride?: THREE.Texture | null
): THREE.MeshLambertMaterial[] {
  if (textureOverride) {
    textureOverride.magFilter = THREE.NearestFilter;
    textureOverride.minFilter = THREE.NearestFilter;
    textureOverride.colorSpace = THREE.SRGBColorSpace;
    const mat = makeLambertMat(textureOverride);
    return [mat, mat, mat, mat, mat, mat];
  }

  const getOfficial = (texKey: string, tintHex?: string) =>
    officialLookup?.getBlockTexture?.(texKey, tintHex) ?? null;

  // 1. Multi-face official Minecraft blocks (Grass, TNT, Crafting Table, Furnace, Bookshelf, Oak Log)
  if (blockKey === 'grass_block') {
    const offTop = getOfficial('grass_block_top', '#79C05A');
    const offSide = getOfficial('grass_block_side', '#GRASS_OVERLAY#79C05A') ?? getOfficial('grass_block_side');
    const offBot = getOfficial('dirt');

    const top =
      offTop ??
      makePixelCanvas(16, (ctx) => {
        drawNoisePixels(ctx, 0, 0, 16, 16, ['#79C05A', '#6AB34D', '#85CC65', '#61A645'], 101);
      }, 'blk_grass_top_v2');
    const side =
      offSide ??
      makePixelCanvas(16, (ctx) => {
        drawNoisePixels(ctx, 0, 0, 16, 16, ['#866043', '#7A563B', '#936B4C', '#6C4A32'], 102);
        const overhang = [4, 5, 3, 4, 6, 4, 3, 5, 4, 6, 3, 4, 5, 3, 4, 5];
        for (let x = 0; x < 16; x++) {
          for (let y = 0; y < overhang[x]; y++) {
            ctx.fillStyle = y === overhang[x] - 1 ? '#57963D' : y % 2 === 0 ? '#79C05A' : '#69AE4C';
            ctx.fillRect(x, y, 1, 1);
          }
        }
      }, 'blk_grass_side_v2');
    const bot =
      offBot ??
      makePixelCanvas(16, (ctx) => {
        drawNoisePixels(ctx, 0, 0, 16, 16, ['#866043', '#7A563B', '#936B4C', '#6C4A32'], 103);
      }, 'blk_dirt_v2');

    const mSide = makeLambertMat(side);
    return [mSide, mSide, makeLambertMat(top), makeLambertMat(bot), mSide, mSide];
  }

  if (blockKey === 'tnt') {
    const top =
      getOfficial('tnt_top') ??
      makePixelCanvas(16, (ctx) => {
        ctx.fillStyle = '#C93A2B';
        ctx.fillRect(0, 0, 16, 16);
        for (let x = 0; x < 16; x += 2) {
          ctx.fillStyle = x % 4 === 0 ? '#A1271B' : '#DF4B3B';
          ctx.fillRect(x, 0, 1, 16);
        }
        ctx.fillStyle = '#33363C';
        ctx.fillRect(6, 6, 4, 4);
      }, 'blk_tnt_top_v2');
    const bot = getOfficial('tnt_bottom') ?? top;
    const side =
      getOfficial('tnt_side') ??
      makePixelCanvas(16, (ctx) => {
        for (let x = 0; x < 16; x++) {
          ctx.fillStyle = x % 3 === 0 ? '#B52B1E' : x % 2 === 0 ? '#D93D2D' : '#C73324';
          ctx.fillRect(x, 0, 1, 16);
        }
        ctx.fillStyle = '#EFEFEF';
        ctx.fillRect(0, 5, 16, 6);
        ctx.fillStyle = '#18181B';
        // T
        ctx.fillRect(2, 6, 3, 1); ctx.fillRect(3, 7, 1, 3);
        // N
        ctx.fillRect(6, 6, 1, 4); ctx.fillRect(7, 7, 1, 1); ctx.fillRect(8, 8, 1, 1); ctx.fillRect(9, 6, 1, 4);
        // T
        ctx.fillRect(11, 6, 3, 1); ctx.fillRect(12, 7, 1, 3);
      }, 'blk_tnt_side_v2');
    const mSide = makeLambertMat(side);
    return [mSide, mSide, makeLambertMat(top), makeLambertMat(bot), mSide, mSide];
  }

  if (blockKey === 'crafting_table') {
    const top =
      getOfficial('crafting_table_top') ??
      makePixelCanvas(16, (ctx) => {
        ctx.fillStyle = '#8B5E34';
        ctx.fillRect(0, 0, 16, 16);
        ctx.fillStyle = '#B88754';
        ctx.fillRect(1, 1, 14, 14);
        ctx.fillStyle = '#4B2E16';
        ctx.fillRect(5, 2, 1, 12); ctx.fillRect(10, 2, 1, 12);
        ctx.fillRect(2, 5, 12, 1); ctx.fillRect(2, 10, 12, 1);
      }, 'blk_craft_top_v2');
    const front =
      getOfficial('crafting_table_front') ??
      makePixelCanvas(16, (ctx) => {
        drawNoisePixels(ctx, 0, 0, 16, 16, ['#A87747', '#9A6B3E', '#B58452'], 301);
        ctx.fillStyle = '#5E3D20';
        ctx.fillRect(0, 0, 16, 2); ctx.fillRect(0, 14, 16, 2);
        ctx.fillStyle = '#CBD5E1';
        ctx.fillRect(3, 4, 2, 7); ctx.fillRect(10, 4, 3, 4);
        ctx.fillStyle = '#475569';
        ctx.fillRect(11, 8, 1, 4);
      }, 'blk_craft_front_v2');
    const side = getOfficial('crafting_table_side') ?? front;
    const bot = getOfficial('oak_planks') ?? front;
    const mSide = makeLambertMat(side);
    return [mSide, mSide, makeLambertMat(top), makeLambertMat(bot), makeLambertMat(front), mSide];
  }

  if (blockKey === 'furnace') {
    const top =
      getOfficial('furnace_top') ??
      makePixelCanvas(16, (ctx) => {
        drawNoisePixels(ctx, 0, 0, 16, 16, ['#82868D', '#767A81', '#8E9299'], 311);
        ctx.fillStyle = '#52555B';
        ctx.fillRect(0, 0, 16, 1); ctx.fillRect(0, 15, 16, 1);
      }, 'blk_furnace_top');
    const side =
      getOfficial('furnace_side') ??
      makePixelCanvas(16, (ctx) => {
        drawNoisePixels(ctx, 0, 0, 16, 16, ['#787C83', '#6C7077', '#858990'], 312);
        ctx.fillStyle = '#4E5258';
        ctx.fillRect(0, 4, 16, 1); ctx.fillRect(0, 11, 16, 1);
      }, 'blk_furnace_side');
    const front =
      getOfficial('furnace_front') ??
      makePixelCanvas(16, (ctx) => {
        drawNoisePixels(ctx, 0, 0, 16, 16, ['#787C83', '#6C7077', '#858990'], 313);
        ctx.fillStyle = '#25272C';
        ctx.fillRect(3, 2, 10, 4);
        ctx.fillRect(4, 9, 8, 5);
        ctx.fillStyle = '#444850';
        ctx.fillRect(3, 6, 10, 1);
      }, 'blk_furnace_front');
    const mSide = makeLambertMat(side);
    const mTop = makeLambertMat(top);
    return [mSide, mSide, mTop, mTop, makeLambertMat(front), mSide];
  }

  if (blockKey === 'bookshelf') {
    const top =
      getOfficial('oak_planks') ??
      makePixelCanvas(16, (ctx) => {
        drawNoisePixels(ctx, 0, 0, 16, 16, ['#A88751', '#9E7D48', '#B4935B'], 321);
        ctx.fillStyle = '#7A5E32';
        ctx.fillRect(0, 3, 16, 1); ctx.fillRect(0, 7, 16, 1); ctx.fillRect(0, 11, 16, 1); ctx.fillRect(0, 15, 16, 1);
      }, 'blk_oak_planks_v2');
    const side =
      getOfficial('bookshelf') ??
      makePixelCanvas(16, (ctx) => {
        ctx.fillStyle = '#9D7B47';
        ctx.fillRect(0, 0, 16, 16);
        ctx.fillStyle = '#4A331C';
        ctx.fillRect(0, 2, 16, 5); ctx.fillRect(0, 9, 16, 5);
        const bookCols = ['#B91C1C', '#2563EB', '#15803D', '#CA8A04', '#7E22CE', '#9A3412', '#0F766E'];
        for (let row = 0; row < 2; row++) {
          const yBase = row === 0 ? 2 : 9;
          for (let x = 1; x < 15; x += 2) {
            ctx.fillStyle = bookCols[(x + row * 3) % bookCols.length];
            ctx.fillRect(x, yBase, 2, 5);
            ctx.fillStyle = 'rgba(255,255,255,0.22)';
            ctx.fillRect(x, yBase + 1, 2, 1);
          }
        }
      }, 'blk_bookshelf_v2');
    const mSide = makeLambertMat(side);
    const mTop = makeLambertMat(top);
    return [mSide, mSide, mTop, mTop, mSide, mSide];
  }

  if (blockKey === 'oak_log') {
    const end =
      getOfficial('oak_log_top') ??
      makePixelCanvas(16, (ctx) => {
        ctx.fillStyle = '#6B4E2E';
        ctx.fillRect(0, 0, 16, 16);
        ctx.fillStyle = '#C99F6B';
        ctx.fillRect(2, 2, 12, 12);
        ctx.fillStyle = '#A87D4B';
        ctx.fillRect(4, 4, 8, 8);
        ctx.fillStyle = '#C99F6B';
        ctx.fillRect(6, 6, 4, 4);
      }, 'blk_log_end_v2');
    const bark =
      getOfficial('oak_log') ??
      makePixelCanvas(16, (ctx) => {
        for (let x = 0; x < 16; x++) {
          ctx.fillStyle = x % 3 === 0 ? '#573F25' : x % 2 === 0 ? '#6E5233' : '#7D5E3B';
          ctx.fillRect(x, 0, 1, 16);
        }
        drawNoisePixels(ctx, 0, 0, 16, 16, ['rgba(0,0,0,0.14)', 'rgba(255,255,255,0.04)', 'rgba(0,0,0,0)'], 401);
      }, 'blk_log_bark_v2');
    const mBark = makeLambertMat(bark);
    const mEnd = makeLambertMat(end);
    return [mBark, mBark, mEnd, mEnd, mBark, mBark];
  }

  if (blockKey === 'sandstone') {
    const top =
      getOfficial('sandstone_top') ??
      makePixelCanvas(16, (ctx) => {
        drawNoisePixels(ctx, 0, 0, 16, 16, ['#E2D6A4', '#D7C893', '#EBE0B3'], 420);
      }, 'blk_sandstone_top');
    const side =
      getOfficial('sandstone') ??
      makePixelCanvas(16, (ctx) => {
        drawNoisePixels(ctx, 0, 0, 16, 16, ['#D9CA96', '#CEBE89', '#E2D4A3'], 421);
        ctx.fillStyle = '#E8DCA9';
        ctx.fillRect(0, 0, 16, 4);
        ctx.fillStyle = '#B5A470';
        ctx.fillRect(0, 4, 16, 1);
      }, 'blk_sandstone_side');
    const mSide = makeLambertMat(side);
    const mTop = makeLambertMat(top);
    return [mSide, mSide, mTop, mTop, mSide, mSide];
  }

  if (blockKey === 'chest') {
    const chestSide =
      getOfficial('chest_side') ??
      makePixelCanvas(16, (ctx) => {
        // Warm Minecraft oak chest body with dark oak outer frame and lid seam
        drawNoisePixels(ctx, 0, 0, 16, 16, ['#B37D36', '#A5712E', '#BE8840', '#966527'], 431);
        ctx.fillStyle = '#3C2710';
        ctx.fillRect(0, 0, 16, 1); ctx.fillRect(0, 15, 16, 1);
        ctx.fillRect(0, 0, 1, 16); ctx.fillRect(15, 0, 1, 16);
        ctx.fillRect(0, 5, 16, 1); // lid seam
        ctx.fillStyle = '#6E491B';
        ctx.fillRect(1, 1, 14, 1); ctx.fillRect(1, 14, 14, 1);
        ctx.fillRect(1, 1, 1, 14); ctx.fillRect(14, 1, 1, 14);
        ctx.fillStyle = '#855823';
        ctx.fillRect(2, 9, 12, 1); ctx.fillRect(2, 12, 12, 1);
      }, 'blk_chest_side_v2');
    const chestTop =
      getOfficial('chest_top') ??
      makePixelCanvas(16, (ctx) => {
        drawNoisePixels(ctx, 0, 0, 16, 16, ['#B8823B', '#AA7632', '#C38D44'], 432);
        ctx.fillStyle = '#3C2710';
        ctx.fillRect(0, 0, 16, 1); ctx.fillRect(0, 15, 16, 1);
        ctx.fillRect(0, 0, 1, 16); ctx.fillRect(15, 0, 1, 16);
        ctx.fillStyle = '#6E491B';
        ctx.fillRect(1, 1, 14, 1); ctx.fillRect(1, 14, 14, 1);
        ctx.fillRect(1, 1, 1, 14); ctx.fillRect(14, 1, 1, 14);
        ctx.fillStyle = '#8A5D26';
        ctx.fillRect(2, 5, 12, 1); ctx.fillRect(2, 10, 12, 1);
      }, 'blk_chest_top_v2');
    const chestFront =
      getOfficial('chest_front') ??
      makePixelCanvas(16, (ctx) => {
        drawNoisePixels(ctx, 0, 0, 16, 16, ['#B37D36', '#A5712E', '#BE8840', '#966527'], 433);
        ctx.fillStyle = '#3C2710';
        ctx.fillRect(0, 0, 16, 1); ctx.fillRect(0, 15, 16, 1);
        ctx.fillRect(0, 0, 1, 16); ctx.fillRect(15, 0, 1, 16);
        ctx.fillRect(0, 5, 16, 1); // lid seam
        ctx.fillStyle = '#6E491B';
        ctx.fillRect(1, 1, 14, 1); ctx.fillRect(1, 14, 14, 1);
        ctx.fillRect(1, 1, 1, 14); ctx.fillRect(14, 1, 1, 14);
        // Classic Minecraft silver-iron front latch clasp
        ctx.fillStyle = '#3B3F46';
        ctx.fillRect(6, 3, 4, 5);
        ctx.fillStyle = '#D4D9E1';
        ctx.fillRect(7, 4, 2, 3);
        ctx.fillStyle = '#8B929E';
        ctx.fillRect(7, 6, 2, 1);
      }, 'blk_chest_front_v2');
    const mSide = makeLambertMat(chestSide);
    const mTop = makeLambertMat(chestTop);
    return [mSide, mSide, mTop, mTop, makeLambertMat(chestFront), mSide];
  }

  // 1b. Additional Official Multi-Face Mojang Blocks (Logs, Podzol, Mycelium, Deepslate, Ancient Debris, Nether/End, Functional)
  const multiFaceSpecs: Record<
    string,
    { side: string; top: string; bottom?: string; front?: string; emissiveHex?: number }
  > = {
    spruce_log: { side: 'spruce_log', top: 'spruce_log_top' },
    birch_log: { side: 'birch_log', top: 'birch_log_top' },
    jungle_log: { side: 'jungle_log', top: 'jungle_log_top' },
    acacia_log: { side: 'acacia_log', top: 'acacia_log_top' },
    cherry_log: { side: 'cherry_log', top: 'cherry_log_top' },
    dark_oak_log: { side: 'dark_oak_log', top: 'dark_oak_log_top' },
    mangrove_log: { side: 'mangrove_log', top: 'mangrove_log_top' },
    bamboo_block: { side: 'bamboo_block', top: 'bamboo_block_top' },
    crimson_stem: { side: 'crimson_stem', top: 'crimson_stem_top' },
    warped_stem: { side: 'warped_stem', top: 'warped_stem_top' },
    cactus: { side: 'cactus_side', top: 'cactus_top', bottom: 'cactus_bottom' },
    stripped_oak_log: { side: 'stripped_oak_log', top: 'stripped_oak_log_top' },
    stripped_spruce_log: { side: 'stripped_spruce_log', top: 'stripped_spruce_log_top' },
    stripped_birch_log: { side: 'stripped_birch_log', top: 'stripped_birch_log_top' },
    stripped_cherry_log: { side: 'stripped_cherry_log', top: 'stripped_cherry_log_top' },
    stripped_dark_oak_log: { side: 'stripped_dark_oak_log', top: 'stripped_dark_oak_log_top' },
    stripped_acacia_log: { side: 'stripped_acacia_log', top: 'stripped_acacia_log_top' },
    dirt_path: { side: 'dirt_path_side', top: 'dirt_path_top', bottom: 'dirt' },
    polished_basalt: { side: 'polished_basalt_side', top: 'polished_basalt_top' },
    podzol: { side: 'podzol_side', top: 'podzol_top', bottom: 'dirt' },
    mycelium: { side: 'mycelium_side', top: 'mycelium_top', bottom: 'dirt' },
    deepslate: { side: 'deepslate', top: 'deepslate_top' },
    ancient_debris: { side: 'ancient_debris_side', top: 'ancient_debris_top' },
    blackstone: { side: 'blackstone', top: 'blackstone_top' },
    basalt: { side: 'basalt_side', top: 'basalt_top' },
    crimson_nylium: { side: 'crimson_nylium_side', top: 'crimson_nylium', bottom: 'netherrack' },
    warped_nylium: { side: 'warped_nylium_side', top: 'warped_nylium', bottom: 'netherrack' },
    purpur_pillar: { side: 'purpur_pillar', top: 'purpur_pillar_top' },
    sculk_catalyst: { side: 'sculk_catalyst_side', top: 'sculk_catalyst_top', bottom: 'sculk' },
    carved_pumpkin: { side: 'pumpkin_side', top: 'pumpkin_top', front: 'carved_pumpkin' },
    jack_o_lantern: { side: 'pumpkin_side', top: 'pumpkin_top', front: 'jack_o_lantern', emissiveHex: 0xffa030 },
    pumpkin: { side: 'pumpkin_side', top: 'pumpkin_top' },
    melon: { side: 'melon_side', top: 'melon_top' },
    hay_block: { side: 'hay_block_side', top: 'hay_block_top' },
    honey_block: { side: 'honey_block_side', top: 'honey_block_top' },
    barrel: { side: 'barrel_side', top: 'barrel_top' },
    respawn_anchor: { side: 'respawn_anchor_side4', top: 'respawn_anchor_top', emissiveHex: 0x7c3aed },
    furnace_on: { side: 'furnace_side', top: 'furnace_top', front: 'furnace_front_on', emissiveHex: 0xf97316 },
    blast_furnace: { side: 'blast_furnace_side', top: 'blast_furnace_top', front: 'blast_furnace_front_on', emissiveHex: 0xf97316 },
    smoker: { side: 'smoker_side', top: 'smoker_top', front: 'smoker_front_on', emissiveHex: 0xf97316 },
    smithing_table: { side: 'smithing_table_side', top: 'smithing_table_top', front: 'smithing_table_front', bottom: 'dark_oak_planks' },
    cartography_table: { side: 'cartography_table_side1', top: 'cartography_table_top', bottom: 'dark_oak_planks' },
    fletching_table: { side: 'fletching_table_side', top: 'fletching_table_top', front: 'fletching_table_front', bottom: 'birch_planks' },
    loom: { side: 'loom_side', top: 'loom_top', front: 'loom_front', bottom: 'oak_planks' },
    enchanting_table: { side: 'enchanting_table_side', top: 'enchanting_table_top', bottom: 'enchanting_table_bottom' },
    anvil: { side: 'anvil', top: 'anvil_top', bottom: 'anvil' },
    trial_spawner: { side: 'trial_spawner_side_active', top: 'trial_spawner_top_active', emissiveHex: 0xf97316 },
    vault: { side: 'vault_side_on', top: 'vault_top', front: 'vault_front_on', emissiveHex: 0x38bdf8 },
    jukebox: { side: 'jukebox_side', top: 'jukebox_top', bottom: 'jukebox_side' },
    observer: { side: 'observer_side', top: 'observer_top', front: 'observer_front' },
    piston: { side: 'piston_side', top: 'piston_top', bottom: 'piston_bottom' },
    sticky_piston: { side: 'piston_side', top: 'piston_top_sticky', bottom: 'piston_bottom' },
    dispenser: { side: 'furnace_side', top: 'furnace_top', front: 'dispenser_front' },
    dropper: { side: 'furnace_side', top: 'furnace_top', front: 'dropper_front' },
    target: { side: 'target_side', top: 'target_top' },
    command_block: { side: 'command_block_side', top: 'command_block_side', front: 'command_block_front', emissiveHex: 0x22c55e },
    lodestone: { side: 'lodestone_side', top: 'lodestone_top' },
    end_portal_frame: { side: 'end_portal_frame_side', top: 'end_portal_frame_top', bottom: 'end_stone' },
    bone_block: { side: 'bone_block_side', top: 'bone_block_top' },
    dried_kelp_block: { side: 'dried_kelp_side', top: 'dried_kelp_top' },
    beehive: { side: 'beehive_side', top: 'beehive_end', front: 'beehive_front_honey' },
    bee_nest: { side: 'bee_nest_side', top: 'bee_nest_top', front: 'bee_nest_front_honey' },
    ochre_froglight: { side: 'ochre_froglight_side', top: 'ochre_froglight_top', emissiveHex: 0xfef08a },
    verdant_froglight: { side: 'verdant_froglight_side', top: 'verdant_froglight_top', emissiveHex: 0x86efac },
    pearlescent_froglight: { side: 'pearlescent_froglight_side', top: 'pearlescent_froglight_top', emissiveHex: 0xf0abfc },
    quartz_block: { side: 'quartz_block_side', top: 'quartz_block_top' },
  };

  const mf = multiFaceSpecs[blockKey];
  if (mf) {
    const offSide = getOfficial(mf.side);
    const offTop = getOfficial(mf.top) ?? offSide;
    const offBot = mf.bottom ? getOfficial(mf.bottom) ?? offTop : offTop;
    const offFront = mf.front ? getOfficial(mf.front) ?? offSide : offSide;
    if (offSide && offTop && offBot && offFront) {
      const mSide = makeLambertMat(offSide);
      const mTop = makeLambertMat(offTop);
      const mBot = makeLambertMat(offBot);
      const mFront = makeLambertMat(offFront, { emissiveHex: mf.emissiveHex });
      return [mSide, mSide, mTop, mBot, mFront, mSide];
    }
  }

  // 2. Check Official Texture Registry for single-texture blocks (all 160+ official Mojang blocks!)
  const tintHex =
    blockKey === 'oak_leaves'
      ? '#59983B'
      : blockKey === 'spruce_leaves'
        ? '#4B7A4B'
        : blockKey === 'birch_leaves'
          ? '#6EA84B'
          : blockKey === 'water_block'
            ? '#3F76E4'
            : undefined;
  const officialKeyMap: Record<string, string> = {
    stone_slab: 'stone_bricks',
    oak_stairs: 'oak_planks',
    oak_door: 'oak_planks',
    snow_block: 'snow',
    quartz_block: 'quartz_block_side',
    redstone_lamp: 'redstone_lamp_on',
    copper_bulb: 'copper_bulb_lit',
    magma_block: 'magma',
    water_block: 'water_still',
    lava_block: 'lava_still',
    bone_block: 'bone_block_side',
    basalt: 'basalt_side',
    lantern: 'lantern_block',
    soul_lantern: 'soul_lantern_block',
    moss_carpet: 'moss_block',
    ochre_froglight: 'ochre_froglight_side',
    verdant_froglight: 'verdant_froglight_side',
    pearlescent_froglight: 'pearlescent_froglight_side',
  };
  const lookupKey = officialKeyMap[blockKey] ?? blockKey;
  const officialSingle = getOfficial(lookupKey, tintHex);
  if (officialSingle) {
    const isAlphaCutout =
      blockKey === 'glass' ||
      blockKey === 'spawner' ||
      blockKey === 'copper_grate' ||
      blockKey === 'lantern' ||
      blockKey === 'soul_lantern' ||
      blockKey === 'torch' ||
      blockKey === 'soul_torch' ||
      blockKey.includes('leaves');
    const isTranslucent =
      blockKey === 'ice' ||
      blockKey === 'slime_block' ||
      blockKey === 'water_block' ||
      blockKey === 'nether_portal' ||
      blockKey === 'tinted_glass' ||
      blockKey.endsWith('_stained_glass');
    const emissiveLookup: Record<string, number> = {
      glowstone: 0xf59e0b,
      sea_lantern: 0x67e8f9,
      shroomlight: 0xfb923c,
      redstone_lamp: 0xfbbf24,
      copper_bulb: 0xfde047,
      magma_block: 0xea580c,
      magma: 0xea580c,
      lava_block: 0xf97316,
      lantern: 0xffb347,
      soul_lantern: 0x38e8ff,
      torch: 0xffa73b,
      soul_torch: 0x38e8ff,
      crying_obsidian: 0x9333ea,
      ochre_froglight: 0xfef08a,
      verdant_froglight: 0x86efac,
      pearlescent_froglight: 0xf0abfc,
      beacon: 0x67e8f9,
      nether_portal: 0xa855f7,
    };
    const mat = makeLambertMat(officialSingle, {
      transparent: isAlphaCutout || isTranslucent,
      alphaTest: isAlphaCutout ? 0.4 : 0,
      emissiveHex: emissiveLookup[blockKey],
    });
    if (isTranslucent) {
      mat.opacity = blockKey === 'nether_portal' ? 0.82 : 0.72;
    }
    return [mat, mat, mat, mat, mat, mat];
  }

  // 3. Built-in authentic 16x16 Minecraft block pixel textures
  const isGlass = blockKey === 'glass';
  const isLeaves = blockKey === 'oak_leaves';
  const singleTex = makePixelCanvas(16, (ctx) => {
    switch (blockKey) {
      case 'dirt':
        drawNoisePixels(ctx, 0, 0, 16, 16, ['#866043', '#7A563B', '#946C4D', '#6C4A32'], 501);
        break;
      case 'stone':
        drawNoisePixels(ctx, 0, 0, 16, 16, ['#7F8388', '#74787D', '#8A8E93', '#6B6F74'], 502);
        break;
      case 'deepslate':
        drawNoisePixels(ctx, 0, 0, 16, 16, ['#4D5057', '#42444B', '#595C64', '#393B41'], 515);
        break;
      case 'cobblestone':
        drawNoisePixels(ctx, 0, 0, 16, 16, ['#767A81', '#8B8F96', '#5B5F65', '#9CA0A7'], 503);
        ctx.fillStyle = '#42454A';
        ctx.fillRect(0, 4, 16, 1); ctx.fillRect(0, 10, 16, 1);
        ctx.fillRect(6, 0, 1, 5); ctx.fillRect(11, 5, 1, 6); ctx.fillRect(4, 11, 1, 5);
        break;
      case 'stone_bricks':
      case 'stone_slab':
        drawNoisePixels(ctx, 0, 0, 16, 16, ['#7F8389', '#75797F', '#8B8F95'], 504);
        ctx.fillStyle = '#4B4F55';
        ctx.fillRect(0, 7, 16, 1); ctx.fillRect(0, 15, 16, 1);
        ctx.fillRect(7, 0, 1, 8); ctx.fillRect(15, 0, 1, 8);
        ctx.fillRect(3, 8, 1, 8); ctx.fillRect(11, 8, 1, 8);
        break;
      case 'oak_planks':
      case 'oak_stairs':
      case 'oak_door':
        drawNoisePixels(ctx, 0, 0, 16, 16, ['#A98751', '#9F7E48', '#B4925B', '#91713F'], 505);
        ctx.fillStyle = '#73572C';
        ctx.fillRect(0, 3, 16, 1); ctx.fillRect(0, 7, 16, 1); ctx.fillRect(0, 11, 16, 1); ctx.fillRect(0, 15, 16, 1);
        ctx.fillRect(7, 0, 1, 4); ctx.fillRect(12, 4, 1, 4); ctx.fillRect(4, 8, 1, 4); ctx.fillRect(10, 12, 1, 4);
        break;
      case 'spruce_planks':
        drawNoisePixels(ctx, 0, 0, 16, 16, ['#725432', '#684B2B', '#7C5D39', '#5D4325'], 516);
        ctx.fillStyle = '#49331B';
        ctx.fillRect(0, 3, 16, 1); ctx.fillRect(0, 7, 16, 1); ctx.fillRect(0, 11, 16, 1); ctx.fillRect(0, 15, 16, 1);
        ctx.fillRect(6, 0, 1, 4); ctx.fillRect(11, 4, 1, 4); ctx.fillRect(3, 8, 1, 4); ctx.fillRect(9, 12, 1, 4);
        break;
      case 'oak_leaves':
        drawNoisePixels(ctx, 0, 0, 16, 16, ['#59983B', '#4A842F', '#67A847', '#386A22'], 517);
        ctx.clearRect(2, 3, 1, 1); ctx.clearRect(11, 2, 1, 1); ctx.clearRect(6, 9, 1, 1); ctx.clearRect(13, 12, 1, 1);
        break;
      case 'bricks':
        ctx.fillStyle = '#C9C4BA';
        ctx.fillRect(0, 0, 16, 16);
        for (let row = 0; row < 4; row++) {
          const offset = (row % 2) * 4;
          for (let bx = -4; bx < 16; bx += 8) {
            ctx.fillStyle = (bx + row) % 3 === 0 ? '#8E4333' : '#9F4D3B';
            ctx.fillRect(bx + offset, row * 4, 7, 3);
          }
        }
        break;
      case 'sand':
        drawNoisePixels(ctx, 0, 0, 16, 16, ['#DFD2A1', '#D6C792', '#E7DCAD', '#CCB982'], 518);
        break;
      case 'glass':
        ctx.clearRect(0, 0, 16, 16);
        ctx.fillStyle = 'rgba(186, 230, 253, 0.25)';
        ctx.fillRect(1, 1, 14, 14);
        ctx.fillStyle = '#CBE7F5';
        ctx.fillRect(0, 0, 16, 1); ctx.fillRect(0, 15, 16, 1);
        ctx.fillRect(0, 0, 1, 16); ctx.fillRect(15, 0, 1, 16);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(3, 2, 2, 1); ctx.fillRect(2, 3, 1, 2);
        ctx.fillRect(11, 12, 2, 1); ctx.fillRect(12, 11, 1, 2);
        break;
      case 'netherrack':
        drawNoisePixels(ctx, 0, 0, 16, 16, ['#6A2B2B', '#5B2222', '#7A3535', '#4B1B1B'], 519);
        break;
      case 'nether_bricks':
        ctx.fillStyle = '#1D0E11';
        ctx.fillRect(0, 0, 16, 16);
        for (let row = 0; row < 4; row++) {
          const offset = (row % 2) * 4;
          for (let bx = -4; bx < 16; bx += 8) {
            ctx.fillStyle = '#361B20';
            ctx.fillRect(bx + offset, row * 4, 7, 3);
          }
        }
        break;
      case 'glowstone':
        drawNoisePixels(ctx, 0, 0, 16, 16, ['#F7CA5E', '#D89E36', '#FFE599', '#8E5F1B'], 520);
        break;
      case 'quartz_block':
        ctx.fillStyle = '#ECE8DF';
        ctx.fillRect(0, 0, 16, 16);
        ctx.fillStyle = '#DDD7CA';
        ctx.fillRect(0, 0, 16, 1); ctx.fillRect(0, 15, 16, 1);
        ctx.fillRect(0, 0, 1, 16); ctx.fillRect(15, 0, 1, 16);
        break;
      case 'snow_block':
        drawNoisePixels(ctx, 0, 0, 16, 16, ['#F2F8FA', '#E7F1F5', '#FFFFFF'], 521);
        break;
      case 'diamond_block':
        ctx.fillStyle = '#1AB7AE';
        ctx.fillRect(0, 0, 16, 16);
        ctx.fillStyle = '#4EECE0';
        ctx.fillRect(1, 1, 14, 14);
        ctx.fillStyle = '#A5F9F2';
        ctx.fillRect(2, 2, 10, 3); ctx.fillRect(2, 2, 3, 10);
        ctx.fillStyle = '#16A39B';
        ctx.fillRect(4, 13, 10, 1);
        break;
      case 'emerald_block':
        ctx.fillStyle = '#0F8E47';
        ctx.fillRect(0, 0, 16, 16);
        ctx.fillStyle = '#18C964';
        ctx.fillRect(2, 2, 12, 12);
        ctx.fillStyle = '#6EE7B7';
        ctx.fillRect(4, 4, 8, 8);
        ctx.fillStyle = '#10B981';
        ctx.fillRect(6, 6, 4, 4);
        break;
      case 'gold_block':
        ctx.fillStyle = '#C28A14';
        ctx.fillRect(0, 0, 16, 16);
        ctx.fillStyle = '#F8CE3B';
        ctx.fillRect(1, 1, 14, 14);
        ctx.fillStyle = '#FEF08A';
        ctx.fillRect(2, 2, 10, 2); ctx.fillRect(2, 2, 2, 10);
        break;
      case 'obsidian':
        drawNoisePixels(ctx, 0, 0, 16, 16, ['#1C122B', '#281B3D', '#150D21', '#3B235C'], 509);
        break;
      case 'crying_obsidian':
        drawNoisePixels(ctx, 0, 0, 16, 16, ['#1C122B', '#281B3D', '#150D21', '#3B235C'], 529);
        ctx.fillStyle = '#A855F7';
        ctx.fillRect(2, 3, 2, 4); ctx.fillRect(10, 2, 2, 5); ctx.fillRect(6, 9, 3, 4);
        ctx.fillStyle = '#E879F9';
        ctx.fillRect(2, 4, 1, 2); ctx.fillRect(11, 3, 1, 2);
        break;
      case 'iron_block':
        ctx.fillStyle = '#C4CBD4';
        ctx.fillRect(0, 0, 16, 16);
        ctx.fillStyle = '#E4E8EE';
        ctx.fillRect(1, 1, 14, 14);
        ctx.fillStyle = '#F8FAFC';
        ctx.fillRect(2, 2, 10, 2); ctx.fillRect(2, 2, 2, 10);
        break;
      case 'end_stone':
        drawNoisePixels(ctx, 0, 0, 16, 16, ['#DDDFA5', '#CFD293', '#E7E9B7', '#BFC282'], 531);
        break;
      case 'white_wool':
        drawNoisePixels(ctx, 0, 0, 16, 16, ['#E9ECEF', '#DFE3E8', '#F2F4F7', '#D4D9E0'], 532);
        break;
      case 'red_wool':
        drawNoisePixels(ctx, 0, 0, 16, 16, ['#B02E26', '#9F261F', '#C1362D', '#8C1F19'], 533);
        break;
      case 'blue_wool':
        drawNoisePixels(ctx, 0, 0, 16, 16, ['#3C44AA', '#323A98', '#4A52BD', '#2A3082'], 534);
        break;
      case 'bedrock':
        drawNoisePixels(ctx, 0, 0, 16, 16, ['#222428', '#545861', '#383B42', '#17191C'], 510);
        break;
      case 'diamond_ore':
      case 'emerald_ore': {
        drawNoisePixels(ctx, 0, 0, 16, 16, ['#7E838A', '#737880', '#8A8F96'], 511);
        const gem = blockKey === 'diamond_ore' ? '#38E0D2' : '#10B981';
        const hi = blockKey === 'diamond_ore' ? '#A5F3FC' : '#6EE7B7';
        ctx.fillStyle = gem;
        ctx.fillRect(3, 3, 3, 2); ctx.fillRect(10, 4, 3, 3);
        ctx.fillRect(5, 10, 4, 2); ctx.fillRect(11, 11, 2, 3);
        ctx.fillStyle = hi;
        ctx.fillRect(4, 3, 1, 1); ctx.fillRect(11, 5, 1, 1); ctx.fillRect(6, 10, 1, 1);
        break;
      }
      default: {
        // Authentic palette fallback for colored terracotta, concrete, planks, deepslate, blackstone, copper, stained glass
        const fallbackPalettes: Record<string, [string, string, string]> = {
          cobbled_deepslate: ['#4A4D54', '#393C44', '#585C65'],
          deepslate_tiles: ['#393C44', '#2C2F36', '#464A54'],
          deepslate_bricks: ['#474A52', '#3A3D45', '#545861'],
          blackstone: ['#2A252E', '#1F1B24', '#37313D'],
          polished_blackstone_bricks: ['#2F2934', '#231E28', '#3B3442'],
          gilded_blackstone: ['#2A252E', '#D97706', '#3B3442'],
          smooth_basalt: ['#46474D', '#38393F', '#55575F'],
          basalt: ['#4E4F54', '#3D3E43', '#5E6066'],
          tuff: ['#6C6E67', '#5D5F59', '#7B7D75'],
          andesite: ['#888A8C', '#7A7C7E', '#97999B'],
          granite: ['#9A6B59', '#8A5D4C', '#AA7966'],
          diorite: ['#BDBEC2', '#A8AAAE', '#D2D3D6'],
          mud_bricks: ['#8E6D53', '#7A5C44', '#A07E62'],
          packed_mud: ['#8E6D53', '#7D5E46', '#9D7A5E'],
          red_nether_bricks: ['#4F0B10', '#3C070B', '#641117'],
          oxidized_copper: ['#52A388', '#428A72', '#64B89C'],
          copper_block: ['#C26A3E', '#A85831', '#D67B4D'],
          prismarine_bricks: ['#63AB9E', '#519488', '#75BFB2'],
          dark_prismarine: ['#335B4E', '#26473C', '#416F60'],
          sculk: ['#0B242E', '#071B23', '#14B8A6'],
          end_stone_bricks: ['#E2E4AE', '#D0D39A', '#ECEEC0'],
          quartz_bricks: ['#E7E2D8', '#D8D2C6', '#F2EEE6'],
          mushroom_stem: ['#CFC9BE', '#BEB7AA', '#DFD9CE'],
          bone_block: ['#E8E4D3', '#D6D1BC', '#F4F1E5'],
          terracotta: ['#985E43', '#875138', '#A96B4F'],
          orange_terracotta: ['#A15325', '#8E461D', '#B56130'],
          blue_terracotta: ['#4A3B5B', '#3C2F4B', '#58476B'],
          red_terracotta: ['#8F3D2E', '#7C3225', '#A14939'],
          yellow_terracotta: ['#BA8523', '#A4731B', '#CC9631'],
          green_terracotta: ['#4C532A', '#3D4321', '#5B6334'],
          brown_terracotta: ['#4D3323', '#3E281B', '#5D3E2B'],
          pink_terracotta: ['#A14E4E', '#8D4141', '#B35D5D'],
          white_terracotta: ['#D1B2A1', '#C09F8D', '#E0C3B3'],
          purple_terracotta: ['#764656', '#643A48', '#885365'],
          magenta_terracotta: ['#95586C', '#81495B', '#A8677C'],
          cyan_terracotta: ['#565B5B', '#474C4C', '#666B6B'],
          birch_planks: ['#C8B87E', '#B7A76E', '#D8C98F'],
          dark_oak_planks: ['#432B14', '#35210E', '#53361B'],
          acacia_planks: ['#AD5D32', '#994F28', '#BF6B3D'],
          mangrove_planks: ['#763631', '#632B27', '#89423C'],
          cherry_planks: ['#E4B2BC', '#D49FA9', '#F0C3CC'],
          bamboo_planks: ['#C6AF53', '#B29C44', '#D7C062'],
          crimson_planks: ['#6B3049', '#59253B', '#7D3B57'],
          warped_planks: ['#2B6E68', '#215A55', '#36827B'],
          stripped_crimson_stem: ['#89395A', '#742E4B', '#9D456A'],
          stripped_warped_stem: ['#399693', '#2E7E7B', '#46ABA8'],
          stripped_dark_oak_log: ['#4E3924', '#3E2D1B', '#5F462D'],
          stripped_spruce_log: ['#755936', '#634A2B', '#876841'],
          stripped_birch_log: ['#C7B67A', '#B5A368', '#D7C78C'],
          stripped_mangrove_log: ['#77362F', '#642B25', '#8A423A'],
          stripped_cherry_log: ['#DF95A4', '#CC8291', '#EDA7B5'],
          stripped_jungle_log: ['#AB8454', '#987346', '#BD9564'],
          stripped_bamboo_block: ['#C5AF52', '#B19B42', '#D6C062'],
          black_concrete: ['#111319', '#0B0C11', '#1B1E27'],
          white_concrete: ['#CFD5D6', '#BDC4C6', '#DFE4E5'],
          yellow_concrete: ['#F1AF15', '#DA9C0F', '#F7BF38'],
          cyan_concrete: ['#157788', '#0F6372', '#1D8B9E'],
          white_stained_glass: ['#E2E8F0', '#CBD5E1', '#F8FAFC'],
          gray_stained_glass: ['#475569', '#334155', '#64748B'],
          light_gray_stained_glass: ['#94A3B8', '#64748B', '#CBD5E1'],
          black_stained_glass: ['#1E293B', '#0F172A', '#334155'],
          yellow_stained_glass: ['#FACC15', '#EAB308', '#FEF08A'],
          purple_stained_glass: ['#9333EA', '#7E22CE', '#C084FC'],
          blue_stained_glass: ['#2563EB', '#1D4ED8', '#60A5FA'],
          red_stained_glass: ['#DC2626', '#B91C1C', '#F87171'],
          lime_stained_glass: ['#65A30D', '#4D7C0F', '#A3E635'],
          shroomlight: ['#F2994A', '#DC7E2D', '#FBBF24'],
          sea_lantern: ['#A5F3FC', '#67E8F9', '#ECFEFF'],
          amethyst_block: ['#9B5DE5', '#7E3AF2', '#C084FC'],
          moss_block: ['#597D27', '#48681E', '#6B9332'],
          podzol: ['#6A4624', '#58391C', '#7C542D'],
          mycelium: ['#7E6E78', '#6C5D67', '#90808A'],
        };
        const pal = fallbackPalettes[blockKey] ?? ['#64748B', '#73839B', '#58667B'];
        drawNoisePixels(ctx, 0, 0, 16, 16, pal, 599 + blockKey.length * 13);
      }
    }
  }, `blk_v2_${blockKey}`);

  const isStainedGlass = blockKey.endsWith('_stained_glass');
  const m = makeLambertMat(singleTex, {
    transparent: isGlass || isLeaves || isStainedGlass,
    alphaTest: isLeaves ? 0.5 : 0,
    emissiveHex:
      blockKey === 'glowstone'
        ? 0xf59e0b
        : blockKey === 'sea_lantern'
          ? 0x67e8f9
          : blockKey === 'shroomlight'
            ? 0xfb923c
            : undefined,
  });
  if (isStainedGlass) {
    m.opacity = 0.72;
  }
  return [m, m, m, m, m, m];
}

/**
 * Builds an authentic official-scale 3D Minecraft asset mesh:
 * - Handheld Weapons/Tools/Items use the official Mojang `ItemModelGenerator` 16x16 pixel-sprite extruder
 *   (pulling directly from imported official Minecraft JAR / Resource Pack PNGs whenever loaded!).
 * - Blocks use exact 16x16x16 pixel (1.0 block) geometry with per-face official textures & true-color MeshLambertMaterial.
 */
export function buildCatalogAssetMesh(
  assetDef: CatalogAssetDef,
  blockState?: BlockStateOptions,
  textureOverride?: THREE.Texture | null,
  officialLookup?: OfficialTextureLookup | null,
  options?: { muzzleFlash?: boolean }
): THREE.Group {
  const group = new THREE.Group();
  group.name = assetDef.name;
  const px = 1 / 16;

  // 0a. 3D Voxel Firearms & Spark Blasters
  if (assetDef.shapeType === 'gun_3d') {
    return build3DVoxelGunMesh(assetDef.id, {
      muzzleFlash: options?.muzzleFlash ?? assetDef.defaultMuzzleFlash ?? false,
    });
  }

  // 0b. Official Mojang 3D Wearable Ender Dragon Head (entity/enderdragon/dragon.png 256x256)
  if (assetDef.shapeType === 'head_dragon') {
    const tex = textureOverride ?? loadOfficialCatalogTexture('entity/enderdragon/dragon.png');
    const mat = new THREE.MeshLambertMaterial({ map: tex ?? undefined, color: 0xffffff });

    // Cranium 16x16x16 at UV (112, 30)
    const cranium = new THREE.Mesh(buildOfficialEntityUvBox(16, 16, 16, 112, 30, 256, 256), mat);
    cranium.castShadow = true;
    cranium.receiveShadow = true;

    // Upper snout 12x5x16 at UV (176, 44) extending forward (+Z)
    const snout = new THREE.Mesh(buildOfficialEntityUvBox(12, 5, 16, 176, 44, 256, 256), mat);
    snout.position.set(0, -1.5 * px, 14 * px);
    snout.castShadow = true;
    snout.receiveShadow = true;

    // Lower jaw 12x4x16 at UV (176, 65) hinged slightly open (+14 deg)
    const jawPivot = new THREE.Group();
    jawPivot.position.set(0, -4.5 * px, 6 * px);
    jawPivot.rotation.x = THREE.MathUtils.degToRad(14);
    const jaw = new THREE.Mesh(buildOfficialEntityUvBox(12, 4, 16, 176, 65, 256, 256), mat);
    jaw.position.set(0, -1.5 * px, 8 * px);
    jaw.castShadow = true;
    jaw.receiveShadow = true;
    jawPivot.add(jaw);

    // 2 Nostrils 2x2x4 at UV (112, 0)
    const nostrilL = new THREE.Mesh(buildOfficialEntityUvBox(2, 2, 4, 112, 0, 256, 256), mat);
    nostrilL.position.set(3.5 * px, 1.5 * px, 19 * px);
    const nostrilR = new THREE.Mesh(buildOfficialEntityUvBox(2, 2, 4, 112, 0, 256, 256), mat);
    nostrilR.position.set(-3.5 * px, 1.5 * px, 19 * px);

    // 2 Rear Horns / Ears 2x4x6 at UV (0, 0)
    const hornL = new THREE.Mesh(buildOfficialEntityUvBox(2, 4, 6, 0, 0, 256, 256), mat);
    hornL.position.set(4 * px, 9.5 * px, -2 * px);
    const hornR = new THREE.Mesh(buildOfficialEntityUvBox(2, 4, 6, 0, 0, 256, 256), mat);
    hornR.position.set(-4 * px, 9.5 * px, -2 * px);

    group.add(cranium, snout, jawPivot, nostrilL, nostrilR, hornL, hornR);
    return group;
  }

  // 0c. Official Mojang 3D Wearable Mob Heads (Creeper, Skeleton, Wither Skeleton, Zombie, Piglin)
  if (assetDef.shapeType === 'head_mob') {
    const headSpecs: Record<string, { path: string; texW: number; texH: number; isPiglin?: boolean }> = {
      creeper_head: { path: 'entity/creeper/creeper.png', texW: 64, texH: 32 },
      skeleton_skull: { path: 'entity/skeleton/skeleton.png', texW: 64, texH: 32 },
      wither_skeleton_skull: { path: 'entity/skeleton/wither_skeleton.png', texW: 64, texH: 32 },
      zombie_head: { path: 'entity/zombie/zombie.png', texW: 64, texH: 64 },
      piglin_head: { path: 'entity/piglin/piglin.png', texW: 64, texH: 64, isPiglin: true },
    };
    const spec = headSpecs[assetDef.id] ?? headSpecs.creeper_head;
    const tex = textureOverride ?? loadOfficialCatalogTexture(spec.path);
    const mat = new THREE.MeshLambertMaterial({ map: tex ?? undefined, color: 0xffffff });

    if (spec.isPiglin) {
      // Piglin head 10x8x8 UV(0,0) scaled to 1.18x to fit cleanly over Steve's 8x8x8 head
      const headBox = new THREE.Mesh(buildOfficialEntityUvBox(10, 8, 8, 0, 0, 64, 64), mat);
      headBox.scale.setScalar(1.16);
      headBox.castShadow = true;
      headBox.receiveShadow = true;

      const snout = new THREE.Mesh(buildOfficialEntityUvBox(4, 4, 1, 31, 1, 64, 64), mat);
      snout.scale.setScalar(1.16);
      snout.position.set(0, -1.8 * px, 5.1 * px);

      const earL = new THREE.Mesh(buildOfficialEntityUvBox(1, 5, 4, 51, 6, 64, 64), mat);
      earL.scale.setScalar(1.16);
      earL.position.set(6.2 * px, 0.5 * px, 0);
      earL.rotation.z = THREE.MathUtils.degToRad(-28);

      const earR = new THREE.Mesh(buildOfficialEntityUvBox(1, 5, 4, 39, 6, 64, 64), mat);
      earR.scale.setScalar(1.16);
      earR.position.set(-6.2 * px, 0.5 * px, 0);
      earR.rotation.z = THREE.MathUtils.degToRad(28);

      group.add(headBox, snout, earL, earR);
      return group;
    }

    // Standard 8x8x8 Mob Head scaled to 1.20x (9.6px) so it wraps cleanly over Steve's 8px head + hat overlay
    const headMesh = new THREE.Mesh(
      buildOfficialEntityUvBox(8, 8, 8, 0, 0, spec.texW, spec.texH),
      mat
    );
    headMesh.scale.setScalar(1.2);
    headMesh.castShadow = true;
    headMesh.receiveShadow = true;
    group.add(headMesh);
    return group;
  }

  const tier =
    assetDef.materialTier && assetDef.materialTier !== 'special'
      ? TIER_COLORS[assetDef.materialTier]
      : {
          main: assetDef.previewColor,
          light: '#FFFFFF',
          dark: assetDef.previewAccent,
          handle: '#704F2C',
        };

  // 0. Official Mojang 3D Torch / Soul Torch (exact models/block/template_torch.json 2x10x2 UV box!)
  if (assetDef.shapeType === 'torch') {
    const isSoul = assetDef.id === 'soul_torch';
    const relPath = isSoul ? 'block/soul_torch.png' : 'block/torch.png';
    const tex = textureOverride ?? loadOfficialCatalogTexture(relPath);
    const geo = buildOfficialTorchBoxGeometry();
    const mat = new THREE.MeshLambertMaterial({
      map: tex ?? undefined,
      color: 0xffffff,
      emissive: new THREE.Color(isSoul ? '#0EA5E9' : '#EA580C'),
      emissiveIntensity: 0.28,
    });
    const mesh = new THREE.Mesh(geo, mat);
    // Wooden handle gripped near bottom (y=0 inside fist -> almost no stick pokes below, flame rises cleanly UP!)
    mesh.position.set(0, 4.2 * px, 0);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    return group;
  }

  // 1. Official Mojang 3D Shield (exact ShieldModel.java 64x64 UV plate + handle on entity/shield_base_nopattern.png!)
  if (assetDef.shapeType === 'shield') {
    const tex = textureOverride ?? loadOfficialCatalogTexture('entity/shield_base_nopattern.png');
    const mat = new THREE.MeshLambertMaterial({
      map: tex ?? undefined,
      color: 0xffffff,
    });
    // Handle (2x6x6 at UV 26,0) centered at local origin (0,0,0) so the hand grips it directly!
    const handleMesh = new THREE.Mesh(
      buildOfficialEntityUvBox(2, 6, 6, 26, 0, 64, 64),
      mat
    );
    handleMesh.position.set(0, 0, 0);
    handleMesh.castShadow = true;
    handleMesh.receiveShadow = true;

    // Front shield plate (12x22x1 at UV 0,0) sits right in front of the handle (+Z face outward!)
    const plateMesh = new THREE.Mesh(
      buildOfficialEntityUvBox(12, 22, 1, 0, 0, 64, 64),
      mat
    );
    plateMesh.position.set(0, 0, 3.5 * px);
    plateMesh.castShadow = true;
    plateMesh.receiveShadow = true;

    group.add(handleMesh, plateMesh);
    return group;
  }

  // 1b. Official Mojang 3D End Crystal (`EndCrystalRenderer.java` on `entity/end_crystal/end_crystal.png` 128x64!)
  if (assetDef.shapeType === 'end_crystal') {
    const tex = textureOverride ?? loadOfficialCatalogTexture('entity/end_crystal/end_crystal.png');
    const glassMat = new THREE.MeshLambertMaterial({
      map: tex ?? undefined,
      color: 0xffffff,
      transparent: true,
      alphaTest: 0.1,
      side: THREE.DoubleSide,
      emissive: new THREE.Color('#F0ABFC'),
      emissiveIntensity: 0.18,
    });
    const coreMat = new THREE.MeshLambertMaterial({
      map: tex ?? undefined,
      color: 0xffffff,
      emissive: new THREE.Color('#E879F9'),
      emissiveIntensity: 0.65,
    });

    // Outer glass cage (UV 0,0 on 128x64: 16x16x16 texture region)
    const outerGeo = new THREE.BoxGeometry(12 * px, 12 * px, 12 * px);
    outerGeo.setAttribute(
      'uv',
      new THREE.BufferAttribute(computeMinecraftBoxUVArray({ u: 0, v: 0, w: 16, h: 16, d: 16 }, 128, 64), 2)
    );
    const outerCube = new THREE.Mesh(outerGeo, glassMat);
    outerCube.rotation.set(0.62, 0.78, 0.25);

    // Middle counter-tilted glass cage (0.875x)
    const midCube = new THREE.Mesh(outerGeo, glassMat);
    midCube.scale.setScalar(0.875);
    midCube.rotation.set(-0.45, -0.52, 0.66);

    // Inner glowing magenta rune core (UV 64,0 on 128x64)
    const coreGeo = new THREE.BoxGeometry(7.8 * px, 7.8 * px, 7.8 * px);
    coreGeo.setAttribute(
      'uv',
      new THREE.BufferAttribute(computeMinecraftBoxUVArray({ u: 64, v: 0, w: 16, h: 16, d: 16 }, 128, 64), 2)
    );
    const coreCube = new THREE.Mesh(coreGeo, coreMat);
    coreCube.rotation.set(0.78, 0.35, -0.42);

    group.add(outerCube, midCube, coreCube);
    return group;
  }

  // 1c. Official Mojang 3D Lantern / Soul Lantern (`models/block/template_lantern.json` on Frame 0 of 16x48 strip!)
  if (assetDef.shapeType === 'lantern') {
    const isSoul = assetDef.id === 'soul_lantern';
    const relPath = isSoul ? 'block/soul_lantern.png' : 'block/lantern.png';
    const tex = textureOverride ?? loadOfficialCatalogTexture(relPath);
    const mat = new THREE.MeshLambertMaterial({
      map: tex ?? undefined,
      color: 0xffffff,
      transparent: true,
      alphaTest: 0.35,
      emissive: new THREE.Color(isSoul ? '#22D3EE' : '#F59E0B'),
      emissiveIntensity: 0.35,
    });
    const chainMat = new THREE.MeshLambertMaterial({
      map: tex ?? undefined,
      color: 0xffffff,
      transparent: true,
      alphaTest: 0.35,
      side: THREE.DoubleSide,
    });

    // Main lantern body [5,0,5]->[11,7,11] mapped to Frame 0 (top 16x16 of 16x48)
    const bodyGeo = buildMojangModelBoxGeometry(
      [5, 0, 5],
      [11, 7, 11],
      {
        east: [0, 2, 6, 9],
        west: [0, 2, 6, 9],
        south: [0, 2, 6, 9],
        north: [0, 2, 6, 9],
        up: [0, 9, 6, 15],
        down: [0, 9, 6, 15],
      },
      16,
      48
    );
    const bodyMesh = new THREE.Mesh(bodyGeo, mat);
    positionMojangElementMesh(bodyMesh, [5, 0, 5], [11, 7, 11], 2.5 * px);

    // Top iron cap [6,7,6]->[10,9,10]
    const capGeo = buildMojangModelBoxGeometry(
      [6, 7, 6],
      [10, 9, 10],
      {
        east: [1, 0, 5, 2],
        west: [1, 0, 5, 2],
        south: [1, 0, 5, 2],
        north: [1, 0, 5, 2],
        up: [1, 10, 5, 14],
        down: [1, 10, 5, 14],
      },
      16,
      48
    );
    const capMesh = new THREE.Mesh(capGeo, mat);
    positionMojangElementMesh(capMesh, [6, 7, 6], [10, 9, 10], 2.5 * px);

    // Crossed top hanging ring [6.5,9,8]->[9.5,11,8]
    const ringGeo = new THREE.PlaneGeometry(3 * px, 2 * px);
    const rUv = new Float32Array([
      11 / 16, 1 - 1 / 48,
      14 / 16, 1 - 1 / 48,
      11 / 16, 1 - 3 / 48,
      14 / 16, 1 - 3 / 48,
    ]);
    ringGeo.setAttribute('uv', new THREE.BufferAttribute(rUv, 2));
    const ringA = new THREE.Mesh(ringGeo, chainMat);
    ringA.position.set(0, 4.5 * px, 0);
    ringA.rotation.y = Math.PI / 4;
    const ringB = new THREE.Mesh(ringGeo, chainMat);
    ringB.position.set(0, 4.5 * px, 0);
    ringB.rotation.y = -Math.PI / 4;

    group.add(bodyMesh, capMesh, ringA, ringB);
    return group;
  }

  // 2. Extruded 16x16 Voxel Items (Official Mojang 1.21.11 / 1.21.4 PNG first, exact XY vs YZ display plane!)
  const isHandheldYZ =
    assetDef.shapeType === 'sword' ||
    assetDef.shapeType === 'axe' ||
    assetDef.shapeType === 'spear' ||
    assetDef.shapeType === 'pickaxe' ||
    assetDef.shapeType === 'shovel' ||
    assetDef.shapeType === 'hoe' ||
    assetDef.shapeType === 'trident' ||
    assetDef.shapeType === 'mace' ||
    assetDef.shapeType === 'arrow' ||
    assetDef.shapeType === 'rod' ||
    assetDef.shapeType === 'fishing_rod' ||
    assetDef.shapeType === 'bow' ||
    assetDef.shapeType === 'crossbow' ||
    assetDef.shapeType === 'spyglass';

  const isGeneratedXY =
    assetDef.shapeType === 'flint_and_steel' ||
    assetDef.shapeType === 'shears' ||
    assetDef.shapeType === 'bucket' ||
    assetDef.shapeType === 'compass' ||
    assetDef.shapeType === 'ingot' ||
    assetDef.shapeType === 'gem' ||
    assetDef.shapeType === 'book' ||
    assetDef.shapeType === 'rocket' ||
    assetDef.shapeType === 'orb' ||
    assetDef.shapeType === 'food' ||
    assetDef.shapeType === 'star' ||
    assetDef.shapeType === 'totem' ||
    assetDef.shapeType === 'pearl' ||
    assetDef.shapeType === 'potion' ||
    assetDef.shapeType === 'apple';

  if (isHandheldYZ || isGeneratedXY) {
    const officialKey = assetDef.officialItemTextureKey ?? assetDef.id;
    const inHandKey = assetDef.inHandItemTextureKey;
    const overrideImg =
      typeof HTMLImageElement !== 'undefined' &&
      textureOverride?.image instanceof HTMLImageElement &&
      textureOverride.image.naturalWidth > 0
        ? textureOverride.image
        : null;
    const officialImg =
      overrideImg ??
      (inHandKey ? officialLookup?.getItemImage?.(inHandKey) : null) ??
      officialLookup?.getItemImage?.(officialKey) ??
      null;

    // Exact pixel-verified pivots matching official Mojang 1.21.11 / 1.21.4 item PNGs
    const computePivot = (w: number, h: number): { pivotX: number; pivotY: number } => {
      if (assetDef.shapeType === 'bow') {
        return { pivotX: w * (5.5 / 16), pivotY: h * (5.5 / 16) };
      }
      if (assetDef.shapeType === 'crossbow') {
        return { pivotX: w * (12.5 / 16), pivotY: h * (12.5 / 16) };
      }
      if (assetDef.shapeType === 'trident') {
        return { pivotX: w * (6.5 / 16), pivotY: h * (9.5 / 16) };
      }
      if (assetDef.shapeType === 'spear') {
        // Verified against official Mojang 1.21.11 32x32 `*_spear_in_hand.png`:
        // Spearhead tip sits at top-left (0,0), shaft runs to butt (31,31); grip at (20,20) inside fist!
        return { pivotX: w * (20 / 32), pivotY: h * (20 / 32) };
      }
      if (isHandheldYZ) {
        return { pivotX: w * (3.0 / 16), pivotY: h * (13.0 / 16) };
      }
      // Generated flat items & orbs (Fire Charge, Wind Charge, Totem, Ender Pearl, Golden Apple, Potion):
      // Centered cleanly right in the palm/fist!
      return { pivotX: w * 0.5, pivotY: h * 0.54 };
    };

    const targetPlane: 'yz' | 'xy' = isHandheldYZ ? 'yz' : 'xy';
    // Fire Charge, Wind Charge, and Snowball get slightly thicker volumetric extrusion so they read cleanly from side angles!
    const extrudeThickness =
      assetDef.shapeType === 'orb'
        ? 2.2 / 16
        : assetDef.shapeType === 'spear'
          ? 1.15 / 16
          : 1 / 16;

    if (officialImg) {
      const w = officialImg.naturalWidth || 16;
      const h = officialImg.naturalHeight || 16;
      const { pivotX, pivotY } = computePivot(w, h);
      const cacheId = overrideImg
        ? `override_item_${overrideImg.src.slice(-48)}_${w}x${h}_${targetPlane}`
        : `official_item_${inHandKey ?? officialKey}_${w}x${h}_${targetPlane}_${assetDef.shapeType}_v2`;
      const spriteMesh = buildExtrudedSpriteMesh(officialImg, cacheId, {
        worldSize: 1.0,
        thickness: extrudeThickness,
        pivotX,
        pivotY,
        plane: targetPlane,
      });
      // Flip `*_spear_in_hand.png` horizontally across YZ (+Z forward!) so top-left spearhead aims FORWARD & UP (+Z, +Y)!
      if (assetDef.shapeType === 'spear') {
        spriteMesh.rotation.y = Math.PI;
        group.add(spriteMesh);
      } else if (assetDef.shapeType === 'axe' || assetDef.shapeType === 'hoe') {
        // Official Mojang axe/hoe sprites put the sharp blade on the TOP-LEFT of the diagonal stick!
        // Flip across YZ (Y=180°) and rotate X=+84° in a wrapper group so the shaft stays forward-up (+Z,+Y)
        // AND the cutting edge faces DEAD FORWARD (+Z) both at rest and when swung overhead!
        spriteMesh.rotation.y = Math.PI;
        const alignGroup = new THREE.Group();
        alignGroup.name = 'axe_hoe_blade_align';
        alignGroup.rotation.x = THREE.MathUtils.degToRad(84);
        alignGroup.add(spriteMesh);
        group.add(alignGroup);
      } else {
        group.add(spriteMesh);
      }
      return group;
    }

    const builtInCanvas = getBuiltInItemSpriteCanvas(assetDef.shapeType, tier);
    if (builtInCanvas) {
      const { pivotX, pivotY } = computePivot(16, 16);
      const spriteMesh = buildExtrudedSpriteMesh(
        builtInCanvas,
        `builtin_item_${assetDef.id}_${targetPlane}`,
        {
          worldSize: 1.0,
          thickness: extrudeThickness,
          pivotX,
          pivotY,
          plane: targetPlane,
        }
      );
      if (assetDef.shapeType === 'axe' || assetDef.shapeType === 'hoe') {
        spriteMesh.rotation.y = Math.PI;
        const alignGroup = new THREE.Group();
        alignGroup.name = 'axe_hoe_blade_align';
        alignGroup.rotation.x = THREE.MathUtils.degToRad(84);
        alignGroup.add(spriteMesh);
        group.add(alignGroup);
      } else {
        group.add(spriteMesh);
      }
      return group;
    }
  }

  // 3. 3D Minecraft Bed
  if (assetDef.shapeType === 'block_bed') {
    const bed = build3DMinecraftBedGroup(assetDef.id);
    group.add(bed);
    return group;
  }

  // 4. Official Mojang 3D Chest / Ender Chest (exact ChestRenderer 64x64 entity texture!)
  if (assetDef.shapeType === 'block_chest') {
    const isEnder = assetDef.id === 'ender_chest';
    const relPath = isEnder ? 'entity/chest/ender.png' : 'entity/chest/normal.png';
    const tex = textureOverride ?? loadOfficialCatalogTexture(relPath);
    const mat = new THREE.MeshLambertMaterial({
      map: tex ?? undefined,
      color: 0xffffff,
    });
    const baseMesh = new THREE.Mesh(
      buildOfficialEntityUvBox(14, 10, 14, 0, 19, 64, 64),
      mat
    );
    baseMesh.position.set(0, -2 * px, 0);
    baseMesh.castShadow = true;
    baseMesh.receiveShadow = true;

    const lidMesh = new THREE.Mesh(
      buildOfficialEntityUvBox(14, 5, 14, 0, 0, 64, 64),
      mat
    );
    lidMesh.position.set(0, 5.5 * px, 0);
    lidMesh.castShadow = true;
    lidMesh.receiveShadow = true;

    const latchMesh = new THREE.Mesh(
      buildOfficialEntityUvBox(2, 4, 1, 0, 0, 64, 64),
      mat
    );
    latchMesh.position.set(0, 2.5 * px, 7.5 * px);
    latchMesh.castShadow = true;
    latchMesh.receiveShadow = true;

    group.add(baseMesh, lidMesh, latchMesh);
    return group;
  }

  // 4b. Official Mojang Heavy Core (`models/block/heavy_core.json`: 8x8x8 box on 16x16 block/heavy_core.png!)
  if (assetDef.shapeType === 'block_heavy_core') {
    const tex =
      textureOverride ??
      officialLookup?.getBlockTexture?.('heavy_core') ??
      loadOfficialCatalogTexture('block/heavy_core.png');
    const mat = new THREE.MeshLambertMaterial({ map: tex ?? undefined, color: 0xffffff });
    const geo = buildMojangModelBoxGeometry(
      [4, 4, 4],
      [12, 12, 12],
      {
        east: [0, 8, 8, 16],
        west: [0, 8, 8, 16],
        south: [0, 8, 8, 16],
        north: [0, 8, 8, 16],
        up: [0, 0, 8, 8],
        down: [8, 0, 16, 8],
      },
      16,
      16
    );
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    return group;
  }

  // 4c. Official Mojang Beacon (`models/block/beacon.json`: outer glass + obsidian base + inner glowing core!)
  if (assetDef.shapeType === 'block_beacon') {
    const glassTex =
      officialLookup?.getBlockTexture?.('glass') ?? loadOfficialCatalogTexture('block/glass.png');
    const obsTex =
      officialLookup?.getBlockTexture?.('obsidian') ?? loadOfficialCatalogTexture('block/obsidian.png');
    const coreTex =
      textureOverride ??
      officialLookup?.getBlockTexture?.('beacon') ??
      loadOfficialCatalogTexture('block/beacon.png');

    // Obsidian base [2, 0.1, 2] -> [14, 3, 14]
    const obsGeo = buildMojangModelBoxGeometry(
      [2, 0.1, 2],
      [14, 3, 14],
      {
        east: [2, 13, 14, 16],
        west: [2, 13, 14, 16],
        south: [2, 13, 14, 16],
        north: [2, 13, 14, 16],
        up: [2, 2, 14, 14],
        down: [2, 2, 14, 14],
      },
      16,
      16
    );
    const obsMesh = new THREE.Mesh(
      obsGeo,
      new THREE.MeshLambertMaterial({ map: obsTex ?? undefined, color: 0xffffff })
    );
    positionMojangElementMesh(obsMesh, [2, 0.1, 2], [14, 3, 14]);

    // Inner glowing Nether Star crystal core [3, 3, 3] -> [13, 14, 13]
    const coreGeo = buildMojangModelBoxGeometry(
      [3, 3, 3],
      [13, 14, 13],
      {
        east: [3, 2, 13, 13],
        west: [3, 2, 13, 13],
        south: [3, 2, 13, 13],
        north: [3, 2, 13, 13],
        up: [3, 3, 13, 13],
        down: [3, 3, 13, 13],
      },
      16,
      16
    );
    const coreMesh = new THREE.Mesh(
      coreGeo,
      new THREE.MeshLambertMaterial({
        map: coreTex ?? undefined,
        color: 0xffffff,
        emissive: new THREE.Color('#67E8F9'),
        emissiveIntensity: 0.55,
      })
    );
    positionMojangElementMesh(coreMesh, [3, 3, 3], [13, 14, 13]);

    // Outer 16x16x16 transparent glass cube
    const glassMesh = new THREE.Mesh(
      new THREE.BoxGeometry(1, 1, 1),
      new THREE.MeshLambertMaterial({
        map: glassTex ?? undefined,
        color: 0xffffff,
        transparent: true,
        alphaTest: 0.1,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    glassMesh.renderOrder = 4;

    group.add(obsMesh, coreMesh, glassMesh);
    return group;
  }

  // 4d. Official Mojang Enchanting Table (`models/block/enchanting_table.json`: 16x12x16!)
  if (assetDef.shapeType === 'block_enchanting_table') {
    const topTex =
      officialLookup?.getBlockTexture?.('enchanting_table_top') ??
      loadOfficialCatalogTexture('block/enchanting_table_top.png');
    const sideTex =
      officialLookup?.getBlockTexture?.('enchanting_table_side') ??
      loadOfficialCatalogTexture('block/enchanting_table_side.png');
    const botTex =
      officialLookup?.getBlockTexture?.('enchanting_table_bottom') ??
      loadOfficialCatalogTexture('block/enchanting_table_bottom.png');
    const geo = buildMojangModelBoxGeometry(
      [0, 0, 0],
      [16, 12, 16],
      {
        east: [0, 4, 16, 16],
        west: [0, 4, 16, 16],
        south: [0, 4, 16, 16],
        north: [0, 4, 16, 16],
        up: [0, 0, 16, 16],
        down: [0, 0, 16, 16],
      },
      16,
      16
    );
    const mSide = new THREE.MeshLambertMaterial({ map: sideTex ?? undefined, color: 0xffffff });
    const mTop = new THREE.MeshLambertMaterial({ map: topTex ?? undefined, color: 0xffffff });
    const mBot = new THREE.MeshLambertMaterial({ map: botTex ?? undefined, color: 0xffffff });
    const mesh = new THREE.Mesh(geo, [mSide, mSide, mTop, mBot, mSide, mSide]);
    positionMojangElementMesh(mesh, [0, 0, 0], [16, 12, 16]);
    group.add(mesh);
    return group;
  }

  // 4e. Official Mojang Anvil (`models/block/template_anvil.json`: 4 stacked boxes!)
  if (assetDef.shapeType === 'block_anvil') {
    const bodyTex =
      officialLookup?.getBlockTexture?.('anvil') ?? loadOfficialCatalogTexture('block/anvil.png');
    const topTex =
      officialLookup?.getBlockTexture?.('anvil_top') ?? loadOfficialCatalogTexture('block/anvil_top.png');
    const mBody = new THREE.MeshLambertMaterial({ map: bodyTex ?? undefined, color: 0xffffff });
    const mTop = new THREE.MeshLambertMaterial({ map: topTex ?? undefined, color: 0xffffff });
    const parts: Array<{ from: Vec3; to: Vec3; useTop?: boolean }> = [
      { from: [2, 0, 2], to: [14, 4, 14] },
      { from: [4, 4, 3], to: [12, 5, 13] },
      { from: [6, 5, 4], to: [10, 10, 12] },
      { from: [3, 10, 0], to: [13, 16, 16], useTop: true },
    ];
    for (const part of parts) {
      const geo = buildMojangModelBoxGeometry(
        part.from,
        part.to,
        {
          east: [part.from[2], 16 - part.to[1], part.to[2], 16 - part.from[1]],
          west: [part.from[2], 16 - part.to[1], part.to[2], 16 - part.from[1]],
          south: [part.from[0], 16 - part.to[1], part.to[0], 16 - part.from[1]],
          north: [part.from[0], 16 - part.to[1], part.to[0], 16 - part.from[1]],
          up: [part.from[0], part.from[2], part.to[0], part.to[2]],
          down: [part.from[0], part.from[2], part.to[0], part.to[2]],
        },
        16,
        16
      );
      const mesh = new THREE.Mesh(
        geo,
        part.useTop ? [mBody, mBody, mTop, mBody, mBody, mBody] : mBody
      );
      positionMojangElementMesh(mesh, part.from, part.to);
      group.add(mesh);
    }
    return group;
  }

  // 4f. Official Mojang Dragon Egg (`models/block/dragon_egg.json`: stacked voxel egg!)
  if (assetDef.shapeType === 'block_dragon_egg') {
    const tex =
      textureOverride ??
      officialLookup?.getBlockTexture?.('dragon_egg') ??
      loadOfficialCatalogTexture('block/dragon_egg.png');
    const mat = new THREE.MeshLambertMaterial({ map: tex ?? undefined, color: 0xffffff });
    const slices: Array<[Vec3, Vec3]> = [
      [[3, 0, 3], [13, 1, 13]],
      [[2, 1, 2], [14, 3, 14]],
      [[1, 3, 1], [15, 8, 15]],
      [[2, 8, 2], [14, 11, 14]],
      [[3, 11, 3], [13, 13, 13]],
      [[4, 13, 4], [12, 15, 12]],
      [[6, 15, 6], [10, 16, 10]],
    ];
    for (const [f, t] of slices) {
      const geo = buildMojangModelBoxGeometry(
        f,
        t,
        {
          east: [f[2], 16 - t[1], t[2], 16 - f[1]],
          west: [f[2], 16 - t[1], t[2], 16 - f[1]],
          south: [f[0], 16 - t[1], t[0], 16 - f[1]],
          north: [f[0], 16 - t[1], t[0], 16 - f[1]],
          up: [f[0], f[2], t[0], t[2]],
          down: [f[0], f[2], t[0], t[2]],
        },
        16,
        16
      );
      const mesh = new THREE.Mesh(geo, mat);
      positionMojangElementMesh(mesh, f, t);
      group.add(mesh);
    }
    return group;
  }

  // 4g. Official Mojang Crossed 3D Flowers, Mushrooms, Saplings & Plants (`models/block/cross.json`)
  if (assetDef.shapeType === 'block_cross') {
    const key = assetDef.blockKey ?? assetDef.id;
    const tint =
      key === 'fern' || key === 'short_grass' ? '#59983B' : undefined;
    const tex =
      textureOverride ??
      officialLookup?.getBlockTexture?.(key, tint) ??
      loadOfficialCatalogTexture(`block/${key}.png`);
    const mat = new THREE.MeshLambertMaterial({
      map: tex ?? undefined,
      color: tint && !officialLookup?.getBlockTexture ? new THREE.Color(tint) : 0xffffff,
      alphaTest: 0.4,
      transparent: false,
      side: THREE.DoubleSide,
    });
    const planeGeo = new THREE.PlaneGeometry(0.95, 0.95);
    const pA = new THREE.Mesh(planeGeo, mat);
    pA.rotation.y = Math.PI / 4;
    pA.castShadow = false;
    pA.receiveShadow = true;
    const pB = new THREE.Mesh(planeGeo, mat);
    pB.rotation.y = -Math.PI / 4;
    pB.castShadow = false;
    pB.receiveShadow = true;
    group.add(pA, pB);
    return group;
  }

  // 5. Blocks (exact 1.0x1.0x1.0 official Minecraft block geometry!)
  const mats = getBlockFaceMaterials(assetDef.blockKey ?? assetDef.id, officialLookup, textureOverride);

  if (assetDef.shapeType === 'block_slab') {
    const half = blockState?.slabType ?? 'bottom';
    if (half === 'double') {
      const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mats);
      m.castShadow = true;
      m.receiveShadow = true;
      group.add(m);
    } else {
      const m = new THREE.Mesh(new THREE.BoxGeometry(1, 0.5, 1), mats);
      m.position.y = half === 'top' ? 0.25 : -0.25;
      m.castShadow = true;
      m.receiveShadow = true;
      group.add(m);
    }
    return group;
  }

  if (assetDef.shapeType === 'block_stairs') {
    const base = new THREE.Mesh(new THREE.BoxGeometry(1, 0.5, 1), mats);
    base.position.y = -0.25;
    base.castShadow = true;
    base.receiveShadow = true;
    const step = new THREE.Mesh(new THREE.BoxGeometry(1, 0.5, 0.5), mats);
    step.position.set(0, 0.25, -0.25);
    step.castShadow = true;
    step.receiveShadow = true;
    const stairGroup = new THREE.Group();
    stairGroup.add(base, step);
    const facing = blockState?.stairFacing ?? 'north';
    const rotMap: Record<'north' | 'east' | 'south' | 'west', number> = {
      north: 0,
      east: -Math.PI / 2,
      south: Math.PI,
      west: Math.PI / 2,
    };
    stairGroup.rotation.y = rotMap[facing] ?? 0;
    group.add(stairGroup);
    return group;
  }

  if (assetDef.shapeType === 'block_log') {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mats);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    const axis = blockState?.logAxis ?? 'y';
    if (axis === 'x') mesh.rotation.z = Math.PI / 2;
    if (axis === 'z') mesh.rotation.x = Math.PI / 2;
    group.add(mesh);
    return group;
  }

  if (assetDef.shapeType === 'block_door') {
    const isOpen = blockState?.doorOpen ?? false;
    const doorPivot = new THREE.Group();
    doorPivot.position.set(-0.5, 0, 0);
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(1.0, 2.0, 3 * px), mats);
    leaf.position.set(0.5, 0.5, 0);
    leaf.castShadow = true;
    leaf.receiveShadow = true;
    doorPivot.add(leaf);
    if (isOpen) doorPivot.rotation.y = -Math.PI / 2;
    group.add(doorPivot);
    return group;
  }

  // 5b. Official Mojang End Portal Frame (`models/block/end_portal_frame_filled.json`: 16x13x16 base + 8x3x8 Eye of Ender!)
  if ((assetDef.blockKey ?? assetDef.id) === 'end_portal_frame') {
    const baseGeo = buildMojangModelBoxGeometry(
      [0, 0, 0],
      [16, 13, 16],
      {
        east: [0, 3, 16, 16],
        west: [0, 3, 16, 16],
        south: [0, 3, 16, 16],
        north: [0, 3, 16, 16],
        up: [0, 0, 16, 16],
        down: [0, 0, 16, 16],
      },
      16,
      16
    );
    const baseMesh = new THREE.Mesh(baseGeo, mats);
    positionMojangElementMesh(baseMesh, [0, 0, 0], [16, 13, 16]);
    group.add(baseMesh);

    const eyeTex =
      officialLookup?.getBlockTexture?.('end_portal_frame_eye') ??
      loadOfficialCatalogTexture('block/end_portal_frame_eye.png');
    const eyeMat = new THREE.MeshLambertMaterial({
      map: eyeTex ?? undefined,
      color: eyeTex ? 0xffffff : 0x10b981,
      emissive: new THREE.Color('#34D399'),
      emissiveIntensity: 0.4,
    });
    const eyeGeo = buildMojangModelBoxGeometry(
      [4, 13, 4],
      [12, 16, 12],
      {
        east: [4, 4, 12, 12],
        west: [4, 4, 12, 12],
        south: [4, 4, 12, 12],
        north: [4, 4, 12, 12],
        up: [4, 4, 12, 12],
        down: [4, 4, 12, 12],
      },
      16,
      16
    );
    const eyeMesh = new THREE.Mesh(eyeGeo, eyeMat);
    positionMojangElementMesh(eyeMesh, [4, 13, 4], [12, 16, 12]);
    group.add(eyeMesh);
    return group;
  }

  // Standard 16x16x16 (1.0 block) cube
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mats);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
  return group;
}

const blockPreviewUrlCache = new Map<string, string>();

export const onAssetPreviewLoaded = onOfficialIconLoaded;

/**
 * Returns an authentic crisp pixelated icon URL for ANY CatalogAssetDef:
 * - Weapons/Tools/Items -> Official Mojang 1.21.4 item PNG (and real cropped Shield plate!)
 * - ALL Blocks/Beds/Chests/Heavy Core/Beacon -> Official 3D Isometric Minecraft Creative Inventory icon
 *   composited directly from real Mojang PNGs (ZERO homemade icons!).
 */
export function getAssetPreviewDataUrl(
  assetDef: CatalogAssetDef,
  officialItemTextures?: Record<string, string>,
  officialBlockTextures?: Record<string, string>
): string {
  const officialIcon = getOfficialAssetIconUrl(
    assetDef,
    officialItemTextures,
    officialBlockTextures
  );
  if (officialIcon) return officialIcon;

  // Fallback only in headless/offline environments
  const blockKey = assetDef.blockKey ?? assetDef.id;
  const cachedBlk = blockPreviewUrlCache.get(blockKey);
  if (cachedBlk) return cachedBlk;
  if (typeof document === 'undefined') return '';

  const mats = getBlockFaceMaterials(blockKey);
  const frontMap = mats[4]?.map ?? mats[0]?.map;
  if (frontMap && frontMap.image instanceof HTMLCanvasElement) {
    const url = spriteCanvasToPreviewDataUrl(frontMap.image, `preview_blk_${blockKey}`);
    blockPreviewUrlCache.set(blockKey, url);
    return url;
  }

  return '';
}
