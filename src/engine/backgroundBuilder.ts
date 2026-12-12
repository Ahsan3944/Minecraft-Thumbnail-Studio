import * as THREE from 'three';
import type {
  BackdropImageSettings,
  BackgroundAtmosphereSettings,
  BackgroundBlock,
  BackgroundBrushSize,
  BackgroundSetGroup,
  BackgroundSkyPreset,
  BackgroundToolMode,
  BackgroundWorldData,
  CameraFrameAspect,
  ExportQualityTier,
  SavedBackgroundSet,
  Vec3,
} from '../types/studio';
import {
  buildCatalogAssetMesh,
  getBlockFaceMaterials,
  getCatalogAssetById,
  type OfficialTextureLookup,
} from './assetCatalog';
import {
  applyDestroyCrackToBlockMesh,
  build3DMinecraftBedGroup,
  isBedAssetId,
} from './destroyStageEngine';
import {
  decodeEtherealLocationBlocks,
  decodeFullEtherealWorldBlocks,
  ETHEREAL_FULL_WORLD_META,
  ETHEREAL_LOCATION_DEFS,
  type EtherealLocationId,
} from './etherealWorldSets';
import { buildBatchedMinecraftBlocksGroup } from './minecraftBlockMesher';

export const BACKGROUND_SCHEMA_VERSION = 1;

export type BgBlockCategory =
  | 'Terrain'
  | 'Wood'
  | 'Stone'
  | 'Ores'
  | 'Nether & End'
  | 'Color'
  | 'Utility';

export const BG_BLOCK_CATEGORIES: BgBlockCategory[] = [
  'Terrain',
  'Wood',
  'Stone',
  'Ores',
  'Nether & End',
  'Color',
  'Utility',
];

export interface BgBlockPaletteEntry {
  id: string;
  name: string;
  category: BgBlockCategory;
  swatch: string;
  accent: string;
}

export const BG_BLOCK_PALETTE: BgBlockPaletteEntry[] = [
  // Terrain (20)
  { id: 'grass_block', name: 'Grass Block', category: 'Terrain', swatch: '#79C05A', accent: '#866043' },
  { id: 'dirt', name: 'Dirt', category: 'Terrain', swatch: '#866043', accent: '#6C4A32' },
  { id: 'coarse_dirt', name: 'Coarse Dirt', category: 'Terrain', swatch: '#7A583D', accent: '#5C402B' },
  { id: 'podzol', name: 'Podzol', category: 'Terrain', swatch: '#6A4624', accent: '#866043' },
  { id: 'mycelium', name: 'Mycelium', category: 'Terrain', swatch: '#7E6E78', accent: '#64545E' },
  { id: 'moss_block', name: 'Moss Block', category: 'Terrain', swatch: '#597D27', accent: '#3F5D19' },
  { id: 'sand', name: 'Sand', category: 'Terrain', swatch: '#DFD2A1', accent: '#CCB982' },
  { id: 'red_sand', name: 'Red Sand', category: 'Terrain', swatch: '#B86125', accent: '#964B18' },
  { id: 'gravel', name: 'Gravel', category: 'Terrain', swatch: '#827E7D', accent: '#635F5E' },
  { id: 'clay', name: 'Clay', category: 'Terrain', swatch: '#9EA4B0', accent: '#808794' },
  { id: 'mud', name: 'Mud', category: 'Terrain', swatch: '#3C393E', accent: '#28262B' },
  { id: 'packed_mud', name: 'Packed Mud', category: 'Terrain', swatch: '#8E6D53', accent: '#694F3A' },
  { id: 'calcite', name: 'Calcite', category: 'Terrain', swatch: '#E2E4DE', accent: '#C4C7BE' },
  { id: 'dripstone_block', name: 'Dripstone Block', category: 'Terrain', swatch: '#886E5C', accent: '#665042' },
  { id: 'bone_block', name: 'Bone Block', category: 'Terrain', swatch: '#E8E4D3', accent: '#C5BEA6' },
  { id: 'snow_block', name: 'Snow Block', category: 'Terrain', swatch: '#F2F8FA', accent: '#CBDCE2' },
  { id: 'ice', name: 'Ice', category: 'Terrain', swatch: '#91B8FF', accent: '#6997F2' },
  { id: 'packed_ice', name: 'Packed Ice', category: 'Terrain', swatch: '#8AB0F7', accent: '#658EE0' },
  { id: 'blue_ice', name: 'Blue Ice', category: 'Terrain', swatch: '#74A7FF', accent: '#4C82E8' },
  { id: 'water_block', name: 'Water', category: 'Terrain', swatch: '#3F76E4', accent: '#2856B8' },

  // Wood & Leaves (26)
  { id: 'oak_planks', name: 'Oak Planks', category: 'Wood', swatch: '#A98751', accent: '#73572C' },
  { id: 'spruce_planks', name: 'Spruce Planks', category: 'Wood', swatch: '#725432', accent: '#49331B' },
  { id: 'birch_planks', name: 'Birch Planks', category: 'Wood', swatch: '#C8B87E', accent: '#A6955E' },
  { id: 'jungle_planks', name: 'Jungle Planks', category: 'Wood', swatch: '#A67653', accent: '#7D5437' },
  { id: 'acacia_planks', name: 'Acacia Planks', category: 'Wood', swatch: '#AD5D32', accent: '#824120' },
  { id: 'dark_oak_planks', name: 'Dark Oak Planks', category: 'Wood', swatch: '#432B14', accent: '#2E1C0C' },
  { id: 'mangrove_planks', name: 'Mangrove Planks', category: 'Wood', swatch: '#763631', accent: '#54231F' },
  { id: 'cherry_planks', name: 'Cherry Planks', category: 'Wood', swatch: '#E4B2BC', accent: '#C58F9A' },
  { id: 'bamboo_planks', name: 'Bamboo Planks', category: 'Wood', swatch: '#C6AF53', accent: '#9B8534' },
  { id: 'bamboo_mosaic', name: 'Bamboo Mosaic', category: 'Wood', swatch: '#D1BC5E', accent: '#9B8534' },
  { id: 'crimson_planks', name: 'Crimson Planks', category: 'Wood', swatch: '#6B3049', accent: '#4B1F32' },
  { id: 'warped_planks', name: 'Warped Planks', category: 'Wood', swatch: '#2B6E68', accent: '#1B4B47' },
  { id: 'oak_log', name: 'Oak Log', category: 'Wood', swatch: '#6E5233', accent: '#C99F6B' },
  { id: 'spruce_log', name: 'Spruce Log', category: 'Wood', swatch: '#3C2612', accent: '#6E5233' },
  { id: 'birch_log', name: 'Birch Log', category: 'Wood', swatch: '#E2E0D8', accent: '#404040' },
  { id: 'cherry_log', name: 'Cherry Log', category: 'Wood', swatch: '#3A232D', accent: '#E4B2BC' },
  { id: 'dark_oak_log', name: 'Dark Oak Log', category: 'Wood', swatch: '#3E2B19', accent: '#281A0E' },
  { id: 'mangrove_log', name: 'Mangrove Log', category: 'Wood', swatch: '#544336', accent: '#763631' },
  { id: 'stripped_oak_log', name: 'Stripped Oak', category: 'Wood', swatch: '#B39056', accent: '#8F6F3D' },
  { id: 'stripped_spruce_log', name: 'Stripped Spruce', category: 'Wood', swatch: '#755936', accent: '#584125' },
  { id: 'stripped_birch_log', name: 'Stripped Birch', category: 'Wood', swatch: '#C7B67A', accent: '#A6955E' },
  { id: 'stripped_cherry_log', name: 'Stripped Cherry', category: 'Wood', swatch: '#DF95A4', accent: '#BA7282' },
  { id: 'oak_leaves', name: 'Oak Leaves', category: 'Wood', swatch: '#59983B', accent: '#386A22' },
  { id: 'spruce_leaves', name: 'Spruce Leaves', category: 'Wood', swatch: '#4B7A4B', accent: '#2E522E' },
  { id: 'birch_leaves', name: 'Birch Leaves', category: 'Wood', swatch: '#6EA84B', accent: '#4A7D2E' },
  { id: 'cherry_leaves', name: 'Cherry Leaves', category: 'Wood', swatch: '#F4B6C9', accent: '#D88AA3' },
  { id: 'flowering_azalea_leaves', name: 'Flowering Azalea', category: 'Wood', swatch: '#66943B', accent: '#D946EF' },

  // Stone & Building (31)
  { id: 'stone', name: 'Stone', category: 'Stone', swatch: '#7F8388', accent: '#61666C' },
  { id: 'cobblestone', name: 'Cobblestone', category: 'Stone', swatch: '#767A81', accent: '#42454A' },
  { id: 'mossy_cobblestone', name: 'Mossy Cobble', category: 'Stone', swatch: '#63785B', accent: '#495C42' },
  { id: 'stone_bricks', name: 'Stone Bricks', category: 'Stone', swatch: '#7F8389', accent: '#4B4F55' },
  { id: 'mossy_stone_bricks', name: 'Mossy Bricks', category: 'Stone', swatch: '#6C7D64', accent: '#4B5945' },
  { id: 'cracked_stone_bricks', name: 'Cracked Bricks', category: 'Stone', swatch: '#767A80', accent: '#36393E' },
  { id: 'chiseled_stone_bricks', name: 'Chiseled Bricks', category: 'Stone', swatch: '#7A7E85', accent: '#4A4E55' },
  { id: 'deepslate', name: 'Deepslate', category: 'Stone', swatch: '#4D5057', accent: '#393B41' },
  { id: 'cobbled_deepslate', name: 'Cobbled Deepslate', category: 'Stone', swatch: '#4A4D54', accent: '#2D2F36' },
  { id: 'deepslate_bricks', name: 'Deepslate Bricks', category: 'Stone', swatch: '#474A52', accent: '#2A2C32' },
  { id: 'deepslate_tiles', name: 'Deepslate Tiles', category: 'Stone', swatch: '#393C44', accent: '#22242A' },
  { id: 'tuff', name: 'Tuff', category: 'Stone', swatch: '#6C6E67', accent: '#4E504A' },
  { id: 'polished_tuff', name: 'Polished Tuff', category: 'Stone', swatch: '#636660', accent: '#464943' },
  { id: 'tuff_bricks', name: 'Tuff Bricks', category: 'Stone', swatch: '#656962', accent: '#434640' },
  { id: 'andesite', name: 'Andesite', category: 'Stone', swatch: '#888A8C', accent: '#6C6E70' },
  { id: 'polished_andesite', name: 'Polished Andesite', category: 'Stone', swatch: '#8C9094', accent: '#686C70' },
  { id: 'granite', name: 'Granite', category: 'Stone', swatch: '#9A6B59', accent: '#754D3E' },
  { id: 'diorite', name: 'Diorite', category: 'Stone', swatch: '#BDBEC2', accent: '#93959B' },
  { id: 'bricks', name: 'Bricks', category: 'Stone', swatch: '#9F4D3B', accent: '#C9C4BA' },
  { id: 'mud_bricks', name: 'Mud Bricks', category: 'Stone', swatch: '#8E6D53', accent: '#694F3A' },
  { id: 'sandstone', name: 'Sandstone', category: 'Stone', swatch: '#D9CA96', accent: '#B5A470' },
  { id: 'quartz_block', name: 'Quartz Block', category: 'Stone', swatch: '#ECE8DF', accent: '#DDD7CA' },
  { id: 'quartz_bricks', name: 'Quartz Bricks', category: 'Stone', swatch: '#E7E2D8', accent: '#C8C2B5' },
  { id: 'prismarine_bricks', name: 'Prismarine Bricks', category: 'Stone', swatch: '#63AB9E', accent: '#448278' },
  { id: 'dark_prismarine', name: 'Dark Prismarine', category: 'Stone', swatch: '#335B4E', accent: '#1F3A31' },
  { id: 'chiseled_copper', name: 'Chiseled Copper', category: 'Stone', swatch: '#C26A3E', accent: '#8A4828' },
  { id: 'copper_grate', name: 'Copper Grate', category: 'Stone', swatch: '#C26A3E', accent: '#6B361D' },
  { id: 'glass', name: 'Glass', category: 'Stone', swatch: '#BAE6FD', accent: '#FFFFFF' },
  { id: 'tinted_glass', name: 'Tinted Glass', category: 'Stone', swatch: '#2E263B', accent: '#581C87' },
  { id: 'bedrock', name: 'Bedrock', category: 'Stone', swatch: '#383B42', accent: '#17191C' },

  // Ores & Minerals (26)
  { id: 'coal_ore', name: 'Coal Ore', category: 'Ores', swatch: '#7E838A', accent: '#1F2126' },
  { id: 'iron_ore', name: 'Iron Ore', category: 'Ores', swatch: '#7E838A', accent: '#D8AF93' },
  { id: 'copper_ore', name: 'Copper Ore', category: 'Ores', swatch: '#7E838A', accent: '#D97742' },
  { id: 'gold_ore', name: 'Gold Ore', category: 'Ores', swatch: '#7E838A', accent: '#FCEE4B' },
  { id: 'redstone_ore', name: 'Redstone Ore', category: 'Ores', swatch: '#7E838A', accent: '#DC2626' },
  { id: 'lapis_ore', name: 'Lapis Ore', category: 'Ores', swatch: '#7E838A', accent: '#2563EB' },
  { id: 'diamond_ore', name: 'Diamond Ore', category: 'Ores', swatch: '#7E838A', accent: '#38E0D2' },
  { id: 'emerald_ore', name: 'Emerald Ore', category: 'Ores', swatch: '#7E838A', accent: '#10B981' },
  { id: 'deepslate_iron_ore', name: 'Deepslate Iron', category: 'Ores', swatch: '#4D5057', accent: '#D8AF93' },
  { id: 'deepslate_gold_ore', name: 'Deepslate Gold', category: 'Ores', swatch: '#4D5057', accent: '#FCEE4B' },
  { id: 'deepslate_redstone_ore', name: 'Deepslate Redstone', category: 'Ores', swatch: '#4D5057', accent: '#DC2626' },
  { id: 'deepslate_lapis_ore', name: 'Deepslate Lapis', category: 'Ores', swatch: '#4D5057', accent: '#2563EB' },
  { id: 'deepslate_diamond_ore', name: 'Deepslate Diamond', category: 'Ores', swatch: '#4D5057', accent: '#38E0D2' },
  { id: 'deepslate_emerald_ore', name: 'Deepslate Emerald', category: 'Ores', swatch: '#4D5057', accent: '#10B981' },
  { id: 'ancient_debris', name: 'Ancient Debris', category: 'Ores', swatch: '#634840', accent: '#3E2B26' },
  { id: 'raw_iron_block', name: 'Raw Iron Block', category: 'Ores', swatch: '#A68B73', accent: '#7C624D' },
  { id: 'raw_gold_block', name: 'Raw Gold Block', category: 'Ores', swatch: '#DFB030', accent: '#A67A12' },
  { id: 'raw_copper_block', name: 'Raw Copper Block', category: 'Ores', swatch: '#B36848', accent: '#488C6F' },
  { id: 'iron_block', name: 'Iron Block', category: 'Ores', swatch: '#DCE0E5', accent: '#B4BCC6' },
  { id: 'copper_block', name: 'Copper Block', category: 'Ores', swatch: '#C26A3E', accent: '#8A4828' },
  { id: 'oxidized_copper', name: 'Oxidized Copper', category: 'Ores', swatch: '#52A388', accent: '#3B7A65' },
  { id: 'gold_block', name: 'Gold Block', category: 'Ores', swatch: '#F8CE3B', accent: '#C28A14' },
  { id: 'diamond_block', name: 'Diamond Block', category: 'Ores', swatch: '#4EECE0', accent: '#1AB7AE' },
  { id: 'emerald_block', name: 'Emerald Block', category: 'Ores', swatch: '#18C964', accent: '#0F8E47' },
  { id: 'redstone_block', name: 'Redstone Block', category: 'Ores', swatch: '#DC2626', accent: '#991B1B' },
  { id: 'lapis_block', name: 'Lapis Block', category: 'Ores', swatch: '#2563EB', accent: '#1D4ED8' },
  { id: 'netherite_block', name: 'Netherite Block', category: 'Ores', swatch: '#443F44', accent: '#282428' },
  { id: 'amethyst_block', name: 'Amethyst Block', category: 'Ores', swatch: '#9B5DE5', accent: '#6B21A8' },

  // Nether & End (22)
  { id: 'obsidian', name: 'Obsidian', category: 'Nether & End', swatch: '#1C122B', accent: '#3B235C' },
  { id: 'crying_obsidian', name: 'Crying Obsidian', category: 'Nether & End', swatch: '#221336', accent: '#A855F7' },
  { id: 'nether_portal', name: 'Nether Portal', category: 'Nether & End', swatch: '#A855F7', accent: '#6B21A8' },
  { id: 'netherrack', name: 'Netherrack', category: 'Nether & End', swatch: '#6A2B2B', accent: '#4B1B1B' },
  { id: 'crimson_nylium', name: 'Crimson Nylium', category: 'Nether & End', swatch: '#831F23', accent: '#6A2B2B' },
  { id: 'warped_nylium', name: 'Warped Nylium', category: 'Nether & End', swatch: '#2B7265', accent: '#6A2B2B' },
  { id: 'nether_bricks', name: 'Nether Bricks', category: 'Nether & End', swatch: '#361B20', accent: '#1D0E11' },
  { id: 'red_nether_bricks', name: 'Red Nether Bricks', category: 'Nether & End', swatch: '#4F0B10', accent: '#2D0609' },
  { id: 'blackstone', name: 'Blackstone', category: 'Nether & End', swatch: '#2A252E', accent: '#19161D' },
  { id: 'polished_blackstone_bricks', name: 'Blackstone Bricks', category: 'Nether & End', swatch: '#2F2934', accent: '#1B181F' },
  { id: 'gilded_blackstone', name: 'Gilded Blackstone', category: 'Nether & End', swatch: '#2A252E', accent: '#F59E0B' },
  { id: 'basalt', name: 'Basalt', category: 'Nether & End', swatch: '#4E4F54', accent: '#2F3034' },
  { id: 'soul_sand', name: 'Soul Sand', category: 'Nether & End', swatch: '#523F33', accent: '#382A21' },
  { id: 'magma_block', name: 'Magma Block', category: 'Nether & End', swatch: '#8E3E1F', accent: '#F97316' },
  { id: 'lava_block', name: 'Lava', category: 'Nether & End', swatch: '#F97316', accent: '#FACC15' },
  { id: 'glowstone', name: 'Glowstone', category: 'Nether & End', swatch: '#F7CA5E', accent: '#8E5F1B' },
  { id: 'shroomlight', name: 'Shroomlight', category: 'Nether & End', swatch: '#F2994A', accent: '#D97706' },
  { id: 'end_stone', name: 'End Stone', category: 'Nether & End', swatch: '#DDDFA5', accent: '#BFC282' },
  { id: 'end_stone_bricks', name: 'End Stone Bricks', category: 'Nether & End', swatch: '#E2E4AE', accent: '#B9BC82' },
  { id: 'end_portal_frame', name: 'End Portal Frame', category: 'Nether & End', swatch: '#3B6F66', accent: '#DDDFA5' },
  { id: 'dragon_egg', name: 'Dragon Egg', category: 'Nether & End', swatch: '#181322', accent: '#A855F7' },
  { id: 'purpur_block', name: 'Purpur Block', category: 'Nether & End', swatch: '#AA7AAA', accent: '#825782' },
  { id: 'sculk', name: 'Sculk', category: 'Nether & End', swatch: '#0B242E', accent: '#14B8A6' },
  { id: 'sculk_catalyst', name: 'Sculk Catalyst', category: 'Nether & End', swatch: '#123845', accent: '#D6D3B8' },

  // Color / Wool, Concrete, Terracotta & Stained Glass (30)
  { id: 'white_wool', name: 'White Wool', category: 'Color', swatch: '#E9ECEF', accent: '#CBD5E1' },
  { id: 'red_wool', name: 'Red Wool', category: 'Color', swatch: '#B02E26', accent: '#82201A' },
  { id: 'orange_wool', name: 'Orange Wool', category: 'Color', swatch: '#F9801D', accent: '#C96210' },
  { id: 'yellow_wool', name: 'Yellow Wool', category: 'Color', swatch: '#FED83D', accent: '#CA9A16' },
  { id: 'lime_wool', name: 'Lime Wool', category: 'Color', swatch: '#80C71F', accent: '#5D9612' },
  { id: 'green_wool', name: 'Green Wool', category: 'Color', swatch: '#5E7C16', accent: '#42590F' },
  { id: 'cyan_wool', name: 'Cyan Wool', category: 'Color', swatch: '#169C9C', accent: '#0F6F6F' },
  { id: 'light_blue_wool', name: 'Light Blue Wool', category: 'Color', swatch: '#3AB3DA', accent: '#2489AD' },
  { id: 'blue_wool', name: 'Blue Wool', category: 'Color', swatch: '#3C44AA', accent: '#2A3080' },
  { id: 'purple_wool', name: 'Purple Wool', category: 'Color', swatch: '#8932B8', accent: '#632187' },
  { id: 'magenta_wool', name: 'Magenta Wool', category: 'Color', swatch: '#C74EBD', accent: '#993491' },
  { id: 'pink_wool', name: 'Pink Wool', category: 'Color', swatch: '#F38BAA', accent: '#D66B8B' },
  { id: 'gray_wool', name: 'Gray Wool', category: 'Color', swatch: '#474F52', accent: '#2F3538' },
  { id: 'black_wool', name: 'Black Wool', category: 'Color', swatch: '#1E1F24', accent: '#0F1014' },
  { id: 'white_concrete', name: 'White Concrete', category: 'Color', swatch: '#CFD5D6', accent: '#A8B0B2' },
  { id: 'red_concrete', name: 'Red Concrete', category: 'Color', swatch: '#8E2121', accent: '#6B1818' },
  { id: 'orange_concrete', name: 'Orange Concrete', category: 'Color', swatch: '#E06101', accent: '#AD4A00' },
  { id: 'yellow_concrete', name: 'Yellow Concrete', category: 'Color', swatch: '#F1AF15', accent: '#C2890C' },
  { id: 'lime_concrete', name: 'Lime Concrete', category: 'Color', swatch: '#5EA918', accent: '#447A11' },
  { id: 'green_concrete', name: 'Green Concrete', category: 'Color', swatch: '#495B24', accent: '#334018' },
  { id: 'cyan_concrete', name: 'Cyan Concrete', category: 'Color', swatch: '#157788', accent: '#0E5663' },
  { id: 'light_blue_concrete', name: 'Light Blue Concrete', category: 'Color', swatch: '#2389C7', accent: '#186494' },
  { id: 'blue_concrete', name: 'Blue Concrete', category: 'Color', swatch: '#2D2F8F', accent: '#1F2069' },
  { id: 'purple_concrete', name: 'Purple Concrete', category: 'Color', swatch: '#64209C', accent: '#491573' },
  { id: 'magenta_concrete', name: 'Magenta Concrete', category: 'Color', swatch: '#A9309F', accent: '#802178' },
  { id: 'pink_concrete', name: 'Pink Concrete', category: 'Color', swatch: '#D6658F', accent: '#AD486E' },
  { id: 'gray_concrete', name: 'Gray Concrete', category: 'Color', swatch: '#373A3E', accent: '#24272A' },
  { id: 'black_concrete', name: 'Black Concrete', category: 'Color', swatch: '#080A0F', accent: '#1A1E29' },
  { id: 'terracotta', name: 'Terracotta', category: 'Color', swatch: '#985E43', accent: '#754630' },
  { id: 'red_terracotta', name: 'Red Terracotta', category: 'Color', swatch: '#8F3D2E', accent: '#6B2C20' },
  { id: 'cyan_terracotta', name: 'Cyan Terracotta', category: 'Color', swatch: '#565B5B', accent: '#3D4242' },
  { id: 'yellow_terracotta', name: 'Yellow Terracotta', category: 'Color', swatch: '#BA8523', accent: '#8F6417' },
  { id: 'magenta_glazed_terracotta', name: 'Magenta Glazed', category: 'Color', swatch: '#C026D3', accent: '#F0ABFC' },
  { id: 'red_stained_glass', name: 'Red Stained Glass', category: 'Color', swatch: '#DC2626', accent: '#FCA5A5' },
  { id: 'blue_stained_glass', name: 'Blue Stained Glass', category: 'Color', swatch: '#2563EB', accent: '#93C5FD' },
  { id: 'purple_stained_glass', name: 'Purple Stained Glass', category: 'Color', swatch: '#9333EA', accent: '#D8B4FE' },
  { id: 'lime_stained_glass', name: 'Lime Stained Glass', category: 'Color', swatch: '#65A30D', accent: '#BEF264' },

  // Utility, Workstations, Redstone & Lighting (38)
  { id: 'tnt', name: 'TNT', category: 'Utility', swatch: '#D93D2D', accent: '#EFEFEF' },
  { id: 'red_bed', name: 'Red Bed (3D)', category: 'Utility', swatch: '#B02E26', accent: '#F8FAFC' },
  { id: 'blue_bed', name: 'Blue Bed (3D)', category: 'Utility', swatch: '#3C44AA', accent: '#F8FAFC' },
  { id: 'crafting_table', name: 'Crafting Table', category: 'Utility', swatch: '#A87747', accent: '#4B2E16' },
  { id: 'furnace', name: 'Furnace', category: 'Utility', swatch: '#787C83', accent: '#25272C' },
  { id: 'furnace_on', name: 'Lit Furnace', category: 'Utility', swatch: '#787C83', accent: '#F97316' },
  { id: 'blast_furnace', name: 'Blast Furnace', category: 'Utility', swatch: '#64748B', accent: '#F97316' },
  { id: 'smoker', name: 'Smoker', category: 'Utility', swatch: '#6E5233', accent: '#F97316' },
  { id: 'enchanting_table', name: 'Enchanting Table', category: 'Utility', swatch: '#221336', accent: '#DC2626' },
  { id: 'anvil', name: 'Anvil', category: 'Utility', swatch: '#475569', accent: '#1E293B' },
  { id: 'smithing_table', name: 'Smithing Table', category: 'Utility', swatch: '#3B2C38', accent: '#94A3B8' },
  { id: 'cartography_table', name: 'Cartography Table', category: 'Utility', swatch: '#8B5E34', accent: '#E6D6A7' },
  { id: 'fletching_table', name: 'Fletching Table', category: 'Utility', swatch: '#C8B87E', accent: '#64748B' },
  { id: 'loom', name: 'Loom', category: 'Utility', swatch: '#A88751', accent: '#CBD5E1' },
  { id: 'bookshelf', name: 'Bookshelf', category: 'Utility', swatch: '#9D7B47', accent: '#B91C1C' },
  { id: 'jukebox', name: 'Jukebox', category: 'Utility', swatch: '#7D4E32', accent: '#3B2314' },
  { id: 'note_block', name: 'Note Block', category: 'Utility', swatch: '#7D4E32', accent: '#4A2E1B' },
  { id: 'piston', name: 'Piston', category: 'Utility', swatch: '#8E8E8E', accent: '#A88751' },
  { id: 'sticky_piston', name: 'Sticky Piston', category: 'Utility', swatch: '#77C95B', accent: '#8E8E8E' },
  { id: 'observer', name: 'Observer', category: 'Utility', swatch: '#64748B', accent: '#DC2626' },
  { id: 'dispenser', name: 'Dispenser', category: 'Utility', swatch: '#7A7E85', accent: '#1E293B' },
  { id: 'dropper', name: 'Dropper', category: 'Utility', swatch: '#7A7E85', accent: '#334155' },
  { id: 'target', name: 'Target Block', category: 'Utility', swatch: '#F8FAFC', accent: '#DC2626' },
  { id: 'command_block', name: 'Command Block', category: 'Utility', swatch: '#C97B4B', accent: '#22C55E' },
  { id: 'spawner', name: 'Monster Spawner', category: 'Utility', swatch: '#1E3A5F', accent: '#F97316' },
  { id: 'trial_spawner', name: 'Trial Spawner', category: 'Utility', swatch: '#2C4251', accent: '#F97316' },
  { id: 'vault', name: 'Vault', category: 'Utility', swatch: '#2C4251', accent: '#38BDF8' },
  { id: 'heavy_core', name: 'Heavy Core', category: 'Utility', swatch: '#525864', accent: '#31353D' },
  { id: 'lodestone', name: 'Lodestone', category: 'Utility', swatch: '#7A7E85', accent: '#CBD5E1' },
  { id: 'sea_lantern', name: 'Sea Lantern', category: 'Utility', swatch: '#B1E0D9', accent: '#67E8F9' },
  { id: 'redstone_lamp', name: 'Lit Redstone Lamp', category: 'Utility', swatch: '#E29E48', accent: '#FEF08A' },
  { id: 'copper_bulb', name: 'Copper Bulb (Lit)', category: 'Utility', swatch: '#EA580C', accent: '#FEF08A' },
  { id: 'ochre_froglight', name: 'Ochre Froglight', category: 'Utility', swatch: '#FEF08A', accent: '#F59E0B' },
  { id: 'verdant_froglight', name: 'Verdant Froglight', category: 'Utility', swatch: '#BBF7D0', accent: '#22C55E' },
  { id: 'pearlescent_froglight', name: 'Pearlescent Froglight', category: 'Utility', swatch: '#F5D0FE', accent: '#D946EF' },
  { id: 'jack_o_lantern', name: "Jack o'Lantern", category: 'Utility', swatch: '#D97706', accent: '#FEF08A' },
  { id: 'hay_block', name: 'Hay Bale', category: 'Utility', swatch: '#C9A832', accent: '#B91C1C' },
  { id: 'sponge', name: 'Sponge', category: 'Utility', swatch: '#D4CE52', accent: '#9C962A' },
  { id: 'honeycomb_block', name: 'Honeycomb Block', category: 'Utility', swatch: '#F59E0B', accent: '#B45309' },
  { id: 'honey_block', name: 'Honey Block', category: 'Utility', swatch: '#F59E0B', accent: '#FBBF24' },
  { id: 'slime_block', name: 'Slime Block', category: 'Utility', swatch: '#77C95B', accent: '#4E9936' },
  { id: 'beehive', name: 'Beehive', category: 'Utility', swatch: '#C9A85B', accent: '#F59E0B' },
  { id: 'bee_nest', name: 'Bee Nest', category: 'Utility', swatch: '#E5B84B', accent: '#B45309' },
  { id: 'barrel', name: 'Barrel', category: 'Utility', swatch: '#87633B', accent: '#4A3621' },
  { id: 'beacon', name: 'Beacon', category: 'Utility', swatch: '#67E8F9', accent: '#1E293B' },
  { id: 'respawn_anchor', name: 'Respawn Anchor', category: 'Utility', swatch: '#281A3D', accent: '#A855F7' },
];

export const SKY_PRESET_CONFIGS: Record<
  BackgroundSkyPreset,
  { label: string; colorHex: string | null; fogColor?: string; swatch: string }
> = {
  minecraft_day: { label: 'Minecraft Day + Clouds', colorHex: '#4AA8FF', fogColor: '#B8E5FF', swatch: '#4AA8FF' },
  minecraft_forest: { label: 'Sunlit Forest & Rays', colorHex: '#56BCFF', fogColor: '#BEE9F7', swatch: '#38BDF8' },
  minecraft_sunset: { label: 'Golden Sunset Horizon', colorHex: '#E07A5F', fogColor: '#EB8C58', swatch: '#F97316' },
  minecraft_night: { label: 'Night Sky & Stars', colorHex: '#0A1329', fogColor: '#0E1930', swatch: '#1E3A8A' },
  minecraft_storm: { label: 'Stormy Castle Siege', colorHex: '#314D57', fogColor: '#56757E', swatch: '#476873' },
  minecraft_ocean: { label: 'Deep Ocean Atlantis', colorHex: '#086788', fogColor: '#064566', swatch: '#06B6D4' },
  nether: { label: 'Nether Crimson Abyss', colorHex: '#4A0E12', fogColor: '#59130D', swatch: '#991B1B' },
  end: { label: 'The End Void & Spires', colorHex: '#140A26', fogColor: '#190C30', swatch: '#6B21A8' },
  studio_dark: { label: 'Studio Dark (Clean)', colorHex: '#131720', swatch: '#131720' },
  studio_white: { label: 'Pure White Studio', colorHex: '#FFFFFF', swatch: '#FFFFFF' },
  transparent: { label: 'Transparent Cutout', colorHex: null, swatch: 'transparent' },
};

export function blockCoordKey(x: number, y: number, z: number): string {
  return `${Math.round(x)},${Math.round(y)},${Math.round(z)}`;
}

export function createDefaultBackdropImage(): BackdropImageSettings {
  return {
    dataUrl: null,
    name: '',
    offsetX: 0,
    offsetY: 0,
    scale: 1.08,
    blur: 8,
    opacity: 1,
    brightness: 1,
    contrast: 1.05,
    saturation: 1.1,
    parallax: 0.35,
  };
}

export function createDefaultAtmosphere(): BackgroundAtmosphereSettings {
  return {
    tintColor: '#FF9E44',
    tintOpacity: 0,
    tintBlendMode: 'soft-light',
    smokeDensity: 0,
    smokeColor: '#DDE7F5',
    smokeHeight: 0.48,
    vignette: 0.15,
  };
}

export interface AtmospherePresetDef {
  id: string;
  label: string;
  swatch: string;
  settings: BackgroundAtmosphereSettings;
}

export const ATMOSPHERE_PRESETS: AtmospherePresetDef[] = [
  {
    id: 'clean',
    label: 'Clean Vanilla',
    swatch: '#94A3B8',
    settings: {
      tintColor: '#FFFFFF',
      tintOpacity: 0,
      tintBlendMode: 'soft-light',
      smokeDensity: 0,
      smokeColor: '#E2E8F0',
      smokeHeight: 0.42,
      vignette: 0.1,
    },
  },
  {
    id: 'golden_sunset',
    label: 'Golden Sunset',
    swatch: '#F59E0B',
    settings: {
      tintColor: '#FF8C32',
      tintOpacity: 0.32,
      tintBlendMode: 'soft-light',
      smokeDensity: 0.45,
      smokeColor: '#FFD6A5',
      smokeHeight: 0.52,
      vignette: 0.35,
    },
  },
  {
    id: 'cyber_cyan',
    label: 'Cyber Cyan',
    swatch: '#06B6D4',
    settings: {
      tintColor: '#0EA5E9',
      tintOpacity: 0.34,
      tintBlendMode: 'screen',
      smokeDensity: 0.5,
      smokeColor: '#67E8F9',
      smokeHeight: 0.55,
      vignette: 0.42,
    },
  },
  {
    id: 'nether_ember',
    label: 'Nether Ember',
    swatch: '#EF4444',
    settings: {
      tintColor: '#DC2626',
      tintOpacity: 0.38,
      tintBlendMode: 'overlay',
      smokeDensity: 0.62,
      smokeColor: '#FF6B35',
      smokeHeight: 0.6,
      vignette: 0.48,
    },
  },
  {
    id: 'emerald_mist',
    label: 'Emerald Mist',
    swatch: '#10B981',
    settings: {
      tintColor: '#10B981',
      tintOpacity: 0.28,
      tintBlendMode: 'soft-light',
      smokeDensity: 0.48,
      smokeColor: '#A7F3D0',
      smokeHeight: 0.5,
      vignette: 0.3,
    },
  },
  {
    id: 'midnight_void',
    label: 'Midnight Void',
    swatch: '#6366F1',
    settings: {
      tintColor: '#4F46E5',
      tintOpacity: 0.35,
      tintBlendMode: 'multiply',
      smokeDensity: 0.55,
      smokeColor: '#818CF8',
      smokeHeight: 0.58,
      vignette: 0.55,
    },
  },
];

export function getExportDimensionsForAspect(
  aspect: CameraFrameAspect,
  quality: ExportQualityTier
): { width: number; height: number; label: string } {
  const map: Record<CameraFrameAspect, Record<ExportQualityTier, [number, number]>> = {
    '16:9': {
      '1080p': [1920, 1080],
      '2k': [2560, 1440],
      '4k': [3840, 2160],
      '8k': [7680, 4320],
    },
    '9:16': {
      '1080p': [1080, 1920],
      '2k': [1440, 2560],
      '4k': [2160, 3840],
      '8k': [4320, 7680],
    },
    '1:1': {
      '1080p': [1080, 1080],
      '2k': [2048, 2048],
      '4k': [4096, 4096],
      '8k': [6144, 6144],
    },
    '4:3': {
      '1080p': [1600, 1200],
      '2k': [2400, 1800],
      '4k': [3840, 2880],
      '8k': [7680, 5760],
    },
    '21:9': {
      '1080p': [2560, 1080],
      '2k': [3440, 1440],
      '4k': [5120, 2160],
      '8k': [7680, 3240],
    },
  };
  const [width, height] = map[aspect][quality];
  return { width, height, label: `${quality.toUpperCase()} (${width}×${height})` };
}

/**
 * Generates an instant high-res stylized scenic Minecraft horizon backdrop PNG (data URL)
 * so creators can test backdrop blur/movement/smoke mixing immediately or upload their own.
 */
export function generateScenicBackdropDataUrl(
  theme: 'sunset_peaks' | 'emerald_valley' | 'nether_glow'
): string {
  if (typeof document === 'undefined') return '';
  const canvas = document.createElement('canvas');
  canvas.width = 1280;
  canvas.height = 720;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const sky = ctx.createLinearGradient(0, 0, 0, 720);
  if (theme === 'sunset_peaks') {
    sky.addColorStop(0, '#1B2348');
    sky.addColorStop(0.42, '#7C3E66');
    sky.addColorStop(0.72, '#E87A48');
    sky.addColorStop(1, '#F6C270');
  } else if (theme === 'emerald_valley') {
    sky.addColorStop(0, '#1D4ED8');
    sky.addColorStop(0.45, '#60A5FA');
    sky.addColorStop(0.76, '#BAE6FD');
    sky.addColorStop(1, '#4ADE80');
  } else {
    sky.addColorStop(0, '#16070B');
    sky.addColorStop(0.48, '#4C0D16');
    sky.addColorStop(0.78, '#9A2518');
    sky.addColorStop(1, '#F97316');
  }
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 1280, 720);

  // Glowing sun / portal core
  const sunX = theme === 'nether_glow' ? 640 : 880;
  const sunY = theme === 'nether_glow' ? 410 : 300;
  const sunGrad = ctx.createRadialGradient(sunX, sunY, 18, sunX, sunY, 260);
  sunGrad.addColorStop(0, theme === 'emerald_valley' ? 'rgba(255,255,240,0.95)' : 'rgba(255,235,175,0.95)');
  sunGrad.addColorStop(0.35, theme === 'nether_glow' ? 'rgba(255,110,40,0.55)' : 'rgba(255,180,100,0.45)');
  sunGrad.addColorStop(1, 'rgba(255,180,100,0)');
  ctx.fillStyle = sunGrad;
  ctx.fillRect(0, 0, 1280, 720);

  // Voxel-stepped distant Minecraft mountain silhouettes
  const layers =
    theme === 'sunset_peaks'
      ? [
          { yBase: 410, amp: 130, color: '#3F274B', step: 36 },
          { yBase: 485, amp: 95, color: '#271936', step: 28 },
          { yBase: 560, amp: 60, color: '#181024', step: 22 },
        ]
      : theme === 'emerald_valley'
        ? [
            { yBase: 420, amp: 120, color: '#3B82A6', step: 36 },
            { yBase: 490, amp: 90, color: '#2F6F5E', step: 28 },
            { yBase: 560, amp: 55, color: '#1F4F3B', step: 22 },
          ]
        : [
            { yBase: 400, amp: 140, color: '#3D1014', step: 34 },
            { yBase: 485, amp: 95, color: '#280A0D', step: 26 },
            { yBase: 565, amp: 60, color: '#180507', step: 20 },
          ];

  layers.forEach((layer, idx) => {
    ctx.fillStyle = layer.color;
    for (let x = 0; x < 1280; x += layer.step) {
      const n =
        Math.sin(x * 0.008 + idx * 2.1) * 0.55 +
        Math.cos(x * 0.019 + idx * 4.3) * 0.3 +
        Math.sin(x * 0.041 + idx) * 0.15;
      const h = Math.round((layer.yBase - n * layer.amp) / 16) * 16;
      ctx.fillRect(x, h, layer.step + 1, 720 - h);
    }
  });

  // Soft blocky clouds in upper sky
  ctx.fillStyle = theme === 'nether_glow' ? 'rgba(255,140,80,0.16)' : 'rgba(255,255,255,0.24)';
  for (let i = 0; i < 8; i++) {
    const cx = ((i * 197) % 1160) + 40;
    const cy = 70 + ((i * 63) % 170);
    const cw = 120 + (i % 3) * 55;
    ctx.fillRect(cx, cy, cw, 22);
    ctx.fillRect(cx + 24, cy - 14, cw * 0.6, 14);
  }

  return canvas.toDataURL('image/png');
}

export function createEmptyBackgroundWorld(name = 'Custom Minecraft Backdrop'): BackgroundWorldData {
  return {
    format: 'uobg',
    schemaVersion: BACKGROUND_SCHEMA_VERSION,
    name,
    skyPreset: 'studio_dark',
    visible: true,
    blocks: [],
    backdropImage: createDefaultBackdropImage(),
    atmosphere: createDefaultAtmosphere(),
    showClouds: true,
    showWorldHorizon: true,
    showSunRays: true,
  };
}

/**
 * Places or replaces a block at integer voxel coordinates (x, y, z) without duplicates.
 */
export function setBlockInList(
  blocks: BackgroundBlock[],
  x: number,
  y: number,
  z: number,
  blockId: string
): BackgroundBlock[] {
  const rx = Math.round(x);
  const ry = Math.round(y);
  const rz = Math.round(z);
  const key = blockCoordKey(rx, ry, rz);
  const filtered = blocks.filter((b) => blockCoordKey(b.x, b.y, b.z) !== key);
  return [...filtered, { x: rx, y: ry, z: rz, blockId }];
}

export function removeBlockFromList(
  blocks: BackgroundBlock[],
  x: number,
  y: number,
  z: number
): BackgroundBlock[] {
  const key = blockCoordKey(x, y, z);
  return blocks.filter((b) => blockCoordKey(b.x, b.y, b.z) !== key);
}

let bgBlockSeq = 1;

export function getBgBlockUid(blk: BackgroundBlock, fallbackIndex = 0): string {
  if (blk.uid && blk.uid.length > 0) return blk.uid;
  return `bgblk_${blk.x}_${blk.y}_${blk.z}_${fallbackIndex}`;
}

export function ensureBgBlockUids(blocks: BackgroundBlock[]): BackgroundBlock[] {
  const seen = new Set<string>();
  return blocks.map((b, idx) => {
    let id = b.uid && b.uid.length > 0 ? b.uid : `bgblk_${Math.round(b.x)}_${Math.round(b.y)}_${Math.round(b.z)}_${idx}`;
    while (seen.has(id)) {
      id = `${id}_${bgBlockSeq++}`;
    }
    seen.add(id);
    return b.uid === id ? b : { ...b, uid: id };
  });
}

/**
 * Applies a 1x1, 3x3, or 5x5 floor/stamp brush cleanly at (x, y, z).
 * Preserves existing block UIDs, rotations & scales on untouched blocks.
 */
export function applyBrushToBlocks(
  blocks: BackgroundBlock[],
  cx: number,
  cy: number,
  cz: number,
  blockId: string,
  brushSize: BackgroundBrushSize,
  mode: BackgroundToolMode
): BackgroundBlock[] {
  if (mode === 'select') return blocks;
  const radius = Math.floor(brushSize / 2);
  const map = new Map<string, BackgroundBlock>();
  const ensured = ensureBgBlockUids(blocks);
  for (const b of ensured) {
    map.set(blockCoordKey(Math.round(b.x), Math.round(b.y), Math.round(b.z)), b);
  }

  for (let dx = -radius; dx <= radius; dx++) {
    for (let dz = -radius; dz <= radius; dz++) {
      const bx = Math.round(cx + dx);
      const by = Math.round(cy);
      const bz = Math.round(cz + dz);
      const k = blockCoordKey(bx, by, bz);

      if (mode === 'erase') {
        map.delete(k);
      } else if (mode === 'paint') {
        const existing = map.get(k);
        if (existing) {
          map.set(k, { ...existing, x: bx, y: by, z: bz, blockId });
        }
      } else {
        const existing = map.get(k);
        map.set(k, {
          uid: existing?.uid ?? `bgblk_${bx}_${by}_${bz}_${Date.now().toString(36)}_${bgBlockSeq++}`,
          x: bx,
          y: by,
          z: bz,
          blockId,
        });
      }
    }
  }

  return Array.from(map.values());
}

export type StarterBackdropTemplateId =
  | EtherealLocationId
  | 'plains_village_square'
  | 'desert_pyramid_temple'
  | 'nether_fortress_bridge'
  | 'bedrock_sky_bridge'
  | 'imposter_grass_clearing'
  | 'highground_cliff_edge'
  | 'stronghold_portal_room'
  | 'sunlit_forest_clearing'
  | 'castle_siege_courtyard'
  | 'secret_crimson_vault'
  | 'atlantis_ocean_ruins'
  | 'senpai_obsidian_trap'
  | 'psd1_mace_vault'
  | 'unstable_bridge_war'
  | 'king_obsidian_throne'
  | 'crystal_pvp_hole'
  | 'prison_pandora_cell'
  | 'bedwars_island'
  | 'lifesteal_crater'
  | 'boys_vs_girls_smp'
  | 'nether_portal'
  | 'hardcore_100_days'
  | 'ancient_city'
  | 'skyblock_island'
  | 'end_arena'
  | 'grass_meadow'
  | 'stone_arena'
  | 'diamond_cave'
  | 'oak_cottage';

/**
 * Generates instant Minecraft voxel backdrop templates (with floor at y = -1 so characters
 * standing at y = 0 rest directly on top of the floor blocks with zero clipping!).
 * Popular YouTube SMP thumbnail presets include matched 3D Minecraft sky, clouds, distant world horizon,
 * atmospheric smoke & color grading, and every single block gets a unique UID so it can be freely moved, rotated & scaled!
 */
export function createStarterBackdropTemplate(
  templateId: StarterBackdropTemplateId
): {
  blocks: BackgroundBlock[];
  skyPreset: BackgroundSkyPreset;
  name: string;
  group?: BackgroundSetGroup;
  atmosphere?: BackgroundAtmosphereSettings;
  netherPortalLit?: boolean;
  showClouds?: boolean;
  showWorldHorizon?: boolean;
  showSunRays?: boolean;
} {
  const blocks: BackgroundBlock[] = [];
  let idx = 0;
  const add = (
    x: number,
    y: number,
    z: number,
    blockId: string,
    destroyStage?: number,
    rotation?: Vec3
  ) => {
    const uid = `tpl_${templateId}_${idx++}`;
    blocks.push({
      uid,
      x,
      y,
      z,
      blockId,
      ...(destroyStage !== undefined ? { destroyStage } : {}),
      ...(rotation ? { rotation } : {}),
    });
  };

  // Real Minecraft World Locations extracted directly from "The Ethereal" save (Full Intact Original City!)
  if (templateId === 'ethereal_full_world') {
    return {
      blocks: decodeFullEtherealWorldBlocks(),
      skyPreset: ETHEREAL_FULL_WORLD_META.skyPreset,
      name: ETHEREAL_FULL_WORLD_META.name,
      group: 'The Ethereal',
      atmosphere: {
        ...createDefaultAtmosphere(),
        ...ETHEREAL_FULL_WORLD_META.atmosphere,
      },
      showClouds: true,
      showWorldHorizon: false,
      showSunRays: true,
    };
  }
  const etherealDef = ETHEREAL_LOCATION_DEFS.find((e) => (e.id as string) === templateId);
  if (etherealDef) {
    return {
      blocks: decodeEtherealLocationBlocks(etherealDef),
      skyPreset: etherealDef.skyPreset,
      name: etherealDef.name,
      group: 'The Ethereal',
      atmosphere: {
        ...createDefaultAtmosphere(),
        ...etherealDef.atmosphere,
      },
      showClouds: true,
      showWorldHorizon: true,
      showSunRays: etherealDef.skyPreset !== 'minecraft_night',
    };
  }

  if (templateId === 'plains_village_square') {
    // Official Minecraft Plains Village Square: Gravel/Path stage clear at (0,0,0), Oak & Cobblestone House with Stairs roof, Chest, Lanterns & Flowers!
    for (let x = -7; x <= 7; x++) {
      for (let z = -7; z <= 5; z++) {
        const isPath = Math.abs(x) <= 2 && z >= -2;
        add(x, -1, z, isPath ? ((x + z) % 3 === 0 ? 'cobblestone' : 'coarse_dirt') : 'grass_block');
      }
    }
    // Authentic Plains Village House in back-left (x: -6..-2, z: -7..-3)
    for (let x = -6; x <= -2; x++) {
      for (let z = -7; z <= -3; z++) {
        const isEdge = x === -6 || x === -2 || z === -7 || z === -3;
        const isCorner = (x === -6 || x === -2) && (z === -7 || z === -3);
        if (!isEdge) continue;
        add(x, 0, z, isCorner ? 'oak_log' : 'cobblestone');
        add(x, 1, z, isCorner ? 'oak_log' : z === -3 && x === -4 ? 'glass' : 'oak_planks');
        add(x, 2, z, isCorner ? 'oak_log' : 'oak_planks');
      }
    }
    // Pitched Oak Stairs roof (authentic 3D Minecraft stair steps!)
    for (let z = -7; z <= -3; z++) {
      add(-7, 3, z, 'oak_stairs', undefined, [0, 90, 0]);
      add(-6, 3, z, 'oak_planks');
      add(-5, 3, z, 'oak_planks');
      add(-4, 3, z, 'oak_planks');
      add(-3, 3, z, 'oak_planks');
      add(-2, 3, z, 'oak_planks');
      add(-1, 3, z, 'oak_stairs', undefined, [0, -90, 0]);
      add(-5, 4, z, 'oak_stairs', undefined, [0, 90, 0]);
      add(-4, 4, z, 'oak_planks');
      add(-3, 4, z, 'oak_stairs', undefined, [0, -90, 0]);
    }
    // Village Blacksmith Well / Chest / Crafting props on back-right (x: 3..6, z: -6..-3)
    for (let x = 3; x <= 6; x++) {
      for (let z = -6; z <= -3; z++) {
        const rim = x === 3 || x === 6 || z === -6 || z === -3;
        add(x, 0, z, rim ? 'cobblestone' : 'water_block');
      }
    }
    for (const [px, pz] of [[3, -6], [6, -6], [3, -3], [6, -3]]) {
      add(px, 1, pz, 'oak_log');
      add(px, 2, pz, 'oak_log');
    }
    for (let x = 3; x <= 6; x++) {
      for (let z = -6; z <= -3; z++) {
        add(x, 3, z, 'stone_slab');
      }
    }
    // Street lamp posts with official 3D Lanterns, Chest, Hay Bales & Flowers (framing wide open central courtyard)
    add(-5, 0, -2, 'chest');
    add(-4, 0, -2, 'crafting_table');
    add(5, 0, -2, 'hay_block');
    add(6, 0, -2, 'hay_block');
    add(5, 1, -2, 'hay_block');
    add(-6, 0, 1, 'oak_log');
    add(-6, 1, 1, 'oak_log');
    add(-6, 2, 1, 'lantern');
    add(6, 0, 1, 'oak_log');
    add(6, 1, 1, 'oak_log');
    add(6, 2, 1, 'lantern');
    add(-6, 0, 0, 'poppy');
    add(6, 0, 0, 'dandelion');
    add(-6, 0, 3, 'short_grass');
    add(6, 0, 3, 'poppy');
    return {
      blocks,
      skyPreset: 'minecraft_day',
      name: 'Plains Village Square',
      group: 'Cinematic',
      showClouds: true,
      showWorldHorizon: true,
      showSunRays: true,
      atmosphere: {
        tintColor: '#FEF08A',
        tintOpacity: 0.08,
        tintBlendMode: 'soft-light',
        smokeDensity: 0.06,
        smokeColor: '#E0F2FE',
        smokeHeight: 0.28,
        vignette: 0.14,
      },
    };
  }

  if (templateId === 'desert_pyramid_temple') {
    // Official Minecraft Desert Pyramid Temple: Clean Sandstone plaza at (0,0,0), twin glyph towers & stepped pyramid behind!
    for (let x = -7; x <= 7; x++) {
      for (let z = -7; z <= 5; z++) {
        const isPlaza = Math.abs(x) <= 3 && z >= -2 && z <= 3;
        add(x, -1, z, isPlaza ? 'sandstone' : 'sand');
      }
    }
    // Twin official Desert Temple front towers with Orange & Blue Terracotta glyphs at z = -6..-3
    for (const tx of [-5, 3]) {
      for (let x = tx; x <= tx + 2; x++) {
        for (let z = -6; z <= -4; z++) {
          for (let y = 0; y <= 5; y++) {
            const isFront = z === -4;
            const isMid = x === tx + 1;
            let blk = 'sandstone';
            if (isFront && y === 2 && isMid) blk = 'blue_terracotta';
            else if (isFront && ((y === 1 && !isMid) || (y === 3 && !isMid) || (y === 4 && isMid))) blk = 'orange_terracotta';
            add(x, y, z, blk);
          }
        }
      }
      add(tx + 1, 6, -5, 'stone_slab');
    }
    // Stepped Central Pyramid entrance & portal archway (z = -7..-4)
    for (let x = -2; x <= 2; x++) {
      for (let y = 0; y <= 4; y++) {
        if (Math.abs(x) <= 1 && y <= 2) continue; // Open temple doorway!
        add(x, y, -5, y === 3 && x === 0 ? 'orange_terracotta' : 'sandstone');
      }
      add(x, 5, -6, 'sandstone');
    }
    for (let x = -1; x <= 1; x++) {
      add(x, 6, -7, 'sandstone');
    }
    // Temple braziers with official 3D Torches & Chest
    add(-2, 0, -3, 'sandstone');
    add(-2, 1, -3, 'torch');
    add(2, 0, -3, 'sandstone');
    add(2, 1, -3, 'torch');
    add(0, 0, -6, 'chest');
    return {
      blocks,
      skyPreset: 'minecraft_sunset',
      name: 'Desert Pyramid Temple',
      group: 'Cinematic',
      showClouds: true,
      showWorldHorizon: true,
      showSunRays: true,
      atmosphere: {
        tintColor: '#F59E0B',
        tintOpacity: 0.14,
        tintBlendMode: 'soft-light',
        smokeDensity: 0.16,
        smokeColor: '#FDE68A',
        smokeHeight: 0.34,
        vignette: 0.2,
      },
    };
  }

  if (templateId === 'nether_fortress_bridge') {
    // Official Minecraft Nether Fortress Bridge: Clean Nether Brick bridge deck at (0,0,0), towering ramparts & Soul Lanterns!
    for (let x = -4; x <= 4; x++) {
      for (let z = -7; z <= 5; z++) {
        add(x, -1, z, Math.abs(x) === 4 ? 'red_nether_bricks' : 'nether_bricks');
      }
    }
    // Fortress rampart battlements along bridge flanks
    for (let z = -7; z <= 4; z++) {
      add(-4, 0, z, 'nether_bricks');
      add(4, 0, z, 'nether_bricks');
      if (z % 2 === 0) {
        add(-4, 1, z, 'nether_bricks');
        add(4, 1, z, 'nether_bricks');
      }
    }
    // Towering Nether Fortress Gate Archway at z = -6
    for (let y = 0; y <= 5; y++) {
      add(-3, y, -6, 'nether_bricks');
      add(3, y, -6, 'nether_bricks');
    }
    for (let x = -3; x <= 3; x++) {
      add(x, 5, -6, x % 2 === 0 ? 'red_nether_bricks' : 'nether_bricks');
    }
    add(-3, 2, -5, 'soul_lantern');
    add(3, 2, -5, 'soul_lantern');
    add(-4, 2, 0, 'lantern');
    add(4, 2, 0, 'lantern');
    // Lava glow troughs far below flanks
    for (let z = -6; z <= 3; z++) {
      add(-6, -3, z, 'lava_block');
      add(6, -3, z, 'lava_block');
    }
    return {
      blocks,
      skyPreset: 'nether',
      name: 'Nether Fortress Bridge',
      group: 'Cinematic',
      showClouds: false,
      showWorldHorizon: true,
      showSunRays: false,
      atmosphere: {
        tintColor: '#DC2626',
        tintOpacity: 0.2,
        tintBlendMode: 'soft-light',
        smokeDensity: 0.34,
        smokeColor: '#F97316',
        smokeHeight: 0.44,
        vignette: 0.36,
      },
    };
  }

  if (templateId === 'bedrock_sky_bridge') {
    // Ref 1: High-altitude narrow Bedrock Sky Bridge stretching far into sunny Minecraft clouds!
    for (let z = -18; z <= 8; z++) {
      add(0, -1, z, 'bedrock');
      add(-1, -1, z, 'bedrock');
      if (z % 4 === 0) {
        add(0, -2, z, 'cobbled_deepslate');
        add(-1, -2, z, 'cobbled_deepslate');
      }
    }
    return {
      blocks,
      skyPreset: 'minecraft_day',
      name: 'Bedrock Sky Bridge',
      group: 'Viral SMP',
      showClouds: true,
      showWorldHorizon: false,
      showSunRays: true,
      atmosphere: {
        tintColor: '#38BDF8',
        tintOpacity: 0.08,
        tintBlendMode: 'screen',
        smokeDensity: 0.08,
        smokeColor: '#E0F2FE',
        smokeHeight: 0.3,
        vignette: 0.14,
      },
    };
  }

  if (templateId === 'imposter_grass_clearing') {
    // Ref 2: Dramatic Night Grass Meadow Clearing with overhead spotlight feel ("Who's The Imposter?")
    for (let x = -7; x <= 7; x++) {
      for (let z = -7; z <= 6; z++) {
        const dist = Math.hypot(x, z);
        if (dist > 8.6) continue;
        const blk = (x * 7 + z * 11) % 5 === 0 ? 'moss_block' : 'grass_block';
        add(x, -1, z, blk);
      }
    }
    // Outer low mossy stone & spruce accents far at the rim
    for (const [tx, tz] of [[-6, -5], [6, -5], [-7, 1], [7, 1]]) {
      for (let y = 0; y <= 3; y++) add(tx, y, tz, 'spruce_log');
      for (let lx = -1; lx <= 1; lx++) {
        for (let lz = -1; lz <= 1; lz++) {
          add(tx + lx, 3, tz + lz, 'spruce_leaves');
          if (Math.abs(lx) + Math.abs(lz) <= 1) add(tx + lx, 4, tz + lz, 'spruce_leaves');
        }
      }
    }
    return {
      blocks,
      skyPreset: 'minecraft_night',
      name: 'Imposter Night Clearing',
      group: 'Viral SMP',
      showClouds: false,
      showWorldHorizon: true,
      showSunRays: false,
      atmosphere: {
        tintColor: '#0F172A',
        tintOpacity: 0.16,
        tintBlendMode: 'multiply',
        smokeDensity: 0.25,
        smokeColor: '#020617',
        smokeHeight: 0.35,
        vignette: 0.58,
      },
    };
  }

  if (templateId === 'highground_cliff_edge') {
    // Ref 3: Stepped Overworld Grass & Dirt High-Ground Cliff rising cleanly BEHIND the (0,0,0) character stage!
    // Wide foreground platform (x: -5..5, z: -1..6) at y = -1 -> top = y = 0.0 so characters never get buried!
    for (let x = -5; x <= 5; x++) {
      for (let z = -1; z <= 6; z++) {
        add(x, -1, z, (x + z) % 4 === 0 ? 'coarse_dirt' : 'grass_block');
      }
    }
    // Rising stepped cliff face behind (z = -6..-2, top surface at y = 2.0 for high-ground kings!)
    for (let x = -4; x <= 6; x++) {
      for (let z = -6; z <= -2; z++) {
        const isEdge = z === -2 || x === -4;
        const topY = isEdge && (x <= -2 || z === -2) ? 0 : 1;
        for (let y = -1; y <= topY; y++) {
          add(x, y, z, y === topY ? 'grass_block' : 'dirt');
        }
      }
    }
    // Upper back terrace step + grass & flowers
    for (let x = -1; x <= 6; x++) {
      for (let z = -7; z <= -4; z++) {
        add(x, 2, z, 'grass_block');
      }
    }
    add(-4, 0, 2, 'poppy');
    add(4, 0, 2, 'dandelion');
    return {
      blocks,
      skyPreset: 'minecraft_day',
      name: 'High-Ground Grass Cliff',
      group: 'Viral SMP',
      showClouds: true,
      showWorldHorizon: true,
      showSunRays: true,
      atmosphere: {
        tintColor: '#38BDF8',
        tintOpacity: 0.08,
        tintBlendMode: 'soft-light',
        smokeDensity: 0.1,
        smokeColor: '#E0F2FE',
        smokeHeight: 0.32,
        vignette: 0.16,
      },
    };
  }

  if (templateId === 'stronghold_portal_room') {
    // Ref 4: Enclosed Mossy Stone Brick Stronghold Portal Room with clear (0,0,0) floor, official 3D End Portal Frames & Stairs!
    const pickBrick = (x: number, y: number, z: number) => {
      const h = Math.abs(x * 13 + y * 7 + z * 19) % 7;
      if (h === 0 || h === 3) return 'mossy_stone_bricks';
      if (h === 1) return 'cracked_stone_bricks';
      return 'stone_bricks';
    };
    // Clear foreground floor around (0,0,0) with glowing lava channel on the far left side (x = -4)
    for (let x = -5; x <= 5; x++) {
      for (let z = -5; z <= 4; z++) {
        const isLava = x === -4 && z >= -1 && z <= 3;
        if (isLava) {
          add(x, -2, z, 'lava_block');
        } else {
          add(x, -1, z, pickBrick(x, -1, z));
        }
      }
    }
    // Raised Stronghold Portal Dais cleanly behind characters (z = -4..-2) with official 3D End Portal Frames!
    for (let x = -3; x <= 4; x++) {
      for (let z = -4; z <= -2; z++) {
        add(x, 0, z, pickBrick(x, 0, z));
      }
    }
    // Official 3D End Portal Frame row with Eyes of Ender + Diamond Block showcase
    for (let x = -2; x <= 0; x++) {
      add(x, 1, -3, 'end_portal_frame');
    }
    add(2, 1, -3, 'diamond_block');
    add(3, 1, -3, 'torch');
    add(-3, 1, -3, 'torch');
    // Back & Left Stronghold Mossy Brick Walls + Ceiling Arch
    for (let x = -5; x <= 5; x++) {
      for (let y = 0; y <= 5; y++) {
        if (y === 2 && (x === -2 || x === 3)) continue; // Window slits
        add(x, y, -5, pickBrick(x, y, -5));
      }
    }
    for (let z = -4; z <= 4; z++) {
      for (let y = 0; y <= 5; y++) {
        add(-5, y, z, pickBrick(-5, y, z));
        if (z <= 1) add(5, y, z, pickBrick(5, y, z));
      }
    }
    for (let x = -4; x <= 4; x++) {
      for (let z = -4; z <= -1; z++) {
        add(x, 5, z, pickBrick(x, 5, z));
      }
    }
    return {
      blocks,
      skyPreset: 'studio_dark',
      name: 'Stronghold Portal Hideout',
      group: 'Viral SMP',
      showClouds: false,
      showWorldHorizon: false,
      showSunRays: false,
      atmosphere: {
        tintColor: '#94A3B8',
        tintOpacity: 0.08,
        tintBlendMode: 'soft-light',
        smokeDensity: 0.14,
        smokeColor: '#64748B',
        smokeHeight: 0.35,
        vignette: 0.28,
      },
    };
  }

  if (templateId === 'sunlit_forest_clearing') {
    // Ref 5: Bright Sunlit Minecraft Forest Clearing with stepped grass hills, flanking 3D Oak Trees & golden sunbeams!
    for (let x = -7; x <= 7; x++) {
      for (let z = -6; z <= 5; z++) {
        add(x, -1, z, (x * 5 + z * 3) % 7 === 0 ? 'moss_block' : 'grass_block');
      }
    }
    // Stepped grass hills behind left & right
    for (let x = -7; x <= -3; x++) {
      for (let z = -6; z <= -2; z++) {
        add(x, 0, z, 'grass_block');
      }
    }
    for (let x = 3; x <= 7; x++) {
      for (let z = -6; z <= -1; z++) {
        add(x, 0, z, 'grass_block');
        if (z <= -3 && x >= 4) add(x, 1, z, 'grass_block');
      }
    }
    // Two tall flanking 3D Oak Trees framing the thumbnail edges!
    const buildOakTree = (tx: number, baseY: number, tz: number, trunkH: number) => {
      for (let y = baseY; y < baseY + trunkH; y++) add(tx, y, tz, 'oak_log');
      for (let lx = -2; lx <= 2; lx++) {
        for (let lz = -2; lz <= 2; lz++) {
          if (Math.abs(lx) === 2 && Math.abs(lz) === 2) continue;
          add(tx + lx, baseY + trunkH - 1, tz + lz, 'oak_leaves');
          add(tx + lx, baseY + trunkH, tz + lz, 'oak_leaves');
        }
      }
      for (let lx = -1; lx <= 1; lx++) {
        for (let lz = -1; lz <= 1; lz++) {
          add(tx + lx, baseY + trunkH + 1, tz + lz, 'oak_leaves');
        }
      }
    };
    buildOakTree(-5, 1, -3, 4);
    buildOakTree(5, 2, -4, 4);
    return {
      blocks,
      skyPreset: 'minecraft_forest',
      name: 'Sunlit Forest Clearing',
      group: 'Viral SMP',
      showClouds: true,
      showWorldHorizon: true,
      showSunRays: true,
      atmosphere: {
        tintColor: '#FDE68A',
        tintOpacity: 0.12,
        tintBlendMode: 'soft-light',
        smokeDensity: 0.14,
        smokeColor: '#E0F2FE',
        smokeHeight: 0.36,
        vignette: 0.18,
      },
    };
  }

  if (templateId === 'castle_siege_courtyard') {
    // Ref 6: Stormy Medieval Castle Siege Battlefield with raised central Altar Pedestal & Twin-Tower Castle Horizon!
    for (let x = -7; x <= 7; x++) {
      for (let z = -6; z <= 5; z++) {
        const isCenterPath = Math.abs(x) <= 1;
        const blk =
          x === 0 && z === 1
            ? 'amethyst_block'
            : isCenterPath
              ? (x + z) % 2 === 0
                ? 'deepslate_bricks'
                : 'polished_blackstone_bricks'
              : (x * 3 + z * 7) % 4 === 0
                ? 'cobbled_deepslate'
                : (x + z) % 2 === 0
                  ? 'blackstone'
                  : 'gravel';
        add(x, -1, z, blk);
      }
    }
    // Sleek Low Altar Slab in foreground for Forbidden God Apple / Relic (never obscures Center Mastermind!)
    blocks.push(
      {
        uid: 'bg-castle-altar-center',
        x: 0,
        y: -0.32,
        z: 1.85,
        blockId: 'chiseled_stone_bricks',
        scale: [1.1, 0.36, 0.9],
      },
      {
        uid: 'bg-castle-altar-left',
        x: -1,
        y: -0.32,
        z: 1.85,
        blockId: 'polished_andesite',
        scale: [1.0, 0.36, 0.9],
      },
      {
        uid: 'bg-castle-altar-right',
        x: 1,
        y: -0.32,
        z: 1.85,
        blockId: 'polished_andesite',
        scale: [1.0, 0.36, 0.9],
      }
    );
    // Flanking stone parapet braziers
    for (const bx of [-6, 6]) {
      add(bx, 0, -4, 'stone_bricks');
      add(bx, 1, -4, 'stone_bricks');
      add(bx, 2, -4, 'copper_bulb');
    }
    return {
      blocks,
      skyPreset: 'minecraft_storm',
      name: 'Castle Siege Courtyard',
      group: 'Viral SMP',
      showClouds: true,
      showWorldHorizon: true,
      showSunRays: true,
      atmosphere: {
        tintColor: '#67E8F9',
        tintOpacity: 0.1,
        tintBlendMode: 'soft-light',
        smokeDensity: 0.32,
        smokeColor: '#64748B',
        smokeHeight: 0.44,
        vignette: 0.38,
      },
    };
  }

  if (templateId === 'secret_crimson_vault') {
    // Ref 7: Secret Underground Base Vault (Stone Brick floor, Crimson Plank walls, Ladder, Stacked Barrel/Chest hiding ledge!)
    for (let x = -5; x <= 5; x++) {
      for (let z = -4; z <= 4; z++) {
        add(x, -1, z, (x + z) % 2 === 0 ? 'stone_bricks' : 'polished_andesite');
      }
    }
    // Crimson Planks back wall + right wall
    for (let x = -5; x <= 5; x++) {
      for (let y = 0; y <= 5; y++) {
        add(x, y, -4, x === 1 ? 'oak_planks' : 'crimson_planks'); // Ladder column strip at x = 1
      }
    }
    for (let z = -3; z <= 4; z++) {
      for (let y = 0; y <= 5; y++) {
        add(-5, y, z, 'crimson_planks');
      }
    }
    // Left Stacked Storage Chest / Barrel Wall (2 blocks high -> hiding ledge top at y = 2.0!)
    for (let z = -3; z <= 3; z++) {
      add(-4, 0, z, 'barrel');
      add(-4, 1, z, 'barrel');
      add(-3, 0, z, 'crimson_planks');
      add(-3, 1, z, z % 2 === 0 ? 'barrel' : 'bookshelf');
    }
    // Overhead vault glow lights
    add(-1, 5, -3, 'redstone_lamp');
    add(3, 5, -3, 'redstone_lamp');
    return {
      blocks,
      skyPreset: 'studio_dark',
      name: 'Secret Storage Vault',
      group: 'Viral SMP',
      showClouds: false,
      showWorldHorizon: false,
      showSunRays: false,
      atmosphere: {
        tintColor: '#EC4899',
        tintOpacity: 0.12,
        tintBlendMode: 'soft-light',
        smokeDensity: 0.16,
        smokeColor: '#1E1B4B',
        smokeHeight: 0.32,
        vignette: 0.36,
      },
    };
  }

  if (templateId === 'atlantis_ocean_ruins') {
    // Ref 8: Deep Underwater Atlantis Ocean Floor with Prismarine Ruins, Sea Lanterns, Kelp & Distant Ocean Monument!
    for (let x = -6; x <= 6; x++) {
      for (let z = -5; z <= 4; z++) {
        const isPath = Math.abs(x) <= 2;
        const blk = isPath
          ? (x + z) % 2 === 0
            ? 'prismarine_bricks'
            : 'dark_prismarine'
          : (x * 5 + z * 3) % 4 === 0
            ? 'gravel'
            : 'sand';
        add(x, -1, z, blk);
      }
    }
    // Underwater Prismarine Ruin Columns & Glowing Sea Lanterns
    for (const [px, pz, h] of [[-4, -3, 4], [4, -3, 4], [-5, 1, 2], [5, 1, 2]]) {
      for (let y = 0; y < h; y++) {
        add(px, y, pz, y === h - 1 ? 'sea_lantern' : y % 2 === 0 ? 'prismarine_bricks' : 'dark_prismarine');
      }
    }
    // Swaying Kelp / Moss columns framing left & right foreground
    for (const [kx, kz, kh] of [[-5, -1, 3], [5, -1, 4], [-3, -4, 3], [3, -4, 3]]) {
      for (let y = 0; y < kh; y++) {
        add(kx, y, kz, 'moss_block');
      }
    }
    return {
      blocks,
      skyPreset: 'minecraft_ocean',
      name: 'Deep Ocean Atlantis',
      group: 'Viral SMP',
      showClouds: false,
      showWorldHorizon: true,
      showSunRays: true,
      atmosphere: {
        tintColor: '#06B6D4',
        tintOpacity: 0.22,
        tintBlendMode: 'soft-light',
        smokeDensity: 0.36,
        smokeColor: '#0E7490',
        smokeHeight: 0.55,
        vignette: 0.42,
      },
    };
  }

  if (templateId === 'senpai_obsidian_trap') {
    // SenpaiSpider Signature Viral Thumbnail: Solid obsidian bridge at (0,0,0) flanked by glowing lava channels!
    for (let x = -5; x <= 5; x++) {
      for (let z = -4; z <= 3; z++) {
        const isLavaFlank = (x === -3 || x === 3) && z >= -1 && z <= 2;
        const isRim = (Math.abs(x) === 2 || Math.abs(x) === 4) && z >= -1 && z <= 2;
        if (isLavaFlank) {
          add(x, -2, z, 'lava_block');
        } else if (isRim) {
          add(x, -1, z, (x + z) % 2 === 0 ? 'crying_obsidian' : 'obsidian', (x + z) % 3 === 0 ? 4 : undefined);
        } else {
          add(
            x,
            -1,
            z,
            (x * 3 + z * 5) % 4 === 0 ? 'obsidian' : (x + z) % 2 === 0 ? 'deepslate_bricks' : 'cobbled_deepslate'
          );
        }
      }
    }
    // Tall menacing trap cage pillars & cracked ceiling overhang behind characters
    for (let y = 0; y <= 4; y++) {
      add(-4, y, -4, y % 2 === 0 ? 'obsidian' : 'crying_obsidian');
      add(4, y, -4, y % 2 === 0 ? 'obsidian' : 'crying_obsidian');
      add(-2, y, -4, y === 2 ? 'crying_obsidian' : 'deepslate_tiles', y === 3 ? 6 : undefined);
      add(2, y, -4, y === 2 ? 'crying_obsidian' : 'deepslate_tiles', y === 1 ? 5 : undefined);
    }
    for (let x = -4; x <= 4; x++) {
      add(x, 4, -4, x % 2 === 0 ? 'obsidian' : 'deepslate_bricks');
    }
    // Back lava fall glow + rigged TNT & piston trap mechanism!
    add(0, 0, -4, 'lava_block');
    add(0, 1, -4, 'lava_block');
    add(0, 2, -4, 'lava_block');
    add(-1, 0, -4, 'obsidian', 5);
    add(1, 0, -4, 'obsidian', 6);
    add(-3, 0, -3, 'tnt');
    add(3, 0, -3, 'tnt');
    add(-3, 1, -3, 'redstone_block');
    add(3, 1, -3, 'sticky_piston');
    add(-4, 0, -2, 'magma_block');
    add(4, 0, -2, 'magma_block');
    return {
      blocks,
      skyPreset: 'nether',
      name: 'SenpaiSpider Trap Room',
      group: 'Viral SMP',
      atmosphere: {
        tintColor: '#DC2626',
        tintOpacity: 0.34,
        tintBlendMode: 'overlay',
        smokeDensity: 0.62,
        smokeColor: '#F97316',
        smokeHeight: 0.56,
        vignette: 0.56,
      },
    };
  }

  if (templateId === 'psd1_mace_vault') {
    // PSD1 Signature Trial Chamber / Mace Smash Vault: Tuff Bricks, Copper Pillars, Vault & Glowing Spawner!
    for (let x = -5; x <= 5; x++) {
      for (let z = -4; z <= 3; z++) {
        const isCenterStrip = Math.abs(x) <= 1;
        add(
          x,
          -1,
          z,
          isCenterStrip
            ? (x + z) % 2 === 0
              ? 'polished_tuff'
              : 'chiseled_stone_bricks'
            : (x + z) % 3 === 0
              ? 'oxidized_copper'
              : 'tuff_bricks'
        );
      }
    }
    // Towering Trial Chamber Copper + Tuff Columns
    for (let y = 0; y <= 4; y++) {
      add(-4, y, -4, y === 2 ? 'copper_bulb' : 'cut_copper');
      add(4, y, -4, y === 2 ? 'copper_bulb' : 'cut_copper');
      add(-4, y, -1, y === 1 || y === 3 ? 'oxidized_copper' : 'tuff_bricks');
      add(4, y, -1, y === 1 || y === 3 ? 'oxidized_copper' : 'tuff_bricks');
    }
    // Grand back archway + Trial Vault + Trial Spawner centerpiece
    for (let x = -3; x <= 3; x++) {
      add(x, 0, -4, 'tuff_bricks');
      add(x, 4, -4, x % 2 === 0 ? 'cut_copper' : 'oxidized_copper');
    }
    add(-2, 1, -4, 'oxidized_copper');
    add(2, 1, -4, 'oxidized_copper');
    add(-2, 2, -4, 'copper_bulb');
    add(2, 2, -4, 'copper_bulb');
    add(0, 0, -3, 'trial_spawner');
    add(-1, 0, -3, 'vault');
    add(1, 0, -3, 'vault');
    add(0, 1, -4, 'copper_block');
    add(0, 2, -4, 'sea_lantern');
    return {
      blocks,
      skyPreset: 'studio_dark',
      name: 'PSD1 Mace Trial Vault',
      group: 'Viral SMP',
      atmosphere: {
        tintColor: '#0EA5E9',
        tintOpacity: 0.28,
        tintBlendMode: 'soft-light',
        smokeDensity: 0.5,
        smokeColor: '#38BDF8',
        smokeHeight: 0.52,
        vignette: 0.48,
      },
    };
  }

  if (templateId === 'unstable_bridge_war') {
    // Unstable SMP / Wemmbu / FlameFrags 1v1000 War Bridge Over Lava Abyss!
    for (let x = -2; x <= 2; x++) {
      for (let z = -6; z <= 4; z++) {
        const isRail = Math.abs(x) === 2;
        add(
          x,
          -1,
          z,
          isRail ? 'deepslate_tiles' : (x + z) % 3 === 0 ? 'cracked_stone_bricks' : 'stone_bricks',
          (x * 2 + z) % 7 === 0 ? 5 : undefined
        );
      }
    }
    // Bridge parapets + flaming war barricades
    for (let z = -6; z <= 3; z += 3) {
      add(-2, 0, z, 'deepslate_bricks');
      add(-2, 1, z, z === -3 ? 'magma_block' : 'stone_bricks');
      add(2, 0, z, 'deepslate_bricks');
      add(2, 1, z, z === -3 ? 'magma_block' : 'stone_bricks');
    }
    // Far fortress gate framing silhouette
    for (let y = 0; y <= 4; y++) {
      add(-3, y, -6, 'deepslate_bricks');
      add(3, y, -6, 'deepslate_bricks');
    }
    for (let x = -3; x <= 3; x++) {
      add(x, 4, -6, 'obsidian');
    }
    add(-3, 2, -5, 'glowstone');
    add(3, 2, -5, 'glowstone');
    // Glowing lava chasm strips below the bridge sides
    for (let z = -5; z <= 2; z++) {
      add(-4, -3, z, 'lava_block');
      add(4, -3, z, 'lava_block');
    }
    return {
      blocks,
      skyPreset: 'minecraft_sunset',
      name: 'Unstable SMP War Bridge',
      group: 'Viral SMP',
      atmosphere: {
        tintColor: '#EA580C',
        tintOpacity: 0.34,
        tintBlendMode: 'soft-light',
        smokeDensity: 0.58,
        smokeColor: '#FDBA74',
        smokeHeight: 0.55,
        vignette: 0.5,
      },
    };
  }

  if (templateId === 'king_obsidian_throne') {
    // Viral SMP King / Empire Thumbnail: Elevated Gold-Trimmed Obsidian Throne + Red Carpet + Royal Pillars!
    for (let x = -5; x <= 5; x++) {
      for (let z = -4; z <= 3; z++) {
        const isCarpet = Math.abs(x) <= 1;
        add(
          x,
          -1,
          z,
          isCarpet ? 'red_wool' : (x + z) % 2 === 0 ? 'deepslate_tiles' : 'blackstone'
        );
      }
    }
    // Raised royal dais (y = 0)
    for (let x = -3; x <= 3; x++) {
      for (let z = -4; z <= -2; z++) {
        add(x, 0, z, Math.abs(x) === 3 ? 'gold_block' : 'deepslate_bricks');
      }
    }
    // Grand Obsidian & Gold Throne Seat at (0, 1..4, -3..-4)
    add(0, 1, -3, 'red_wool');
    add(-1, 1, -3, 'gold_block');
    add(1, 1, -3, 'gold_block');
    for (let y = 1; y <= 4; y++) {
      add(0, y, -4, y === 4 ? 'gold_block' : 'obsidian');
      add(-1, y, -4, y === 3 ? 'crying_obsidian' : 'deepslate_bricks');
      add(1, y, -4, y === 3 ? 'crying_obsidian' : 'deepslate_bricks');
    }
    add(0, 5, -4, 'diamond_block');
    // Flanking Imperial Columns + Glowstone Torches
    for (let y = 0; y <= 4; y++) {
      add(-4, y, -3, y === 2 ? 'gold_block' : 'obsidian');
      add(4, y, -3, y === 2 ? 'gold_block' : 'obsidian');
    }
    add(-4, 5, -3, 'glowstone');
    add(4, 5, -3, 'glowstone');
    add(-3, 1, -2, 'diamond_block');
    add(3, 1, -2, 'emerald_block');
    return {
      blocks,
      skyPreset: 'minecraft_night',
      name: 'SMP King Obsidian Throne',
      group: 'Viral SMP',
      atmosphere: {
        tintColor: '#A855F7',
        tintOpacity: 0.28,
        tintBlendMode: 'soft-light',
        smokeDensity: 0.48,
        smokeColor: '#C084FC',
        smokeHeight: 0.48,
        vignette: 0.52,
      },
    };
  }

  if (templateId === 'crystal_pvp_hole') {
    // Classic Crystal PvP / DonutSMP / ClownPierce Obsidian Blast Pit!
    for (let x = -4; x <= 4; x++) {
      for (let z = -4; z <= 3; z++) {
        const dist = Math.hypot(x, z + 0.5);
        if (dist < 2.1) {
          add(x, -1, z, (x + z) % 2 === 0 ? 'obsidian' : 'bedrock');
        } else {
          add(
            x,
            -1,
            z,
            (x + z) % 2 === 0 ? 'cobbled_deepslate' : 'obsidian',
            dist < 3.1 ? 5 : undefined
          );
        }
      }
    }
    // Jagged blasted crater walls + Respawn Anchor + Crying Obsidian glow
    for (let x = -4; x <= 4; x++) {
      if (Math.abs(x) >= 2) {
        add(x, 0, -4, 'obsidian', 6);
        add(x, 1, -4, x % 2 === 0 ? 'crying_obsidian' : 'deepslate_bricks', 4);
      }
    }
    add(-3, 2, -4, 'obsidian', 7);
    add(3, 2, -4, 'obsidian', 5);
    add(-2, 0, -2, 'obsidian');
    add(2, 0, -2, 'obsidian');
    add(0, 0, -3, 'respawn_anchor');
    add(-1, 0, -4, 'glowstone');
    add(1, 0, -4, 'glowstone');
    return {
      blocks,
      skyPreset: 'end',
      name: 'Crystal PvP Obsidian Pit',
      group: 'PvP & Traps',
      atmosphere: {
        tintColor: '#C026D3',
        tintOpacity: 0.34,
        tintBlendMode: 'overlay',
        smokeDensity: 0.54,
        smokeColor: '#E879F9',
        smokeHeight: 0.52,
        vignette: 0.54,
      },
    };
  }

  if (templateId === 'prison_pandora_cell') {
    // Dream SMP / Pandora's Vault Maximum-Security Obsidian & Lava Curtain Cell!
    for (let x = -4; x <= 4; x++) {
      for (let z = -4; z <= 3; z++) {
        add(x, -1, z, (x + z) % 2 === 0 ? 'obsidian' : 'crying_obsidian');
      }
    }
    // Massive obsidian back wall + glowing lava curtain behind!
    for (let y = 0; y <= 4; y++) {
      for (let x = -4; x <= 4; x++) {
        if (Math.abs(x) <= 1 && y >= 0 && y <= 3) {
          add(x, y, -4, 'lava_block');
        } else {
          add(x, y, -4, (x + y) % 3 === 0 ? 'crying_obsidian' : 'obsidian');
        }
      }
      add(-4, y, -3, 'obsidian');
      add(4, y, -3, 'obsidian');
      add(-4, y, -2, 'deepslate_bricks');
      add(4, y, -2, 'deepslate_bricks');
    }
    add(-3, 0, -2, 'lectern' in BG_BLOCK_PALETTE ? 'lectern' : 'bookshelf');
    add(3, 0, -2, 'barrel');
    add(-2, 0, -3, 'redstone_lamp');
    add(2, 0, -3, 'redstone_lamp');
    return {
      blocks,
      skyPreset: 'nether',
      name: 'Pandora Prison Cell',
      group: 'PvP & Traps',
      atmosphere: {
        tintColor: '#F97316',
        tintOpacity: 0.32,
        tintBlendMode: 'soft-light',
        smokeDensity: 0.55,
        smokeColor: '#FB923C',
        smokeHeight: 0.56,
        vignette: 0.58,
      },
    };
  }

  if (templateId === 'bedwars_island') {
    for (let x = -3; x <= 3; x++) {
      for (let z = -3; z <= 3; z++) {
        const isEdge = Math.abs(x) === 3 || Math.abs(z) === 3;
        add(x, -1, z, isEdge ? 'sandstone' : (x + z) % 2 === 0 ? 'white_wool' : 'end_stone');
      }
    }
    add(0, 0, -2, 'red_bed', 4);
    add(-1, 0, -2, 'end_stone', 3);
    add(1, 0, -2, 'end_stone', 2);
    add(0, 0, -3, 'oak_planks');
    add(-1, 0, -3, 'red_wool');
    add(1, 0, -3, 'red_wool');
    add(-2, 0, -2, 'red_wool');
    add(2, 0, -2, 'red_wool');
    add(0, 1, -3, 'red_wool');
    add(-3, 0, -3, 'iron_block');
    add(3, 0, -3, 'gold_block');
    return {
      blocks,
      skyPreset: 'minecraft_day',
      name: 'Bedwars Island Defense',
      atmosphere: {
        tintColor: '#38BDF8',
        tintOpacity: 0.18,
        tintBlendMode: 'soft-light',
        smokeDensity: 0.3,
        smokeColor: '#BAE6FD',
        smokeHeight: 0.42,
        vignette: 0.22,
      },
    };
  }

  if (templateId === 'lifesteal_crater') {
    // Dramatic Lifesteal SMP griefed blast crater + glowing magma/crying obsidian + ruined stone walls
    for (let x = -4; x <= 4; x++) {
      for (let z = -4; z <= 3; z++) {
        const dist = Math.hypot(x, z + 1);
        if (dist < 1.7) {
          add(x, -1, z, (x + z) % 2 === 0 ? 'magma_block' : 'obsidian');
        } else {
          add(
            x,
            -1,
            z,
            (x * 3 + z * 5) % 4 === 0
              ? 'cobbled_deepslate'
              : (x + z) % 3 === 0
                ? 'cracked_stone_bricks'
                : 'deepslate_bricks'
          );
        }
      }
    }
    // Shattered obsidian & crying obsidian base ruins in background
    for (let y = 0; y <= 3; y++) {
      add(-3, y, -3, y === 2 ? 'crying_obsidian' : 'obsidian', y === 3 ? 6 : undefined);
      add(3, y, -3, y === 1 ? 'crying_obsidian' : 'obsidian', y === 2 ? 5 : undefined);
    }
    add(-2, 0, -3, 'cracked_stone_bricks', 4);
    add(-2, 1, -3, 'cracked_stone_bricks', 7);
    add(2, 0, -3, 'deepslate_bricks', 3);
    add(2, 1, -3, 'cracked_stone_bricks', 6);
    add(0, 0, -4, 'tnt');
    add(-1, 0, -4, 'lava_block');
    add(1, 0, -4, 'lava_block');
    add(0, 1, -4, 'crying_obsidian');
    add(-4, 0, -2, 'red_nether_bricks');
    add(4, 0, -2, 'red_nether_bricks');
    return {
      blocks,
      skyPreset: 'nether',
      name: 'Lifesteal SMP Crater',
      atmosphere: {
        tintColor: '#DC2626',
        tintOpacity: 0.36,
        tintBlendMode: 'overlay',
        smokeDensity: 0.65,
        smokeColor: '#FF6B35',
        smokeHeight: 0.58,
        vignette: 0.52,
      },
    };
  }

  if (templateId === 'boys_vs_girls_smp') {
    // Iconic Split-Screen Boys vs Girls SMP Thumbnail Backdrop!
    // Left half (x < 0): Rugged Boys Stone/Cobble/Dark Oak Fortress + Blue Wool banner
    // Right half (x > 0): Aesthetic Girls Cherry/Quartz/Pink Wool Cottage + Cherry Tree
    for (let x = -4; x <= 4; x++) {
      for (let z = -3; z <= 3; z++) {
        if (x === 0) {
          add(x, -1, z, 'deepslate_tiles');
        } else if (x < 0) {
          add(x, -1, z, (x + z) % 2 === 0 ? 'cobblestone' : 'stone_bricks');
        } else {
          add(x, -1, z, (x + z) % 2 === 0 ? 'cherry_planks' : 'quartz_block');
        }
      }
    }
    // Boys Fortress Wall (Left)
    for (let x = -4; x <= -1; x++) {
      add(x, 0, -3, 'stone_bricks');
      add(x, 1, -3, x === -2 ? 'blue_wool' : 'cobblestone');
      add(x, 2, -3, x === -4 || x === -1 ? 'dark_oak_log' : 'stone_bricks');
    }
    add(-4, 3, -3, 'blue_wool');
    add(-3, 0, -2, 'crafting_table');
    add(-2, 0, -2, 'furnace_on');
    add(-1, 3, -3, 'sea_lantern');

    // Girls Aesthetic Base + Cherry Tree (Right)
    for (let x = 1; x <= 4; x++) {
      add(x, 0, -3, 'quartz_block');
      add(x, 1, -3, x === 2 ? 'pink_wool' : 'cherry_planks');
      add(x, 2, -3, x === 4 ? 'cherry_log' : 'quartz_block');
    }
    add(4, 3, -3, 'cherry_leaves');
    add(3, 3, -3, 'cherry_leaves');
    add(4, 3, -2, 'cherry_leaves');
    add(3, 0, -2, 'pink_wool');
    add(2, 0, -2, 'bookshelf');
    add(1, 3, -3, 'glowstone');
    return {
      blocks,
      skyPreset: 'minecraft_sunset',
      name: 'Boys vs Girls SMP Split',
      atmosphere: {
        tintColor: '#EC4899',
        tintOpacity: 0.22,
        tintBlendMode: 'soft-light',
        smokeDensity: 0.42,
        smokeColor: '#E9D5FF',
        smokeHeight: 0.48,
        vignette: 0.3,
      },
    };
  }

  if (templateId === 'hardcore_100_days') {
    // 100 Days Hardcore Survival Fort: Grass/Spruce/Oak watchtower, hay bales, glowing lanterns
    for (let x = -4; x <= 4; x++) {
      for (let z = -3; z <= 3; z++) {
        add(x, -1, z, Math.abs(x) <= 1 ? 'coarse_dirt' : 'grass_block');
      }
    }
    for (let y = 0; y <= 3; y++) {
      add(-3, y, -3, 'spruce_log');
      add(3, y, -3, 'spruce_log');
    }
    for (let x = -2; x <= 2; x++) {
      add(x, 0, -3, 'cobblestone');
      add(x, 1, -3, x === 0 ? 'glass' : 'oak_planks');
      add(x, 2, -3, 'spruce_planks');
    }
    add(-3, 4, -3, 'jack_o_lantern');
    add(3, 4, -3, 'jack_o_lantern');
    add(-2, 0, -2, 'hay_block');
    add(-1, 0, -2, 'hay_block');
    add(-2, 1, -2, 'hay_block');
    add(2, 0, -2, 'barrel');
    add(2, 1, -2, 'crafting_table');
    return {
      blocks,
      skyPreset: 'minecraft_sunset',
      name: '100 Days Hardcore Base',
      atmosphere: {
        tintColor: '#FF8C32',
        tintOpacity: 0.3,
        tintBlendMode: 'soft-light',
        smokeDensity: 0.44,
        smokeColor: '#FFD6A5',
        smokeHeight: 0.5,
        vignette: 0.34,
      },
    };
  }

  if (templateId === 'ancient_city') {
    // Deep Dark / Ancient City Warden Arena: Deepslate Bricks, Sculk, Sculk Catalyst, Cyan Mist
    for (let x = -4; x <= 4; x++) {
      for (let z = -3; z <= 3; z++) {
        const isSculk = (x * 5 + z * 3) % 3 === 0;
        add(x, -1, z, isSculk ? 'sculk' : 'deepslate_bricks');
      }
    }
    for (let y = 0; y <= 4; y++) {
      add(-3, y, -3, 'deepslate_tiles');
      add(3, y, -3, 'deepslate_tiles');
    }
    for (let x = -2; x <= 2; x++) {
      add(x, 4, -3, 'deepslate_bricks');
    }
    add(-2, 0, -3, 'sculk_catalyst');
    add(2, 0, -3, 'sculk_catalyst');
    add(0, 0, -3, 'sculk');
    add(-3, 2, -2, 'sea_lantern');
    add(3, 2, -2, 'sea_lantern');
    return {
      blocks,
      skyPreset: 'minecraft_night',
      name: 'Ancient City Deep Dark',
      atmosphere: {
        tintColor: '#06B6D4',
        tintOpacity: 0.32,
        tintBlendMode: 'screen',
        smokeDensity: 0.58,
        smokeColor: '#22D3EE',
        smokeHeight: 0.56,
        vignette: 0.5,
      },
    };
  }

  if (templateId === 'skyblock_island') {
    // Classic Floating Minecraft Skyblock Island + Oak Tree + Ice/Water + Chest-like Barrel
    for (let x = -2; x <= 2; x++) {
      for (let z = -2; z <= 2; z++) {
        add(x, -1, z, 'grass_block');
        if (Math.abs(x) <= 1 && Math.abs(z) <= 1) {
          add(x, -2, z, 'dirt');
        }
      }
    }
    add(0, -3, 0, 'bedrock');
    // Classic Skyblock Oak Tree
    add(-2, 0, -2, 'oak_log');
    add(-2, 1, -2, 'oak_log');
    add(-2, 2, -2, 'oak_log');
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        if (!(dx === 0 && dz === 0)) add(-2 + dx, 2, -2 + dz, 'oak_leaves');
        add(-2 + dx, 3, -2 + dz, 'oak_leaves');
      }
    }
    add(2, 0, -2, 'ice');
    add(2, -1, -1, 'water_block');
    add(1, 0, -2, 'barrel');
    return {
      blocks,
      skyPreset: 'minecraft_day',
      name: 'Skyblock Floating Island',
      atmosphere: {
        tintColor: '#60A5FA',
        tintOpacity: 0.14,
        tintBlendMode: 'soft-light',
        smokeDensity: 0.25,
        smokeColor: '#FFFFFF',
        smokeHeight: 0.35,
        vignette: 0.18,
      },
    };
  }

  if (templateId === 'end_arena') {
    for (let x = -3; x <= 3; x++) {
      for (let z = -3; z <= 3; z++) {
        add(x, -1, z, (x + z) % 4 === 0 ? 'end_stone_bricks' : 'end_stone');
      }
    }
    for (let y = 0; y <= 4; y++) {
      add(-3, y, -3, y === 2 ? 'crying_obsidian' : 'obsidian');
      add(3, y, -3, y === 3 ? 'crying_obsidian' : 'obsidian');
    }
    add(-3, 5, -3, 'beacon');
    add(3, 5, -3, 'beacon');
    add(0, 0, -3, 'purpur_block');
    return {
      blocks,
      skyPreset: 'end',
      name: 'End Dragon Arena',
      atmosphere: {
        tintColor: '#6366F1',
        tintOpacity: 0.32,
        tintBlendMode: 'soft-light',
        smokeDensity: 0.5,
        smokeColor: '#A855F7',
        smokeHeight: 0.55,
        vignette: 0.48,
      },
    };
  }

  if (templateId === 'grass_meadow') {
    // 7x7 Grass floor at y=-1 (top surface sits right at y=0 under Steve's feet!)
    for (let x = -3; x <= 3; x++) {
      for (let z = -3; z <= 3; z++) {
        add(x, -1, z, 'grass_block');
      }
    }
    // Gentle elevated hill + mini Minecraft Oak Tree behind character
    for (let x = -3; x <= 3; x++) {
      add(x, 0, -3, 'grass_block');
    }
    add(-3, 0, -2, 'grass_block');
    add(3, 0, -2, 'grass_block');
    // Oak trunk at (-2, 1..3, -3)
    add(-2, 1, -3, 'oak_log');
    add(-2, 2, -3, 'oak_log');
    add(-2, 3, -3, 'oak_log');
    // Oak leaves canopy (preserve oak_log trunk at dx=0, dz=0 on y=3)
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        if (!(dx === 0 && dz === 0)) {
          add(-2 + dx, 3, -3 + dz, 'oak_leaves');
        }
        add(-2 + dx, 4, -3 + dz, 'oak_leaves');
      }
    }
    add(-2, 5, -3, 'oak_leaves');
    return { blocks, skyPreset: 'minecraft_day', name: 'Minecraft Grass Meadow' };
  }

  if (templateId === 'stone_arena') {
    for (let x = -3; x <= 3; x++) {
      for (let z = -3; z <= 3; z++) {
        const isBorder = Math.abs(x) === 3 || Math.abs(z) === 3;
        add(x, -1, z, isBorder ? 'cobblestone' : 'stone_bricks');
      }
    }
    // Four stone brick corner pillars
    for (const [px, pz] of [
      [-3, -3],
      [3, -3],
    ]) {
      add(px, 0, pz, 'stone_bricks');
      add(px, 1, pz, 'stone_bricks');
      add(px, 2, pz, 'stone_bricks');
      add(px, 3, pz, 'glowstone');
    }
    for (let x = -2; x <= 2; x++) {
      add(x, 0, -3, 'stone_bricks');
      add(x, 1, -3, 'stone_bricks');
    }
    return { blocks, skyPreset: 'studio_dark', name: 'Stone Brick Arena' };
  }

  if (templateId === 'diamond_cave') {
    for (let x = -3; x <= 3; x++) {
      for (let z = -3; z <= 2; z++) {
        add(x, -1, z, (x + z) % 3 === 0 ? 'deepslate' : 'stone');
      }
    }
    for (let x = -3; x <= 3; x++) {
      for (let y = 0; y <= 3; y++) {
        let blk = (x * 7 + y * 13) % 4 === 0 ? 'deepslate' : 'stone';
        if ((x === -1 && y === 1) || (x === 2 && y === 2) || (x === 0 && y === 2)) {
          blk = 'diamond_ore';
        } else if (x === -2 && y === 2) {
          blk = 'emerald_ore';
        }
        add(x, y, -3, blk);
      }
    }
    add(3, 0, -2, 'diamond_block');
    add(-3, 0, -2, 'glowstone');
    return { blocks, skyPreset: 'minecraft_night', name: 'Diamond Cave Wall' };
  }

  if (templateId === 'nether_portal') {
    for (let x = -3; x <= 3; x++) {
      for (let z = -3; z <= 2; z++) {
        add(
          x,
          -1,
          z,
          Math.abs(x) <= 1 ? 'nether_bricks' : (x + z) % 2 === 0 ? 'blackstone' : 'netherrack'
        );
      }
    }
    // Classic 4x5 Obsidian Nether Portal frame behind character at z = -3
    for (let x = -2; x <= 1; x++) {
      add(x, 0, -3, 'obsidian');
      add(x, 4, -3, 'obsidian');
    }
    for (let y = 1; y <= 3; y++) {
      add(-2, y, -3, y === 2 ? 'crying_obsidian' : 'obsidian');
      add(1, y, -3, y === 2 ? 'crying_obsidian' : 'obsidian');
      // Interactive lit Nether Portal interior blocks (controlled by netherPortalLit toggle!)
      add(-1, y, -3, 'nether_portal');
      add(0, y, -3, 'nether_portal');
    }
    add(-3, 0, -2, 'glowstone');
    add(2, 0, -2, 'glowstone');
    add(-3, 0, -3, 'magma_block');
    add(2, 0, -3, 'magma_block');
    return {
      blocks,
      skyPreset: 'nether',
      name: 'Nether Portal Escape',
      netherPortalLit: true,
      atmosphere: {
        tintColor: '#9333EA',
        tintOpacity: 0.28,
        tintBlendMode: 'soft-light',
        smokeDensity: 0.56,
        smokeColor: '#C084FC',
        smokeHeight: 0.54,
        vignette: 0.46,
      },
    };
  }

  // oak_cottage
  for (let x = -3; x <= 3; x++) {
    for (let z = -3; z <= 2; z++) {
      add(x, -1, z, 'oak_planks');
    }
  }
  for (let y = 0; y <= 3; y++) {
    add(-3, y, -3, 'oak_log');
    add(3, y, -3, 'oak_log');
  }
  for (let x = -2; x <= 2; x++) {
    add(x, 0, -3, 'spruce_planks');
    add(x, 3, -3, 'oak_planks');
    add(x, 1, -3, x === 0 ? 'glass' : 'oak_planks');
    add(x, 2, -3, x === 0 ? 'glass' : 'oak_planks');
  }
  add(-2, 0, -2, 'crafting_table');
  add(-1, 0, -2, 'furnace');
  add(2, 0, -2, 'bookshelf');
  add(2, 1, -2, 'bookshelf');
  return { blocks, skyPreset: 'minecraft_sunset', name: 'Oak Cottage Studio' };
}

export function serializeBackgroundWorld(bg: BackgroundWorldData): string {
  return JSON.stringify(
    {
      format: 'uobg',
      schemaVersion: BACKGROUND_SCHEMA_VERSION,
      name: bg.name,
      skyPreset: bg.skyPreset,
      visible: bg.visible,
      blocks: bg.blocks,
      backdropImage: bg.backdropImage ?? createDefaultBackdropImage(),
      atmosphere: bg.atmosphere ?? createDefaultAtmosphere(),
      netherPortalLit: bg.netherPortalLit ?? true,
      netherPortalGlow: bg.netherPortalGlow ?? 1.25,
      showClouds: bg.showClouds !== false,
      showWorldHorizon: bg.showWorldHorizon !== false,
      showSunRays: bg.showSunRays !== false,
      armyCrowdCount: bg.armyCrowdCount ?? 0,
      armyFormation: bg.armyFormation ?? 'rows',
      armyArmorStyle: bg.armyArmorStyle ?? 'random',
      armyWeaponStyle: bg.armyWeaponStyle ?? 'sword_shield',
      armySkinStyle: bg.armySkinStyle ?? 'random_players',
      armySeed: bg.armySeed ?? 1,
    },
    null,
    2
  );
}

export function parseBackgroundWorld(rawJson: string): {
  ok: boolean;
  data?: BackgroundWorldData;
  error?: string;
} {
  try {
    const parsed = JSON.parse(rawJson) as Partial<BackgroundWorldData>;
    if (!parsed || typeof parsed !== 'object') {
      return { ok: false, error: 'Background file is not valid JSON.' };
    }
    if (parsed.format && parsed.format !== 'uobg') {
      return { ok: false, error: `Unsupported background format "${String(parsed.format)}". Expected .uobg.json.` };
    }
    if (!Array.isArray(parsed.blocks)) {
      return { ok: false, error: 'Background file is missing a valid blocks array.' };
    }

    const parsedBlocks: BackgroundBlock[] = [];
    for (let i = 0; i < parsed.blocks.length; i++) {
      const item = parsed.blocks[i];
      if (
        item &&
        typeof item.x === 'number' &&
        typeof item.y === 'number' &&
        typeof item.z === 'number' &&
        typeof item.blockId === 'string' &&
        item.blockId.length > 0
      ) {
        const bx = Number(item.x.toFixed(3));
        const by = Number(item.y.toFixed(3));
        const bz = Number(item.z.toFixed(3));
        const stage =
          typeof item.destroyStage === 'number' && item.destroyStage >= 0 && item.destroyStage <= 9
            ? Math.round(item.destroyStage)
            : undefined;
        const rotation: Vec3 | undefined =
          Array.isArray(item.rotation) && item.rotation.length === 3
            ? [Number(item.rotation[0]) || 0, Number(item.rotation[1]) || 0, Number(item.rotation[2]) || 0]
            : undefined;
        const scale: Vec3 | undefined =
          Array.isArray(item.scale) && item.scale.length === 3
            ? [
                Math.max(0.1, Number(item.scale[0]) || 1),
                Math.max(0.1, Number(item.scale[1]) || 1),
                Math.max(0.1, Number(item.scale[2]) || 1),
              ]
            : undefined;
        parsedBlocks.push({
          uid: typeof item.uid === 'string' && item.uid.length > 0 ? item.uid : `imp_${i}_${Math.round(bx)}_${Math.round(by)}_${Math.round(bz)}`,
          x: bx,
          y: by,
          z: bz,
          blockId: item.blockId,
          ...(typeof item.shape === 'string' ? { shape: item.shape } : {}),
          ...(stage !== undefined ? { destroyStage: stage } : {}),
          ...(rotation ? { rotation } : {}),
          ...(scale ? { scale } : {}),
        });
      }
    }

    const skyPreset: BackgroundSkyPreset =
      parsed.skyPreset && parsed.skyPreset in SKY_PRESET_CONFIGS
        ? parsed.skyPreset
        : 'studio_dark';

    const backdropImage: BackdropImageSettings = {
      ...createDefaultBackdropImage(),
      ...(parsed.backdropImage && typeof parsed.backdropImage === 'object'
        ? parsed.backdropImage
        : {}),
    };
    const atmosphere: BackgroundAtmosphereSettings = {
      ...createDefaultAtmosphere(),
      ...(parsed.atmosphere && typeof parsed.atmosphere === 'object'
        ? parsed.atmosphere
        : {}),
    };

    return {
      ok: true,
      data: {
        format: 'uobg',
        schemaVersion: BACKGROUND_SCHEMA_VERSION,
        name: typeof parsed.name === 'string' && parsed.name.trim() ? parsed.name : 'Imported Backdrop',
        skyPreset,
        visible: parsed.visible !== false,
        blocks: ensureBgBlockUids(parsedBlocks),
        backdropImage,
        atmosphere,
        netherPortalLit: parsed.netherPortalLit !== false,
        netherPortalGlow:
          typeof parsed.netherPortalGlow === 'number' ? parsed.netherPortalGlow : 1.25,
        showClouds: parsed.showClouds !== false,
        showWorldHorizon: parsed.showWorldHorizon !== false,
        showSunRays: parsed.showSunRays !== false,
        armyCrowdCount:
          typeof parsed.armyCrowdCount === 'number'
            ? Math.max(0, Math.min(100, Math.round(parsed.armyCrowdCount)))
            : 0,
        armyFormation: parsed.armyFormation ?? 'rows',
        armyArmorStyle: parsed.armyArmorStyle ?? 'random',
        armyWeaponStyle: parsed.armyWeaponStyle ?? 'sword_shield',
        armySkinStyle: parsed.armySkinStyle ?? 'random_players',
        armySeed: typeof parsed.armySeed === 'number' ? Math.round(parsed.armySeed) : 1,
      },
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to parse background file.',
    };
  }
}

export function createDefaultSavedBackgroundSets(): SavedBackgroundSet[] {
  const starterDefs: Array<{ id: StarterBackdropTemplateId; group: BackgroundSetGroup }> = [
    // 1. FEATURED DEFAULT: Full Un-Chopped Original "The Ethereal" City
    { id: 'ethereal_full_world', group: 'The Ethereal' },

    // 2. Top Viral SMP Thumbnail Arenas
    { id: 'castle_siege_courtyard', group: 'Viral SMP' },
    { id: 'highground_cliff_edge', group: 'Viral SMP' },
    { id: 'stronghold_portal_room', group: 'Viral SMP' },
    { id: 'atlantis_ocean_ruins', group: 'Viral SMP' },
    { id: 'bedrock_sky_bridge', group: 'Viral SMP' },
    { id: 'senpai_obsidian_trap', group: 'Viral SMP' },
    { id: 'psd1_mace_vault', group: 'Viral SMP' },
    { id: 'king_obsidian_throne', group: 'Viral SMP' },

    // 3. PvP & Traps
    { id: 'crystal_pvp_hole', group: 'PvP & Traps' },
    { id: 'prison_pandora_cell', group: 'PvP & Traps' },
    { id: 'bedwars_island', group: 'PvP & Traps' },
    { id: 'end_arena', group: 'PvP & Traps' },
    { id: 'stone_arena', group: 'PvP & Traps' },

    // 4. Official Cinematic Worlds
    { id: 'plains_village_square', group: 'Cinematic' },
    { id: 'desert_pyramid_temple', group: 'Cinematic' },
    { id: 'nether_fortress_bridge', group: 'Cinematic' },
    { id: 'ancient_city', group: 'Cinematic' },
    { id: 'nether_portal', group: 'Cinematic' },

    // 5. Basic / Older Procedural Sets (cleanly tucked at the back)
    { id: 'sunlit_forest_clearing', group: 'Basic Sets' },
    { id: 'imposter_grass_clearing', group: 'Basic Sets' },
    { id: 'secret_crimson_vault', group: 'Basic Sets' },
    { id: 'unstable_bridge_war', group: 'Basic Sets' },
    { id: 'lifesteal_crater', group: 'Basic Sets' },
    { id: 'boys_vs_girls_smp', group: 'Basic Sets' },
    { id: 'hardcore_100_days', group: 'Basic Sets' },
    { id: 'skyblock_island', group: 'Basic Sets' },
    { id: 'diamond_cave', group: 'Basic Sets' },
    { id: 'grass_meadow', group: 'Basic Sets' },
    { id: 'oak_cottage', group: 'Basic Sets' },
  ];
  return starterDefs.map(({ id: tplId, group }, idx) => {
    const tpl = createStarterBackdropTemplate(tplId);
    return {
      id: `bgset-builtin-${tplId}`,
      name: tpl.name,
      builtIn: true,
      group,
      templateId: tplId,
      updatedAt: 1700000000000 + idx,
      data: {
        format: 'uobg',
        schemaVersion: BACKGROUND_SCHEMA_VERSION,
        name: tpl.name,
        skyPreset: tpl.skyPreset,
        visible: true,
        blocks: tpl.blocks,
        backdropImage: createDefaultBackdropImage(),
        atmosphere: tpl.atmosphere ?? createDefaultAtmosphere(),
        netherPortalLit: tpl.netherPortalLit ?? true,
        netherPortalGlow: 1.3,
        showClouds: tpl.showClouds !== false,
        showWorldHorizon: tpl.showWorldHorizon !== false,
        showSunRays: tpl.showSunRays !== false,
      },
    };
  });
}

const sharedUnitBoxGeo = new THREE.BoxGeometry(1, 1, 1);
const sharedPortalSlabGeo = new THREE.BoxGeometry(1, 1, 0.24);
const sharedPortalParticleGeo = new THREE.BoxGeometry(0.09, 0.09, 0.09);

/**
 * Builds the Three.js Group for the Block-by-Block Minecraft Background World.
 * Every block is strictly 1.0 x 1.0 x 1.0 official Minecraft block units (16x16x16 pixels),
 * centered at (x + 0.5, y + 0.5, z + 0.5) so y = -1 blocks have their top surface at y = 0.0!
 * Supports 3D Beds, official destroy_stage crack overlays, and Interactive Nether Portal Light-Up
 * (swirling purple portal panes + dynamic purple PointLight + floating portal sparkles)!
 */
export function buildBackgroundWorldGroup(
  blocks: BackgroundBlock[],
  officialLookup?: OfficialTextureLookup | null,
  options?: {
    netherPortalLit?: boolean;
    netherPortalGlow?: number;
  }
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'UltraOP_BackgroundWorld';

  const portalLit = options?.netherPortalLit !== false;
  const portalGlow = Math.max(0, Math.min(2.5, options?.netherPortalGlow ?? 1.25));
  const matCache = new Map<string, THREE.MeshLambertMaterial[]>();
  const portalCenters: Array<[number, number, number]> = [];

  const hasShapedBlocks = blocks.some((b) => b.shape !== undefined && b.shape !== 'cube');
  const useBatchedMesher = blocks.length > 450 || hasShapedBlocks;
  const batchedBlocks: BackgroundBlock[] = [];

  for (let idx = 0; idx < blocks.length; idx++) {
    const blk = blocks[idx];
    const blockUid = getBgBlockUid(blk, idx);
    const rot = blk.rotation ?? [0, 0, 0];
    const scl = blk.scale ?? [1, 1, 1];

    // Interactive Nether Portal Tiles (toggleable Lit / Unlit!)
    if (blk.blockId === 'nether_portal') {
      if (!portalLit) continue; // Extinguished portal: hollow Obsidian frame!
      const cx = blk.x + 0.5;
      const cy = blk.y + 0.5;
      const cz = blk.z + 0.5;
      portalCenters.push([cx, cy, cz]);

      const portalTex = officialLookup?.getBlockTexture?.('nether_portal') ?? null;
      if (portalTex) {
        portalTex.wrapS = THREE.RepeatWrapping;
        portalTex.wrapT = THREE.RepeatWrapping;
        const pImg = portalTex.image as { width?: number; height?: number } | undefined;
        if (pImg && pImg.width && pImg.height && pImg.height > pImg.width) {
          portalTex.repeat.set(1, pImg.width / pImg.height);
        }
      }
      const portalMat = new THREE.MeshBasicMaterial({
        map: portalTex,
        color: portalTex ? 0xe9b8ff : 0xa855f7,
        transparent: true,
        opacity: Math.min(0.95, 0.72 + portalGlow * 0.14),
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const portalMesh = new THREE.Mesh(sharedPortalSlabGeo, portalMat);
      portalMesh.position.set(cx, cy, cz);
      portalMesh.rotation.order = 'YXZ';
      portalMesh.rotation.set(
        (rot[0] * Math.PI) / 180,
        (rot[1] * Math.PI) / 180,
        (rot[2] * Math.PI) / 180
      );
      portalMesh.scale.set(scl[0], scl[1], scl[2]);
      portalMesh.renderOrder = 8;
      portalMesh.userData = {
        entityType: 'bgBlock',
        blockUid,
        isBackgroundBlock: true,
        isNetherPortalMesh: true,
        blockX: blk.x,
        blockY: blk.y,
        blockZ: blk.z,
        blockId: blk.blockId,
      };
      group.add(portalMesh);
      continue;
    }

    if (isBedAssetId(blk.blockId)) {
      const bedGrp = build3DMinecraftBedGroup(blk.blockId);
      bedGrp.position.set(blk.x + 0.5, blk.y, blk.z + 0.5);
      bedGrp.rotation.order = 'YXZ';
      bedGrp.rotation.set(
        (rot[0] * Math.PI) / 180,
        (rot[1] * Math.PI) / 180,
        (rot[2] * Math.PI) / 180
      );
      bedGrp.scale.set(scl[0], scl[1], scl[2]);
      bedGrp.userData = {
        entityType: 'bgBlock',
        blockUid,
        isBackgroundBlock: true,
        isBedBgBlock: true,
        blockX: blk.x,
        blockY: blk.y,
        blockZ: blk.z,
        blockId: blk.blockId,
      };
      bedGrp.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          child.userData = {
            entityType: 'bgBlock',
            blockUid,
            isBackgroundBlock: true,
            isBedBgBlock: true,
            blockX: blk.x,
            blockY: blk.y,
            blockZ: blk.z,
            blockId: blk.blockId,
          };
        }
      });
      if (blk.destroyStage !== undefined && blk.destroyStage >= 0) {
        const mattress = bedGrp.children[0];
        if (mattress instanceof THREE.Mesh) {
          applyDestroyCrackToBlockMesh(mattress, blk.destroyStage, officialLookup);
        }
      }
      group.add(bedGrp);
      continue;
    }

    const isDefaultTransform =
      rot[0] === 0 &&
      rot[1] === 0 &&
      rot[2] === 0 &&
      scl[0] === 1 &&
      scl[1] === 1 &&
      scl[2] === 1 &&
      (blk.destroyStage === undefined || blk.destroyStage < 0);

    // Send all default-transform blocks in large / shaped builds through our high-speed face-culled shape mesher!
    if (useBatchedMesher && isDefaultTransform) {
      batchedBlocks.push(blk);
      continue;
    }

    const catalogDef = getCatalogAssetById(blk.blockId);
    const isSpecial3DBlock =
      blk.blockId === 'end_portal_frame' ||
      (catalogDef &&
        (catalogDef.shapeType === 'block_stairs' ||
          catalogDef.shapeType === 'block_slab' ||
          catalogDef.shapeType === 'block_chest' ||
          catalogDef.shapeType === 'block_enchanting_table' ||
          catalogDef.shapeType === 'block_anvil' ||
          catalogDef.shapeType === 'block_heavy_core' ||
          catalogDef.shapeType === 'block_beacon' ||
          catalogDef.shapeType === 'block_dragon_egg' ||
          catalogDef.shapeType === 'block_cross' ||
          catalogDef.shapeType === 'block_door' ||
          catalogDef.shapeType === 'torch' ||
          catalogDef.shapeType === 'lantern' ||
          catalogDef.shapeType === 'end_crystal'));

    if (isSpecial3DBlock && catalogDef) {
      const modelGroup = buildCatalogAssetMesh(catalogDef, undefined, null, officialLookup);
      const yOffset =
        catalogDef.shapeType === 'torch'
          ? blk.y + 0.06
          : catalogDef.shapeType === 'lantern'
            ? blk.y + 0.28
            : blk.y + 0.5;
      modelGroup.position.set(blk.x + 0.5, yOffset, blk.z + 0.5);
      modelGroup.rotation.order = 'YXZ';
      modelGroup.rotation.set(
        (rot[0] * Math.PI) / 180,
        (rot[1] * Math.PI) / 180,
        (rot[2] * Math.PI) / 180
      );
      modelGroup.scale.set(scl[0], scl[1], scl[2]);
      const meta = {
        entityType: 'bgBlock',
        blockUid,
        isBackgroundBlock: true,
        isSpecial3DBgBlock: true,
        blockX: blk.x,
        blockY: blk.y,
        blockZ: blk.z,
        blockId: blk.blockId,
      };
      modelGroup.userData = meta;
      modelGroup.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          child.userData = meta;
        }
      });
      group.add(modelGroup);
      continue;
    }

    let mats = matCache.get(blk.blockId);
    if (!mats) {
      mats = getBlockFaceMaterials(blk.blockId, officialLookup);
      matCache.set(blk.blockId, mats);
    }

    const mesh = new THREE.Mesh(sharedUnitBoxGeo, mats);
    mesh.position.set(blk.x + 0.5, blk.y + 0.5, blk.z + 0.5);
    mesh.rotation.order = 'YXZ';
    mesh.rotation.set(
      (rot[0] * Math.PI) / 180,
      (rot[1] * Math.PI) / 180,
      (rot[2] * Math.PI) / 180
    );
    mesh.scale.set(scl[0], scl[1], scl[2]);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData = {
      entityType: 'bgBlock',
      blockUid,
      isBackgroundBlock: true,
      blockX: blk.x,
      blockY: blk.y,
      blockZ: blk.z,
      blockId: blk.blockId,
    };
    if (blk.destroyStage !== undefined && blk.destroyStage >= 0) {
      applyDestroyCrackToBlockMesh(mesh, blk.destroyStage, officialLookup);
    }
    group.add(mesh);
  }

  // Emit face-culled, AO-shaded, shape-accurate batched voxel meshes!
  if (batchedBlocks.length > 0) {
    const { group: batchedGroup } = buildBatchedMinecraftBlocksGroup(batchedBlocks, officialLookup);
    group.add(batchedGroup);
  }

  // Dynamic Purple Nether Portal Illumination + Floating Portal Sparkles when Lit!
  if (portalLit && portalCenters.length > 0 && portalGlow > 0.01) {
    let sx = 0;
    let sy = 0;
    let sz = 0;
    for (const [px, py, pz] of portalCenters) {
      sx += px;
      sy += py;
      sz += pz;
    }
    const cx = sx / portalCenters.length;
    const cy = sy / portalCenters.length;
    const cz = sz / portalCenters.length;

    const portalLight = new THREE.PointLight('#C084FC', 3.4 * portalGlow, 14, 1.4);
    portalLight.position.set(cx, cy, cz + 1.15);
    group.add(portalLight);

    const backLight = new THREE.PointLight('#9333EA', 2.0 * portalGlow, 10, 1.5);
    backLight.position.set(cx, cy, cz - 1.0);
    group.add(backLight);

    const sparkMatA = new THREE.MeshBasicMaterial({ color: '#E879F9' });
    const sparkMatB = new THREE.MeshBasicMaterial({ color: '#A855F7' });
    for (let i = 0; i < 16; i++) {
      const sp = new THREE.Mesh(sharedPortalParticleGeo, i % 2 === 0 ? sparkMatA : sparkMatB);
      const ang = (i / 16) * Math.PI * 2;
      const spreadX = Math.cos(ang) * (0.4 + (i % 4) * 0.32);
      const spreadY = ((i % 5) - 2) * 0.52;
      const spreadZ = 0.25 + (i % 3) * 0.45;
      sp.position.set(cx + spreadX, cy + spreadY, cz + spreadZ);
      sp.userData = { isPortalSparkle: true, basePos: [cx + spreadX, cy + spreadY, cz + spreadZ], phase: i * 0.65 };
      group.add(sp);
    }
  }

  return group;
}
