import React, { useEffect, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  FolderInput,
  Heart,
  Info,
  Pencil,
  Trash2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { VaultAlbum, VaultMediaItem } from '../types';
import { formatBytes, formatDuration } from '../utils/vaultDb';

interface MediaLightboxProps {
  items: VaultMediaItem[];
  activeIndex: number;
  albums: VaultAlbum[];
  onClose: () => void;
  onChangeIndex: (idx: number) => void;
  onToggleFavorite: (item: VaultMediaItem) => void;
  onUpdateMeta: (item: VaultMediaItem, updates: Partial<Pick<VaultMediaItem, 'name' | 'note' | 'albumId'>>) => void;
  onDelete: (item: VaultMediaItem) => void;
}

export const MediaLightbox: React.FC<MediaLightboxProps> = ({
  items,
  activeIndex,
  albums,
  onClose,
  onChangeIndex,
  onToggleFavorite,
  onUpdateMeta,
  onDelete,
}) => {
  const item = items[activeIndex];
  const [mediaUrl, setMediaUrl] = useState<string>('');
  const [zoom, setZoom] = useState(1);
  const [showInfo, setShowInfo] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draftName, setDraftName] = useState('');
  const [draftNote, setDraftNote] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!item) return;
    const url = URL.createObjectURL(item.blob);
    setMediaUrl(url);
    setZoom(1);
    setConfirmDelete(false);
    setEditing(false);
    setDraftName(item.name);
    setDraftNote(item.note);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [item]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        return;
      }
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      } else if (e.key === 'ArrowLeft' && activeIndex > 0) {
        onChangeIndex(activeIndex - 1);
      } else if (e.key === 'ArrowRight' && activeIndex < items.length - 1) {
        onChangeIndex(activeIndex + 1);
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [activeIndex, items.length, onChangeIndex, onClose]);

  if (!item) return null;

  const handleDownload = () => {
    if (!mediaUrl) return;
    const ext = item.mimeType.split('/')[1]?.replace('jpeg', 'jpg') || (item.kind === 'video' ? 'mp4' : 'jpg');
    const a = document.createElement('a');
    a.href = mediaUrl;
    a.download = `${item.name}.${ext}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const handleSaveMeta = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateMeta(item, {
      name: draftName.trim() || item.name,
      note: draftNote.trim(),
    });
    setEditing(false);
  };

  const dateLabel = new Date(item.createdAt).toLocaleDateString([], {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-[#050507]/98 backdrop-blur-xl text-zinc-100 animate-vault-enter"
      role="dialog"
      aria-modal="true"
      aria-label={item.name}
    >
      {/* Top bar */}
      <div className="h-14 shrink-0 px-4 sm:px-6 flex items-center justify-between gap-4 border-b border-white/[0.06]">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium truncate text-zinc-100">{item.name}</p>
          <p className="text-xs text-zinc-400 truncate">
            {item.kind === 'video' ? 'Video' : 'Photo'}
            {item.duration ? ` · ${formatDuration(item.duration)}` : ''}
            {` · ${formatBytes(item.size)} · ${dateLabel}`}
          </p>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {item.kind === 'image' && (
            <>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(1, Number((z - 0.5).toFixed(1))))}
                disabled={zoom <= 1}
                aria-label="Zoom out"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-zinc-300 hover:bg-white/[0.07] disabled:opacity-30 transition-colors"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(3, Number((z + 0.5).toFixed(1))))}
                disabled={zoom >= 3}
                aria-label="Zoom in"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-zinc-300 hover:bg-white/[0.07] disabled:opacity-30 transition-colors"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => onToggleFavorite(item)}
            aria-label={item.favorite ? 'Remove from favorites' : 'Add to favorites'}
            className={`min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl transition-colors ${
              item.favorite
                ? 'text-amber-400 bg-amber-500/15 hover:bg-amber-500/25'
                : 'text-zinc-300 hover:bg-white/[0.07]'
            }`}
          >
            <Heart className={`w-4 h-4 ${item.favorite ? 'fill-current' : ''}`} />
          </button>
          <button
            type="button"
            onClick={handleDownload}
            aria-label="Download to device"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-zinc-300 hover:bg-white/[0.07] transition-colors"
          >
            <Download className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setShowInfo((s) => !s)}
            aria-label="Details"
            className={`min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl transition-colors ${
              showInfo ? 'bg-white/[0.12] text-white' : 'text-zinc-300 hover:bg-white/[0.07]'
            }`}
          >
            <Info className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close viewer"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-zinc-300 hover:text-white hover:bg-white/[0.09] transition-colors ml-1"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Center media + optional side info panel */}
      <div className="flex-1 min-h-0 flex relative overflow-hidden">
        <div className="flex-1 relative flex items-center justify-center p-4 sm:p-8 overflow-auto custom-scroll">
          {activeIndex > 0 && (
            <button
              type="button"
              onClick={() => onChangeIndex(activeIndex - 1)}
              aria-label="Previous item"
              className="absolute left-3 sm:left-5 z-20 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full bg-black/55 hover:bg-black/80 text-white border border-white/10 transition-all"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
          )}

          {mediaUrl && item.kind === 'image' && (
            <img
              src={mediaUrl}
              alt={item.name}
              referrerPolicy="no-referrer"
              onDoubleClick={() => setZoom((z) => (z > 1 ? 1 : 2))}
              className="max-h-full max-w-full object-contain rounded-xl transition-transform duration-200 select-none"
              style={{ transform: `scale(${zoom})` }}
            />
          )}

          {mediaUrl && item.kind === 'video' && (
            <video
              key={item.id}
              src={mediaUrl}
              controls
              autoPlay
              playsInline
              className="max-h-full max-w-full rounded-xl bg-black shadow-2xl outline-none"
            />
          )}

          {activeIndex < items.length - 1 && (
            <button
              type="button"
              onClick={() => onChangeIndex(activeIndex + 1)}
              aria-label="Next item"
              className="absolute right-3 sm:right-5 z-20 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full bg-black/55 hover:bg-black/80 text-white border border-white/10 transition-all"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Info & Edit drawer */}
        {showInfo && (
          <aside className="w-72 sm:w-80 shrink-0 border-l border-white/[0.07] bg-[#0D0E12] p-5 overflow-y-auto custom-scroll flex flex-col gap-5 animate-sheet-up">
            <div className="flex items-center justify-between">
              <h3 className="font-[var(--font-display)] text-sm font-semibold">Details</h3>
              {!editing && (
                <button
                  type="button"
                  onClick={() => setEditing(true)}
                  className="flex items-center gap-1.5 text-xs text-amber-400 hover:text-amber-300 transition-colors"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  Edit
                </button>
              )}
            </div>

            {editing ? (
              <form onSubmit={handleSaveMeta} className="space-y-3">
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Title</label>
                  <input
                    type="text"
                    value={draftName}
                    onChange={(e) => setDraftName(e.target.value)}
                    className="w-full h-9 px-3 text-sm rounded-xl bg-[#16181F] border border-white/10 focus:border-amber-500/60 focus:outline-none text-zinc-100"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Private note</label>
                  <textarea
                    rows={3}
                    value={draftNote}
                    onChange={(e) => setDraftNote(e.target.value)}
                    placeholder="Add a note..."
                    className="w-full p-3 text-sm rounded-xl bg-[#16181F] border border-white/10 focus:border-amber-500/60 focus:outline-none text-zinc-100 resize-none"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="submit"
                    className="flex-1 h-9 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <Check className="w-3.5 h-3.5" />
                    Save
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditing(false)}
                    className="h-9 px-3 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] text-xs text-zinc-300 transition-colors"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            ) : (
              <div className="space-y-3 text-sm">
                <div>
                  <p className="text-xs text-zinc-500">Title</p>
                  <p className="text-zinc-100 mt-0.5 break-words">{item.name}</p>
                </div>
                {item.note && (
                  <div>
                    <p className="text-xs text-zinc-500">Note</p>
                    <p className="text-zinc-300 mt-0.5 whitespace-pre-wrap break-words">{item.note}</p>
                  </div>
                )}
              </div>
            )}

            <div className="border-t border-white/[0.06] pt-4 space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-zinc-500">Type</span>
                <span className="text-zinc-200">{item.mimeType}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-zinc-500">Size</span>
                <span className="font-[var(--font-mono)] tabular-nums text-zinc-200">
                  {formatBytes(item.size)}
                </span>
              </div>
              {item.width && item.height && (
                <div className="flex items-center justify-between">
                  <span className="text-zinc-500">Resolution</span>
                  <span className="font-[var(--font-mono)] tabular-nums text-zinc-200">
                    {item.width} × {item.height}
                  </span>
                </div>
              )}
              {item.duration && (
                <div className="flex items-center justify-between">
                  <span className="text-zinc-500">Duration</span>
                  <span className="font-[var(--font-mono)] tabular-nums text-zinc-200">
                    {formatDuration(item.duration)}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between">
                <span className="text-zinc-500">Saved</span>
                <span className="text-zinc-200">{dateLabel}</span>
              </div>
            </div>

            <div className="border-t border-white/[0.06] pt-4">
              <label className="flex items-center gap-1.5 text-xs text-zinc-500 mb-2">
                <FolderInput className="w-3.5 h-3.5" />
                Album
              </label>
              <select
                value={item.albumId || ''}
                onChange={(e) => onUpdateMeta(item, { albumId: e.target.value || null })}
                className="w-full h-9 px-3 text-xs rounded-xl bg-[#16181F] border border-white/10 focus:border-amber-500/60 focus:outline-none text-zinc-100"
              >
                <option value="">No album</option>
                {albums.map((album) => (
                  <option key={album.id} value={album.id}>
                    {album.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="mt-auto border-t border-white/[0.06] pt-4">
              {!confirmDelete ? (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="w-full h-10 rounded-xl bg-rose-500/12 hover:bg-rose-500/20 text-rose-400 text-xs font-medium flex items-center justify-center gap-1.5 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete permanently
                </button>
              ) : (
                <div className="space-y-2">
                  <p className="text-xs text-rose-300 text-center">Remove this item permanently?</p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => onDelete(item)}
                      className="flex-1 h-9 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold transition-colors"
                    >
                      Delete
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="flex-1 h-9 rounded-xl bg-white/[0.07] hover:bg-white/[0.12] text-zinc-200 text-xs transition-colors"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </div>
          </aside>
        )}
      </div>

      {/* Bottom quick counter */}
      <div className="h-10 shrink-0 px-4 flex items-center justify-center text-xs font-[var(--font-mono)] tabular-nums text-zinc-500 border-t border-white/[0.04]">
        {activeIndex + 1} / {items.length}
      </div>
    </div>
  );
};
