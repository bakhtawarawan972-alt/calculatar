import React, { useMemo, useState } from 'react';
import { Check, Pencil, Pin, Search, Trash2, X } from 'lucide-react';
import { HistoryEntry } from '../types';
import { formatLiveExpression, formatResultNumber } from '../utils/calcEngine';

interface HistoryPanelProps {
  entries: HistoryEntry[];
  onReuseValue: (value: string) => void;
  onUpdateNote: (id: string, note: string) => void;
  onTogglePin: (id: string) => void;
  onDeleteEntry: (id: string) => void;
  onClearAll: () => void;
  onCloseMobile?: () => void;
}

function formatTime(timestamp: number): string {
  const date = new Date(timestamp);
  const now = new Date();
  const isToday =
    date.getDate() === now.getDate() &&
    date.getMonth() === now.getMonth() &&
    date.getFullYear() === now.getFullYear();

  const time = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  if (isToday) return time;
  return `${date.toLocaleDateString([], { month: 'short', day: 'numeric' })} · ${time}`;
}

export const HistoryPanel: React.FC<HistoryPanelProps> = ({
  entries,
  onReuseValue,
  onUpdateNote,
  onTogglePin,
  onDeleteEntry,
  onClearAll,
  onCloseMobile,
}) => {
  const [search, setSearch] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftNote, setDraftNote] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const sorted = [...entries].sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      return b.timestamp - a.timestamp;
    });
    if (!q) return sorted;
    return sorted.filter(
      (entry) =>
        entry.expression.toLowerCase().includes(q) ||
        entry.result.toLowerCase().includes(q) ||
        entry.note.toLowerCase().includes(q)
    );
  }, [entries, search]);

  const runningTotal = useMemo(() => {
    const pinnedEntries = entries.filter((e) => e.pinned);
    const source = pinnedEntries.length > 0 ? pinnedEntries : filtered;
    const sum = source.reduce((acc, item) => acc + (Number.isFinite(item.numericValue) ? item.numericValue : 0), 0);
    return {
      label: pinnedEntries.length > 0 ? `Pinned total (${pinnedEntries.length})` : `Total (${source.length})`,
      value: formatResultNumber(sum),
    };
  }, [entries, filtered]);

  const startEdit = (entry: HistoryEntry) => {
    setEditingId(entry.id);
    setDraftNote(entry.note);
  };

  const commitEdit = (id: string) => {
    onUpdateNote(id, draftNote.trim());
    setEditingId(null);
  };

  return (
    <div className="flex h-full flex-col bg-transparent text-slate-900 dark:text-white">
      {/* Header */}
      <div className="flex items-center justify-between gap-3 px-5 pt-5 pb-4 border-b border-slate-900/[0.08] dark:border-white/[0.1]">
        <div>
          <h2 className="font-[var(--font-display)] text-lg font-semibold tracking-tight">
            History
          </h2>
          <p className="text-xs text-slate-600 dark:text-white/60">
            Tap any result to reuse or add a note
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          {entries.length > 0 && !confirmClear && (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="min-h-[34px] px-2.5 text-xs font-medium text-slate-600 hover:text-rose-600 dark:text-white/65 dark:hover:text-rose-300 rounded-xl hover:bg-white/40 dark:hover:bg-white/[0.08] transition-colors whitespace-nowrap shrink-0"
            >
              Clear
            </button>
          )}
          {confirmClear && (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  onClearAll();
                  setConfirmClear(false);
                }}
                className="min-h-[32px] px-2.5 text-xs font-medium text-white bg-rose-500/90 hover:bg-rose-500 rounded-xl transition-colors whitespace-nowrap shrink-0"
              >
                Delete all
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="min-h-[32px] px-2 text-xs font-medium text-slate-600 dark:text-white/70 hover:text-slate-900 dark:hover:text-white rounded-xl transition-colors whitespace-nowrap shrink-0"
              >
                Cancel
              </button>
            </div>
          )}
          {onCloseMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close history"
              className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-slate-600 dark:text-white/75 hover:bg-white/40 dark:hover:bg-white/[0.1] transition-colors lg:hidden"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Search */}
      {entries.length > 0 && (
        <div className="px-5 pt-3.5 pb-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 dark:text-white/45" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search notes or amounts"
              className="w-full h-9 pl-9 pr-8 text-xs rounded-xl bg-white/45 dark:bg-white/[0.07] border border-white/60 dark:border-white/[0.12] focus:border-amber-400/70 focus:outline-none text-slate-900 dark:text-white placeholder:text-slate-500 dark:placeholder:text-white/45 transition-colors"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-500 dark:text-white/50 hover:text-slate-900 dark:hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* List */}
      <div className="flex-1 overflow-y-auto custom-scroll px-3.5 py-2 space-y-1.5">
        {filtered.length === 0 ? (
          <div className="flex h-full min-h-[200px] flex-col items-center justify-center px-6 text-center">
            <p className="text-sm font-medium text-slate-700 dark:text-white/80">
              {entries.length === 0 ? 'No calculations yet' : 'No matching records'}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-white/50 max-w-[220px]">
              {entries.length === 0
                ? 'Completed calculations appear here automatically with notes and totals.'
                : 'Try a different number or note label.'}
            </p>
          </div>
        ) : (
          filtered.map((entry) => {
            const isEditing = editingId === entry.id;
            return (
              <div
                key={entry.id}
                className={`group rounded-2xl px-3.5 py-3 transition-all border ${
                  entry.pinned
                    ? 'bg-amber-400/18 dark:bg-amber-400/[0.12] border-amber-400/35'
                    : 'bg-white/25 dark:bg-white/[0.03] border-transparent hover:bg-white/45 dark:hover:bg-white/[0.08] hover:border-white/50 dark:hover:border-white/[0.12]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onReuseValue(entry.result.replace(/,/g, ''))}
                    className="flex-1 min-w-0 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/50 rounded-lg"
                  >
                    <p className="font-[var(--font-mono)] text-xs text-slate-600 dark:text-white/55 truncate">
                      {formatLiveExpression(entry.expression)}
                    </p>
                    <p className="font-[var(--font-mono)] text-xl font-medium tracking-tight tabular-nums text-slate-950 dark:text-white mt-0.5">
                      = {entry.result}
                    </p>
                  </button>

                  <div className="flex items-center gap-0.5 shrink-0 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                    <button
                      type="button"
                      onClick={() => startEdit(entry)}
                      title="Add note"
                      aria-label="Add or edit note"
                      className="min-h-[32px] min-w-[32px] flex items-center justify-center rounded-lg text-slate-500 dark:text-white/60 hover:text-slate-900 dark:hover:text-white hover:bg-white/50 dark:hover:bg-white/[0.1] transition-colors"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onTogglePin(entry.id)}
                      title={entry.pinned ? 'Unpin from total' : 'Pin to total'}
                      aria-label={entry.pinned ? 'Unpin entry' : 'Pin entry'}
                      className={`min-h-[32px] min-w-[32px] flex items-center justify-center rounded-lg transition-colors ${
                        entry.pinned
                          ? 'text-amber-600 dark:text-amber-300 hover:bg-amber-400/20'
                          : 'text-slate-500 dark:text-white/60 hover:text-slate-900 dark:hover:text-white hover:bg-white/50 dark:hover:bg-white/[0.1]'
                      }`}
                    >
                      <Pin className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteEntry(entry.id)}
                      title="Remove"
                      aria-label="Delete entry"
                      className="min-h-[32px] min-w-[32px] flex items-center justify-center rounded-lg text-slate-500 dark:text-white/60 hover:text-rose-500 dark:hover:text-rose-300 hover:bg-rose-500/15 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {isEditing ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      commitEdit(entry.id);
                    }}
                    className="mt-2 flex items-center gap-1.5"
                  >
                    <input
                      type="text"
                      value={draftNote}
                      onChange={(e) => setDraftNote(e.target.value)}
                      autoFocus
                      placeholder="e.g. Groceries, Rent, Petrol"
                      className="flex-1 h-8 px-2.5 text-xs rounded-lg bg-white/75 dark:bg-black/30 border border-amber-400/60 focus:outline-none text-slate-900 dark:text-white"
                    />
                    <button
                      type="submit"
                      aria-label="Save note"
                      className="h-8 w-8 flex items-center justify-center rounded-lg glass-key-equals text-zinc-950"
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                  </form>
                ) : (
                  <div className="mt-1.5 flex items-center gap-2 text-xs text-slate-600 dark:text-white/55">
                    {entry.note && (
                      <>
                        <button
                          type="button"
                          onClick={() => startEdit(entry)}
                          className="text-slate-800 dark:text-white/85 hover:text-amber-600 dark:hover:text-amber-300 transition-colors truncate"
                        >
                          {entry.note}
                        </button>
                        <span aria-hidden="true">·</span>
                      </>
                    )}
                    <span className="shrink-0">{formatTime(entry.timestamp)}</span>
                    {entry.pinned && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-amber-700 dark:text-amber-300 font-medium">Pinned</span>
                      </>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Running total */}
      {entries.length > 0 && (
        <div className="px-5 py-4 border-t border-slate-900/[0.08] dark:border-white/[0.1] flex items-center justify-between gap-4">
          <span className="text-xs text-slate-600 dark:text-white/60 whitespace-nowrap">
            {runningTotal.label}
          </span>
          <button
            type="button"
            onClick={() => onReuseValue(runningTotal.value.replace(/,/g, ''))}
            title="Use running total in calculator"
            className="font-[var(--font-mono)] text-base font-semibold tabular-nums text-amber-700 dark:text-amber-300 hover:opacity-80 transition-opacity truncate"
          >
            {runningTotal.value}
          </button>
        </div>
      )}
    </div>
  );
};
