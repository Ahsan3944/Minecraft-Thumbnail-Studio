import React, { useEffect, useState } from 'react';
import {
  Blocks,
  BookOpen,
  CheckCircle2,
  ExternalLink,
  RefreshCw,
  Search,
  Sparkles,
  Sword,
  X,
} from 'lucide-react';
import { useStudioStore } from '../store/useStudioStore';

interface WikiFileItem {
  title: string;
  label: string;
  key: string;
  kind: 'item' | 'block';
  proxyUrl: string;
  width: number;
  height: number;
}

interface WikiArticleItem {
  title: string;
  snippet: string;
  url: string;
}

const QUICK_SEARCH_CHIPS = [
  'Diamond Sword',
  'Netherite',
  'Trident',
  'Grass Block',
  'Emerald',
  'Obsidian',
  'Enchanting',
  'Shield',
];

export const WikiBrowserModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const wikiSynced = useStudioStore((s) => s.wikiSynced);
  const wikiSyncing = useStudioStore((s) => s.wikiSyncing);
  const wikiResolvedCount = useStudioStore((s) => s.wikiResolvedCount);
  const syncOfficialMinecraftWiki = useStudioStore((s) => s.syncOfficialMinecraftWiki);
  const applyWikiTextureToStudio = useStudioStore((s) => s.applyWikiTextureToStudio);

  const [query, setQuery] = useState('Diamond');
  const [kind, setKind] = useState<'all' | 'item' | 'block'>('all');
  const [loading, setLoading] = useState(false);
  const [files, setFiles] = useState<WikiFileItem[]>([]);
  const [articles, setArticles] = useState<WikiArticleItem[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const runSearch = async (searchText: string, filterKind: 'all' | 'item' | 'block') => {
    const q = searchText.trim();
    if (!q) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const resp = await fetch(
        `/api/wiki/search?q=${encodeURIComponent(q)}&kind=${encodeURIComponent(filterKind)}`
      );
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const data = (await resp.json()) as {
        query?: string;
        textures?: Array<{
          title: string;
          cleanName: string;
          textureKey: string;
          width: number;
          height: number;
          proxyUrl: string;
        }>;
        articles?: WikiArticleItem[];
        error?: string;
      };
      if (data.error) throw new Error(data.error);
      const mapped: WikiFileItem[] = (data.textures ?? []).map((t) => ({
        title: t.title,
        label: t.cleanName || t.title.replace(/^File:/i, '').replace(/\.png$/i, ''),
        key: t.textureKey || 'wiki_item',
        kind: /texture|block|ore|planks|log|stone|brick|glass|leaves|obsidian|netherrack/i.test(
          t.title
        )
          ? 'block'
          : 'item',
        proxyUrl: t.proxyUrl,
        width: t.width,
        height: t.height,
      }));
      setFiles(mapped);
      setArticles(data.articles ?? []);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to reach Official Minecraft Wiki.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void runSearch('Diamond', 'all');
  }, []);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Official Minecraft Wiki Asset Browser"
      data-testid="wiki-browser-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
    >
      <div className="w-full max-w-5xl max-h-[88vh] flex flex-col bg-[#161920] border border-[#2D3444] rounded-lg shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-[#272D3A]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded bg-emerald-600/20 border border-emerald-500/50 flex items-center justify-center">
              <BookOpen className="w-4 h-4 text-emerald-400" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-[#F1F5F9]">
                Official Minecraft Wiki Library (minecraft.wiki)
              </h2>
              <p className="text-xs text-[#8D97A8]">
                Official Minecraft Wiki (migrated from Fandom to minecraft.wiki) — pull real Java Edition blocks, weapons, items &amp; enchantment details A–Z.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Minecraft Wiki Browser"
            className="p-1.5 text-[#8D97A8] hover:text-white hover:bg-[#232936] rounded"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Sync Banner + Search Controls */}
        <div className="p-3.5 bg-[#12151C] border-b border-[#252C3A] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded bg-[#181C25] border border-[#272D3A]">
            <div className="flex items-center gap-2 text-xs">
              {wikiSynced ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              ) : (
                <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
              )}
              <span className="text-[#E8ECF2]">
                {wikiSynced
                  ? `Official Minecraft Wiki Synced — ${wikiResolvedCount} genuine Java Edition block & item textures active across the 3D scene.`
                  : 'Sync official Java Edition swords, tools, items, and blocks directly from minecraft.wiki.'}
              </span>
            </div>
            <button
              type="button"
              disabled={wikiSyncing}
              onClick={() => void syncOfficialMinecraftWiki(false)}
              data-testid="wiki-sync-core-btn"
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white rounded whitespace-nowrap"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${wikiSyncing ? 'animate-spin' : ''}`} />
              {wikiSyncing ? 'Syncing Wiki...' : wikiSynced ? 'Re-Sync Core Textures' : 'Sync Official Textures'}
            </button>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void runSearch(query, kind);
            }}
            className="flex flex-wrap items-center gap-2"
          >
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-4 h-4 text-[#7C8698] absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search any Minecraft block, weapon, item, or enchantment (e.g. Netherite Sword, Beacon, Trident)..."
                aria-label="Search Official Minecraft Wiki"
                data-testid="wiki-search-input"
                className="w-full bg-[#181C24] border border-[#2C3444] focus:border-emerald-500 rounded pl-8 pr-3 py-1.5 text-xs text-[#F1F5F9] outline-none"
              />
            </div>

            <div className="flex items-center gap-1">
              {(
                [
                  ['all', 'All'],
                  ['item', 'Items & Weapons'],
                  ['block', 'Blocks'],
                ] as const
              ).map(([id, lbl]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setKind(id);
                    void runSearch(query, id);
                  }}
                  className={`px-2.5 py-1.5 text-xs rounded border ${
                    kind === id
                      ? 'bg-sky-600 border-sky-500 text-white font-medium'
                      : 'bg-[#181C24] border-[#272D3A] text-[#9AA4B5] hover:text-white'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>

            <button
              type="submit"
              disabled={loading}
              data-testid="wiki-search-submit"
              className="px-4 py-1.5 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white rounded"
            >
              {loading ? 'Searching...' : 'Search Wiki'}
            </button>
          </form>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] text-[#7D8798]">Quick:</span>
            {QUICK_SEARCH_CHIPS.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => {
                  setQuery(chip);
                  void runSearch(chip, kind);
                }}
                className="px-2 py-0.5 text-[11px] bg-[#1B1F29] hover:bg-[#252D3D] border border-[#272D3A] text-[#C8D0DE] rounded"
              >
                {chip}
              </button>
            ))}
          </div>
        </div>

        {/* Results Grid */}
        <div className="flex-1 overflow-y-auto p-4 space-y-5">
          {errorMsg && (
            <div className="p-3 bg-rose-950/60 border border-rose-600/50 rounded text-xs text-rose-200">
              {errorMsg}
            </div>
          )}

          {/* Official PNG Textures */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-[#9AA4B5]">
                Official Minecraft Wiki Textures ({files.length})
              </h3>
              <span className="text-[11px] text-[#7D8798]">
                Click to equip as 3D voxel-extruded weapon/item or paint as 3D background block
              </span>
            </div>

            {files.length === 0 && !loading ? (
              <div className="p-5 text-center text-xs text-[#7D8798] bg-[#12151C] border border-[#242A36] rounded">
                No official texture PNGs matched &quot;{query}&quot;. Try searching a specific Minecraft item or block name (e.g. Diamond Sword, Creeper, Emerald Block).
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2.5">
                {files.map((item) => (
                  <div
                    key={item.title}
                    data-testid="wiki-texture-card"
                    className="bg-[#1B1F29] border border-[#272D3A] hover:border-emerald-500/60 rounded-md p-2 flex flex-col gap-2 transition-colors"
                  >
                    <div className="aspect-square checkerboard-bg rounded border border-[#252C3A] flex items-center justify-center p-2 overflow-hidden">
                      <img
                        src={item.proxyUrl}
                        alt={item.label}
                        className="w-14 h-14 object-contain"
                        style={{ imageRendering: 'pixelated' }}
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="text-[11px] font-medium text-[#F1F5F9] truncate" title={item.label}>
                        {item.label}
                      </div>
                      <div className="text-[10px] font-mono-num text-[#7D8798]">
                        {item.kind === 'block' ? 'Block' : 'Item'} · {item.width}×{item.height}
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-1 mt-auto">
                      <button
                        type="button"
                        onClick={() => {
                          applyWikiTextureToStudio('item', item.key, item.label, item.proxyUrl);
                          onClose();
                        }}
                        title="Equip as 3D extruded item in Steve's hand"
                        className="flex items-center justify-center gap-1 py-1 text-[10px] font-medium bg-emerald-600 hover:bg-emerald-500 text-white rounded"
                      >
                        <Sword className="w-2.5 h-2.5" />
                        Equip
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          applyWikiTextureToStudio('block', item.key, item.label, item.proxyUrl);
                          onClose();
                        }}
                        title="Use as 3D block in Background Builder"
                        className="flex items-center justify-center gap-1 py-1 text-[10px] font-medium bg-sky-600 hover:bg-sky-500 text-white rounded"
                      >
                        <Blocks className="w-2.5 h-2.5" />
                        Block
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Official Wiki Articles & Specs (Enchantments, Mechanics, Crafting A-Z) */}
          {articles.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-[#9AA4B5]">
                Minecraft Wiki Encyclopedia Entries ({articles.length})
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {articles.map((art) => (
                  <div
                    key={art.title}
                    className="p-2.5 bg-[#12151C] border border-[#252C3A] rounded space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-emerald-300">{art.title}</span>
                      <a
                        href={art.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[10px] text-[#8D97A8] hover:text-white flex items-center gap-0.5 shrink-0"
                      >
                        minecraft.wiki
                        <ExternalLink className="w-2.5 h-2.5" />
                      </a>
                    </div>
                    <p className="text-[11px] text-[#9AA4B5] line-clamp-2">{art.snippet}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
