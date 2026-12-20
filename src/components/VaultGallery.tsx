import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Calculator,
  Check,
  CheckSquare,
  FolderPlus,
  Heart,
  ImagePlus,
  KeyRound,
  Lock,
  Play,
  Plus,
  Search,
  Settings,
  Shield,
  ShieldAlert,
  Square,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { AutoLockMode, VaultAlbum, VaultMediaItem, VaultScope, VaultSettings } from '../types';
import {
  clearScopeMedia,
  createVaultItemFromFile,
  deleteAlbum,
  deleteMediaItems,
  formatBytes,
  formatDuration,
  getAllAlbums,
  getAllMedia,
  saveAlbum,
  saveMediaItem,
} from '../utils/vaultDb';
import { MediaLightbox } from './MediaLightbox';
import { GlassBackdrop } from './GlassBackdrop';
import { AppLockOverlay } from './AppLockOverlay';

interface VaultGalleryProps {
  scope: VaultScope;
  settings: VaultSettings;
  onExitToCalculator: () => void;
  onUpdateSettings: (patch: Partial<VaultSettings>) => void;
  onVerifyAppLock: (pin: string) => Promise<'real' | 'decoy' | 'wrong'>;
  onSwitchScope: (scope: VaultScope) => void;
  onOpenChangePin: () => void;
  onOpenDecoyPin: () => void;
  onNotify: (text: string, kind?: 'neutral' | 'success' | 'error') => void;
}

type FilterTab = 'all' | 'image' | 'video' | 'favorites';

const MediaTile: React.FC<{
  item: VaultMediaItem;
  index: number;
  selected: boolean;
  selectMode: boolean;
  onClick: () => void;
  onToggleFavorite: (e: React.MouseEvent) => void;
}> = ({ item, index, selected, selectMode, onClick, onToggleFavorite }) => {
  const [thumbUrl, setThumbUrl] = useState<string>('');
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    const source = item.thumbnailBlob || (item.kind === 'image' ? item.blob : null);
    if (!source) {
      setThumbUrl('');
      return;
    }
    const url = URL.createObjectURL(source);
    setThumbUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [item.thumbnailBlob, item.blob, item.kind]);

  return (
    <button
      type="button"
      onClick={onClick}
      style={{ animationDelay: `${Math.min(index * 28, 280)}ms` }}
      className={`group relative aspect-[4/3] w-full overflow-hidden rounded-2xl glass-surface p-0 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 animate-vault-card transition-all duration-200 ${
        selected ? 'ring-2 ring-amber-300 scale-[0.97]' : 'hover:scale-[1.015]'
      }`}
    >
      {thumbUrl && !imgFailed ? (
        <img
          src={thumbUrl}
          alt={item.name}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-105"
        />
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-indigo-950/60 to-slate-900/60 text-white/60 p-4">
          {item.kind === 'video' ? (
            <Play className="w-8 h-8 mb-1.5 text-amber-300/85" />
          ) : (
            <ImagePlus className="w-7 h-7 mb-1.5 opacity-60" />
          )}
          <span className="text-xs truncate max-w-full">{item.name}</span>
        </div>
      )}

      {/* Subtle scrim for crisp overlay legibility */}
      <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-transparent opacity-85 group-hover:opacity-100 transition-opacity" />

      {item.kind === 'video' && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="w-11 h-11 rounded-full bg-white/15 backdrop-blur-md border border-white/35 flex items-center justify-center text-white group-hover:scale-110 transition-transform shadow-lg">
            <Play className="w-4 h-4 fill-white ml-0.5" />
          </div>
        </div>
      )}

      {/* Top right: select or favorite */}
      <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5">
        {selectMode ? (
          <div
            className={`w-7 h-7 rounded-full flex items-center justify-center border transition-colors ${
              selected
                ? 'bg-amber-400 border-amber-200 text-zinc-950'
                : 'bg-black/40 border-white/40 text-white backdrop-blur-md'
            }`}
          >
            {selected ? <Check className="w-4 h-4 stroke-[2.5]" /> : null}
          </div>
        ) : (
          <span
            role="button"
            tabIndex={0}
            aria-label={item.favorite ? 'Remove from favorites' : 'Add to favorites'}
            onClick={onToggleFavorite}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onToggleFavorite(e as unknown as React.MouseEvent);
              }
            }}
            className={`w-8 h-8 rounded-full flex items-center justify-center backdrop-blur-md border transition-all ${
              item.favorite
                ? 'bg-amber-400/25 border-amber-300/45 text-amber-300 opacity-100'
                : 'bg-black/35 border-white/20 text-white/85 opacity-0 group-hover:opacity-100 hover:bg-black/55'
            }`}
          >
            <Heart className={`w-3.5 h-3.5 ${item.favorite ? 'fill-current' : ''}`} />
          </span>
        )}
      </div>

      {/* Bottom clean unboxed metadata */}
      <div className="absolute bottom-0 inset-x-0 px-3 py-2.5">
        <p className="text-xs font-medium text-white truncate">{item.name}</p>
        <p className="text-[11px] text-white/75 mt-0.5 truncate">
          {item.kind === 'video' ? formatDuration(item.duration) : 'Photo'}
          {' · '}
          {formatBytes(item.size)}
        </p>
      </div>
    </button>
  );
};

export const VaultGallery: React.FC<VaultGalleryProps> = ({
  scope,
  settings,
  onExitToCalculator,
  onUpdateSettings,
  onVerifyAppLock,
  onSwitchScope,
  onOpenChangePin,
  onOpenDecoyPin,
  onNotify,
}) => {
  const [items, setItems] = useState<VaultMediaItem[]>([]);
  const [albums, setAlbums] = useState<VaultAlbum[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [filter, setFilter] = useState<FilterTab>('all');
  const [activeAlbumId, setActiveAlbumId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [showNewAlbum, setShowNewAlbum] = useState(false);
  const [albumDraft, setAlbumDraft] = useState('');
  const [showSettings, setShowSettings] = useState(false);
  const [appLocked, setAppLocked] = useState(false);
  const [confirmClearVault, setConfirmClearVault] = useState(false);
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const idleTimerRef = useRef<number | null>(null);

  const refreshData = useCallback(async () => {
    try {
      const [loadedItems, loadedAlbums] = await Promise.all([
        getAllMedia(scope),
        scope === 'real' ? getAllAlbums() : Promise.resolve([]),
      ]);
      setItems(loadedItems);
      setAlbums(loadedAlbums);
    } catch {
      onNotify('Could not load saved gallery items.', 'error');
    } finally {
      setLoading(false);
    }
  }, [scope, onNotify]);

  useEffect(() => {
    void refreshData();
  }, [refreshData]);

  // Idle auto-lock timer when inside gallery (triggers sleek App Lock screen!)
  useEffect(() => {
    if (appLocked || settings.autoLockMode !== '1m' && settings.autoLockMode !== '5m') {
      return;
    }
    const timeoutMs = settings.autoLockMode === '1m' ? 60_000 : 300_000;
    const resetTimer = () => {
      if (idleTimerRef.current) window.clearTimeout(idleTimerRef.current);
      idleTimerRef.current = window.setTimeout(() => setAppLocked(true), timeoutMs);
    };

    resetTimer();
    const events: (keyof WindowEventMap)[] = ['pointerdown', 'keydown', 'scroll'];
    events.forEach((ev) => window.addEventListener(ev, resetTimer, { passive: true }));
    return () => {
      if (idleTimerRef.current) window.clearTimeout(idleTimerRef.current);
      events.forEach((ev) => window.removeEventListener(ev, resetTimer));
    };
  }, [appLocked, settings.autoLockMode]);

  // Escape exits to calculator disguise when no overlay is open
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (appLocked || lightboxIdx !== null || showSettings || showNewAlbum) return;
      if (selectMode) {
        setSelectMode(false);
        setSelectedIds(new Set());
        return;
      }
      onExitToCalculator();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [appLocked, lightboxIdx, showSettings, showNewAlbum, selectMode, onExitToCalculator]);

  const handleFilesSelected = useCallback(
    async (fileList: FileList | File[]) => {
      const files = Array.from(fileList).filter(
        (f) => f.type.startsWith('image/') || f.type.startsWith('video/')
      );
      if (files.length === 0) {
        onNotify('Select photo or video files to save.', 'error');
        return;
      }
      setUploading(true);
      let added = 0;
      try {
        for (const file of files) {
          const item = await createVaultItemFromFile(file, activeAlbumId, scope);
          if (item) {
            added++;
            setItems((prev) => [item, ...prev]);
          }
        }
        onNotify(
          added === 1 ? 'Saved 1 item privately.' : `Saved ${added} items privately.`,
          'success'
        );
      } catch {
        onNotify('Storage is full or file could not be saved.', 'error');
      } finally {
        setUploading(false);
      }
    },
    [activeAlbumId, scope, onNotify]
  );

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    if (appLocked) return;
    if (e.dataTransfer.files?.length) {
      void handleFilesSelected(e.dataTransfer.files);
    }
  };

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (activeAlbumId && item.albumId !== activeAlbumId) return false;
      if (filter === 'image' && item.kind !== 'image') return false;
      if (filter === 'video' && item.kind !== 'video') return false;
      if (filter === 'favorites' && !item.favorite) return false;
      if (q && !item.name.toLowerCase().includes(q) && !item.note.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [items, activeAlbumId, filter, search]);

  const stats = useMemo(() => {
    const photos = items.filter((i) => i.kind === 'image').length;
    const videos = items.filter((i) => i.kind === 'video').length;
    const bytes = items.reduce((acc, i) => acc + i.size, 0);
    return { photos, videos, bytes };
  }, [items]);

  const handleToggleFavorite = async (item: VaultMediaItem) => {
    const updated = { ...item, favorite: !item.favorite };
    await saveMediaItem(updated);
    setItems((prev) => prev.map((it) => (it.id === item.id ? updated : it)));
  };

  const handleUpdateMeta = async (
    item: VaultMediaItem,
    updates: Partial<Pick<VaultMediaItem, 'name' | 'note' | 'albumId'>>
  ) => {
    const updated = { ...item, ...updates };
    await saveMediaItem(updated);
    setItems((prev) => prev.map((it) => (it.id === item.id ? updated : it)));
    onNotify('Updated item details.', 'success');
  };

  const handleDeleteSingle = async (item: VaultMediaItem) => {
    await deleteMediaItems([item.id]);
    setItems((prev) => prev.filter((it) => it.id !== item.id));
    setLightboxIdx(null);
    onNotify('Item permanently removed.');
  };

  const handleBulkDelete = async () => {
    const ids = Array.from(selectedIds);
    await deleteMediaItems(ids);
    setItems((prev) => prev.filter((it) => !selectedIds.has(it.id)));
    setSelectedIds(new Set());
    setSelectMode(false);
    setConfirmBulkDelete(false);
    onNotify(`Removed ${ids.length} item${ids.length === 1 ? '' : 's'}.`);
  };

  const handleBulkMoveAlbum = async (albumId: string | null) => {
    const ids = selectedIds;
    const updatedList: VaultMediaItem[] = [];
    for (const item of items) {
      if (ids.has(item.id)) {
        const updated = { ...item, albumId };
        await saveMediaItem(updated);
        updatedList.push(updated);
      } else {
        updatedList.push(item);
      }
    }
    setItems(updatedList);
    setSelectedIds(new Set());
    setSelectMode(false);
    onNotify('Moved selected items.', 'success');
  };

  const handleCreateAlbum = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = albumDraft.trim();
    if (!name) return;
    const album: VaultAlbum = {
      id: `alb-${Date.now()}`,
      name,
      createdAt: Date.now(),
    };
    await saveAlbum(album);
    setAlbums((prev) => [...prev, album]);
    setAlbumDraft('');
    setShowNewAlbum(false);
    setActiveAlbumId(album.id);
    onNotify(`Album "${name}" created.`, 'success');
  };

  const handleDeleteAlbum = async (album: VaultAlbum) => {
    await deleteAlbum(album.id, scope);
    setAlbums((prev) => prev.filter((a) => a.id !== album.id));
    setItems((prev) => prev.map((it) => (it.albumId === album.id ? { ...it, albumId: null } : it)));
    if (activeAlbumId === album.id) setActiveAlbumId(null);
    onNotify(`Deleted album "${album.name}".`);
  };

  const handleTileClick = (item: VaultMediaItem, idx: number) => {
    if (selectMode) {
      setSelectedIds((prev) => {
        const next = new Set(prev);
        if (next.has(item.id)) next.delete(item.id);
        else next.add(item.id);
        return next;
      });
      return;
    }
    setLightboxIdx(idx);
  };

  const handleClearVault = async () => {
    await clearScopeMedia(scope);
    setItems([]);
    setConfirmClearVault(false);
    setShowSettings(false);
    onNotify('All gallery items cleared.');
  };

  const handleAppLockUnlock = async (pin: string) => {
    const result = await onVerifyAppLock(pin);
    if (result === 'real' || result === 'decoy') {
      onSwitchScope(result);
      setAppLocked(false);
    }
    return result;
  };

  return (
    <div
      className="min-h-screen w-full text-white flex flex-col animate-vault-enter relative"
      onDragOver={(e) => {
        e.preventDefault();
        if (!appLocked) setDragging(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget.contains(e.relatedTarget as Node)) return;
        setDragging(false);
      }}
      onDrop={handleDrop}
    >
      <GlassBackdrop theme="dark" />

      {/* Hidden file picker */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*,video/*"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.length) {
            void handleFilesSelected(e.target.files);
            e.target.value = '';
          }
        }}
      />

      {/* Drag & drop overlay */}
      {dragging && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-lg flex items-center justify-center p-6 pointer-events-none">
          <div className="w-full max-w-md rounded-3xl glass-surface border-2 border-dashed border-amber-300/70 p-10 text-center">
            <Upload className="w-10 h-10 text-amber-300 mx-auto mb-3" />
            <p className="font-[var(--font-display)] text-lg font-semibold text-white">
              Drop photos or videos to save
            </p>
            <p className="text-xs text-white/70 mt-1">Stored privately inside this browser</p>
          </div>
        </div>
      )}

      {/* Floating frosted top bar */}
      <header className="sticky top-0 z-30 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 pb-2">
        <div className="h-14 px-4 sm:px-5 rounded-2xl glass-surface flex items-center justify-between gap-4">
          <h1 className="font-[var(--font-display)] text-lg font-semibold tracking-tight text-white whitespace-nowrap shrink-0">
            Private Gallery
          </h1>

          <div className="hidden md:flex items-center gap-4 text-xs text-white/65">
            <span>
              {stats.photos} photo{stats.photos === 1 ? '' : 's'}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {stats.videos} video{stats.videos === 1 ? '' : 's'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-[var(--font-mono)] tabular-nums">{formatBytes(stats.bytes)}</span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={uploading}
              onClick={() => fileInputRef.current?.click()}
              className="relative overflow-hidden equals-sheen h-9 px-3.5 rounded-xl glass-key-equals disabled:opacity-60 text-zinc-950 text-xs font-semibold flex items-center gap-1.5 transition-all whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              {uploading ? 'Saving...' : 'Add media'}
            </button>

            <button
              type="button"
              onClick={() => setAppLocked(true)}
              aria-label="Lock screen"
              title="Lock gallery with PIN screen"
              className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-white/80 hover:text-amber-300 hover:bg-white/[0.1] transition-colors"
            >
              <Lock className="w-4 h-4" />
            </button>

            {scope === 'real' && (
              <button
                type="button"
                onClick={() => setShowSettings(true)}
                aria-label="Gallery settings"
                className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-white/80 hover:text-white hover:bg-white/[0.1] transition-colors"
              >
                <Settings className="w-4 h-4" />
              </button>
            )}

            <button
              type="button"
              onClick={onExitToCalculator}
              className="h-9 px-3 rounded-xl glass-key-digit text-white text-xs font-medium flex items-center gap-1.5 transition-all whitespace-nowrap shrink-0"
              title="Return to Calculator disguise"
            >
              <Calculator className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Calculator</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main content */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-5 flex flex-col gap-5">
        {/* Toolbar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 rounded-2xl glass-surface w-fit overflow-x-auto max-w-full">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'image', label: 'Photos' },
                { id: 'video', label: 'Videos' },
                { id: 'favorites', label: 'Favorites' },
              ] as { id: FilterTab; label: string }[]
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-xl transition-all whitespace-nowrap shrink-0 ${
                  filter === tab.id
                    ? 'bg-white/[0.18] text-white shadow-sm'
                    : 'text-white/60 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <div className="relative flex-1 sm:w-60">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-white/45" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search title or note"
                className="w-full h-9 pl-9 pr-7 text-xs rounded-xl glass-display focus:border-amber-300/60 focus:outline-none text-white placeholder:text-white/45 transition-colors"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-white/50 hover:text-white"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {items.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setSelectMode((s) => !s);
                  setSelectedIds(new Set());
                  setConfirmBulkDelete(false);
                }}
                className={`h-9 px-3 rounded-xl text-xs font-medium flex items-center gap-1.5 transition-all whitespace-nowrap shrink-0 ${
                  selectMode
                    ? 'bg-amber-400/25 border border-amber-300/45 text-amber-200'
                    : 'glass-display text-white/80 hover:text-white'
                }`}
              >
                {selectMode ? (
                  <>
                    <CheckSquare className="w-3.5 h-3.5" />
                    Done
                  </>
                ) : (
                  <>
                    <Square className="w-3.5 h-3.5" />
                    Select
                  </>
                )}
              </button>
            )}
          </div>
        </div>

        {/* Albums row */}
        {scope === 'real' && (
          <div className="flex items-center gap-2 overflow-x-auto custom-scroll pb-1">
            <button
              type="button"
              onClick={() => setActiveAlbumId(null)}
              className={`px-3 py-1.5 text-xs font-medium rounded-xl whitespace-nowrap shrink-0 transition-all ${
                activeAlbumId === null
                  ? 'bg-amber-400/20 border border-amber-300/35 text-amber-200'
                  : 'text-white/65 hover:text-white hover:bg-white/[0.08]'
              }`}
            >
              All albums
            </button>
            {albums.map((album) => {
              const count = items.filter((i) => i.albumId === album.id).length;
              const isActive = activeAlbumId === album.id;
              return (
                <div key={album.id} className="flex items-center shrink-0">
                  <button
                    type="button"
                    onClick={() => setActiveAlbumId(album.id)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-xl whitespace-nowrap transition-all ${
                      isActive
                        ? 'bg-amber-400/20 border border-amber-300/35 text-amber-200'
                        : 'text-white/65 hover:text-white hover:bg-white/[0.08]'
                    }`}
                  >
                    {album.name} · {count}
                  </button>
                  {isActive && (
                    <button
                      type="button"
                      onClick={() => void handleDeleteAlbum(album)}
                      aria-label={`Delete album ${album.name}`}
                      className="ml-0.5 p-1 text-white/50 hover:text-rose-300 transition-colors"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
              );
            })}
            <button
              type="button"
              onClick={() => setShowNewAlbum(true)}
              className="px-3 py-1.5 text-xs font-medium rounded-xl text-white/65 hover:text-white hover:bg-white/[0.08] flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors"
            >
              <FolderPlus className="w-3.5 h-3.5" />
              New album
            </button>
          </div>
        )}

        {/* Multi-select bulk bar */}
        {selectMode && selectedIds.size > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-2xl glass-surface border-amber-300/35 animate-sheet-up">
            <span className="text-xs font-medium text-amber-200">
              {selectedIds.size} selected
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {scope === 'real' && albums.length > 0 && (
                <select
                  defaultValue=""
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === '__none__') void handleBulkMoveAlbum(null);
                    else if (val) void handleBulkMoveAlbum(val);
                    e.target.value = '';
                  }}
                  className="h-8 px-2.5 text-xs rounded-xl bg-black/40 border border-white/15 text-white focus:outline-none"
                >
                  <option value="" disabled>
                    Move to album...
                  </option>
                  <option value="__none__">No album</option>
                  {albums.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              )}

              {!confirmBulkDelete ? (
                <button
                  type="button"
                  onClick={() => setConfirmBulkDelete(true)}
                  className="h-8 px-3 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/30 text-rose-200 text-xs font-medium flex items-center gap-1.5 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete
                </button>
              ) : (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => void handleBulkDelete()}
                    className="h-8 px-3 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold transition-colors"
                  >
                    Confirm delete
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmBulkDelete(false)}
                    className="h-8 px-2.5 rounded-xl bg-white/[0.1] text-white/80 text-xs transition-colors"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Content grid or empty state */}
        {loading ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="aspect-[4/3] rounded-2xl glass-display animate-pulse" />
            ))}
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="flex-1 min-h-[400px] rounded-[32px] glass-surface flex flex-col items-center justify-center p-8 text-center">
            <div className="w-16 h-16 rounded-2xl bg-amber-400/18 border border-amber-300/35 text-amber-300 flex items-center justify-center mb-4">
              <ImagePlus className="w-7 h-7" />
            </div>
            <h2 className="font-[var(--font-display)] text-2xl font-semibold text-white">
              {items.length === 0 ? 'Your private gallery is ready' : 'No items match this filter'}
            </h2>
            <p className="mt-2 text-sm text-white/65 max-w-sm">
              {items.length === 0
                ? 'Save private photos and videos right here. Protected by your App Lock passcode and stored locally on this device.'
                : 'Try switching tabs, albums, or clearing your search.'}
            </p>
            {items.length === 0 && (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="relative overflow-hidden equals-sheen mt-6 h-12 px-6 rounded-2xl glass-key-equals text-zinc-950 text-sm font-semibold flex items-center gap-2 transition-all active:scale-[0.97]"
              >
                <Upload className="w-4 h-4" />
                Upload photos or videos
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4 pb-8">
            {filteredItems.map((item, idx) => (
              <MediaTile
                key={item.id}
                item={item}
                index={idx}
                selected={selectedIds.has(item.id)}
                selectMode={selectMode}
                onClick={() => handleTileClick(item, idx)}
                onToggleFavorite={(e) => {
                  e.stopPropagation();
                  void handleToggleFavorite(item);
                }}
              />
            ))}
          </div>
        )}
      </main>

      {/* In-Vault Secure Frosted Glass App Lock Screen */}
      {appLocked && (
        <AppLockOverlay
          soundEnabled={settings.soundEnabled}
          onAttemptUnlock={handleAppLockUnlock}
          onSwitchToCalculator={() => {
            setAppLocked(false);
            onExitToCalculator();
          }}
        />
      )}

      {/* Lightbox */}
      {lightboxIdx !== null && !appLocked && (
        <MediaLightbox
          items={filteredItems}
          activeIndex={lightboxIdx}
          albums={scope === 'real' ? albums : []}
          onClose={() => setLightboxIdx(null)}
          onChangeIndex={(idx) => setLightboxIdx(idx)}
          onToggleFavorite={(item) => void handleToggleFavorite(item)}
          onUpdateMeta={(item, updates) => void handleUpdateMeta(item, updates)}
          onDelete={(item) => void handleDeleteSingle(item)}
        />
      )}

      {/* New Album Modal */}
      {showNewAlbum && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-md p-4"
          onClick={() => setShowNewAlbum(false)}
        >
          <form
            onSubmit={(e) => void handleCreateAlbum(e)}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xs rounded-[28px] glass-surface p-5 space-y-4 animate-sheet-up"
          >
            <h3 className="font-[var(--font-display)] text-base font-semibold text-white">
              Create album
            </h3>
            <input
              type="text"
              autoFocus
              value={albumDraft}
              onChange={(e) => setAlbumDraft(e.target.value)}
              placeholder="e.g. Family, Travel, Documents"
              className="w-full h-10 px-3 text-sm rounded-xl glass-display focus:border-amber-300/60 focus:outline-none text-white placeholder:text-white/45"
            />
            <div className="flex items-center gap-2">
              <button
                type="submit"
                disabled={!albumDraft.trim()}
                className="flex-1 h-9 rounded-xl glass-key-equals disabled:opacity-40 text-zinc-950 text-xs font-semibold transition-all"
              >
                Create
              </button>
              <button
                type="button"
                onClick={() => setShowNewAlbum(false)}
                className="h-9 px-3 rounded-xl glass-key-action text-xs text-white/80 transition-all"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* App Lock & Gallery Settings Modal */}
      {showSettings && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-md p-4"
          onClick={() => {
            setShowSettings(false);
            setConfirmClearVault(false);
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm max-h-[88vh] overflow-y-auto custom-scroll rounded-[32px] glass-surface p-6 space-y-5 animate-sheet-up"
            role="dialog"
            aria-modal="true"
            aria-label="App Lock settings"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-[var(--font-display)] text-lg font-semibold text-white">
                App Lock & Settings
              </h3>
              <button
                type="button"
                onClick={() => {
                  setShowSettings(false);
                  setConfirmClearVault(false);
                }}
                aria-label="Close settings"
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl text-white/65 hover:text-white hover:bg-white/[0.1] transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => {
                  setShowSettings(false);
                  onOpenChangePin();
                }}
                className="w-full flex items-center gap-3 px-4 py-3 rounded-2xl glass-display hover:bg-white/[0.12] transition-colors text-left"
              >
                <KeyRound className="w-4 h-4 text-amber-300 shrink-0" />
                <div>
                  <p className="text-sm font-medium text-white">Change passcode</p>
                  <p className="text-xs text-white/60">Used on Calculator & App Lock</p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowSettings(false);
                  onOpenDecoyPin();
                }}
                className="w-full flex items-center gap-3 px-4 py-3 rounded-2xl glass-display hover:bg-white/[0.12] transition-colors text-left"
              >
                <Shield className="w-4 h-4 text-indigo-200 shrink-0" />
                <div>
                  <p className="text-sm font-medium text-white">
                    {settings.decoyPinHash ? 'Update decoy passcode' : 'Set decoy passcode'}
                  </p>
                  <p className="text-xs text-white/60">Opens a separate empty gallery</p>
                </div>
              </button>

              <div className="px-4 py-3 rounded-2xl glass-display space-y-2">
                <p className="text-sm font-medium text-white">Auto-lock timer</p>
                <div className="grid grid-cols-4 gap-1 p-0.5 rounded-xl bg-black/25">
                  {(
                    [
                      { id: 'instant', label: 'Tab' },
                      { id: '1m', label: '1m' },
                      { id: '5m', label: '5m' },
                      { id: 'manual', label: 'Off' },
                    ] as { id: AutoLockMode; label: string }[]
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() =>
                        onUpdateSettings({
                          autoLockMode: opt.id,
                          autoLockOnHide: opt.id !== 'manual',
                        })
                      }
                      className={`py-1.5 text-xs font-medium rounded-lg transition-all ${
                        settings.autoLockMode === opt.id
                          ? 'bg-amber-400 text-zinc-950 font-semibold'
                          : 'text-white/65 hover:text-white'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between px-4 py-3 rounded-2xl glass-display">
                <div className="flex items-center gap-2.5">
                  {settings.soundEnabled ? (
                    <Volume2 className="w-4 h-4 text-amber-300" />
                  ) : (
                    <VolumeX className="w-4 h-4 text-white/45" />
                  )}
                  <p className="text-sm font-medium text-white">Key tap sounds</p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={settings.soundEnabled}
                  onClick={() => onUpdateSettings({ soundEnabled: !settings.soundEnabled })}
                  className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 ${
                    settings.soundEnabled ? 'bg-amber-400' : 'bg-white/20'
                  }`}
                >
                  <span
                    className={`block w-5 h-5 rounded-full bg-white shadow-sm transition-transform ${
                      settings.soundEnabled ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              {/* Failed Unlock Attempt Log */}
              <div className="px-4 py-3 rounded-2xl glass-display space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <ShieldAlert className="w-4 h-4 text-rose-300" />
                    <p className="text-xs font-medium text-white">
                      Failed lock attempts ({settings.failedAttempts.length})
                    </p>
                  </div>
                  {settings.failedAttempts.length > 0 && (
                    <button
                      type="button"
                      onClick={() => onUpdateSettings({ failedAttempts: [] })}
                      className="text-[11px] text-white/55 hover:text-white transition-colors"
                    >
                      Clear
                    </button>
                  )}
                </div>
                {settings.failedAttempts.length === 0 ? (
                  <p className="text-[11px] text-white/55">No failed attempts recorded.</p>
                ) : (
                  <div className="space-y-1 max-h-24 overflow-y-auto custom-scroll">
                    {settings.failedAttempts.slice(0, 5).map((attempt) => (
                      <div
                        key={attempt.id}
                        className="flex items-center justify-between text-[11px] text-white/75"
                      >
                        <span>
                          {new Date(attempt.timestamp).toLocaleString([], {
                            month: 'short',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                        <span className="font-[var(--font-mono)] text-rose-300">
                          {attempt.length} digits
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="pt-3 border-t border-white/[0.1]">
              <div className="flex items-center justify-between text-xs text-white/65 mb-3">
                <span>Local storage used</span>
                <span className="font-[var(--font-mono)] tabular-nums text-white">
                  {formatBytes(stats.bytes)}
                </span>
              </div>

              {items.length > 0 && !confirmClearVault && (
                <button
                  type="button"
                  onClick={() => setConfirmClearVault(true)}
                  className="w-full h-10 rounded-xl bg-rose-500/18 hover:bg-rose-500/28 border border-rose-400/30 text-rose-200 text-xs font-medium transition-colors"
                >
                  Clear all gallery media
                </button>
              )}

              {confirmClearVault && (
                <div className="space-y-2">
                  <p className="text-xs text-rose-200 text-center">
                    Permanently delete all {items.length} items?
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => void handleClearVault()}
                      className="flex-1 h-9 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold transition-colors"
                    >
                      Delete all
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClearVault(false)}
                      className="flex-1 h-9 rounded-xl glass-key-action text-white/85 text-xs transition-colors"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
