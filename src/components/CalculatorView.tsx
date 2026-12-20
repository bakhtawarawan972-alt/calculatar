import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Delete, History, Lock, Moon, Sun } from 'lucide-react';
import { CalcMode, HistoryEntry } from '../types';
import {
  evaluateExpression,
  formatLiveExpression,
  formatResultNumber,
} from '../utils/calcEngine';
import { playKeyClick } from '../utils/sound';
import { HistoryPanel } from './HistoryPanel';
import { GlassBackdrop } from './GlassBackdrop';

interface CalculatorViewProps {
  history: HistoryEntry[];
  theme: 'dark' | 'light';
  soundEnabled: boolean;
  onToggleTheme: () => void;
  onAddHistory: (entry: Omit<HistoryEntry, 'id' | 'timestamp' | 'note' | 'pinned'>) => void;
  onUpdateHistoryNote: (id: string, note: string) => void;
  onToggleHistoryPin: (id: string) => void;
  onDeleteHistory: (id: string) => void;
  onClearHistory: () => void;
  onCheckPasscode: (rawCode: string) => Promise<boolean>;
  onSecretHeaderTap: () => void;
  showFirstRunHint: boolean;
  onOpenSetup: () => void;
}

interface KeyDef {
  label: string;
  value: string;
  kind: 'digit' | 'operator' | 'action' | 'equals' | 'sci';
  ariaLabel?: string;
}

interface Ripple {
  id: number;
  x: number;
  y: number;
}

const CalcKey: React.FC<{
  def: KeyDef;
  onPress: (def: KeyDef) => void;
  soundEnabled: boolean;
  className?: string;
}> = ({ def, onPress, soundEnabled, className = '' }) => {
  const [ripples, setRipples] = useState<Ripple[]>([]);
  const nextId = useRef(0);

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX === 0 && e.clientY === 0 ? rect.width / 2 : e.clientX - rect.left;
    const y = e.clientX === 0 && e.clientY === 0 ? rect.height / 2 : e.clientY - rect.top;
    const id = nextId.current++;
    setRipples((prev) => [...prev.slice(-2), { id, x, y }]);
    window.setTimeout(() => {
      setRipples((prev) => prev.filter((r) => r.id !== id));
    }, 460);

    if (soundEnabled) {
      playKeyClick(
        def.kind === 'equals'
          ? 'equals'
          : def.kind === 'operator'
          ? 'operator'
          : def.kind === 'action'
          ? 'clear'
          : 'digit'
      );
    }

    onPress(def);
  };

  const styleByKind: Record<KeyDef['kind'], string> = {
    digit:
      'glass-key-digit text-slate-900 dark:text-white',
    action:
      'glass-key-action text-slate-800 dark:text-indigo-100',
    operator:
      'glass-key-operator text-amber-900 dark:text-amber-200',
    equals:
      'glass-key-equals equals-sheen text-zinc-950 font-semibold',
    sci:
      'glass-key-sci text-slate-700 dark:text-white/85 text-sm',
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label={def.ariaLabel || def.label}
      className={`relative overflow-hidden select-none rounded-[22px] flex items-center justify-center font-[var(--font-mono)] font-medium transition-all duration-150 ease-out active:scale-[0.92] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/70 ${
        styleByKind[def.kind]
      } ${className}`}
    >
      {ripples.map((r) => (
        <span
          key={r.id}
          className="pointer-events-none absolute w-24 h-24 rounded-full bg-white/60 animate-key-ripple"
          style={{ left: r.x, top: r.y }}
        />
      ))}
      <span className="relative z-10 flex items-center justify-center drop-shadow-[0_1px_1px_rgba(0,0,0,0.08)]">
        {def.value === 'BACK' ? <Delete className="w-5 h-5" /> : def.label}
      </span>
    </button>
  );
};

const STANDARD_KEYS: KeyDef[] = [
  { label: 'C', value: 'CLEAR', kind: 'action', ariaLabel: 'Clear' },
  { label: '%', value: '%', kind: 'action', ariaLabel: 'Percent' },
  { label: '⌫', value: 'BACK', kind: 'action', ariaLabel: 'Backspace' },
  { label: '÷', value: '/', kind: 'operator', ariaLabel: 'Divide' },

  { label: '7', value: '7', kind: 'digit' },
  { label: '8', value: '8', kind: 'digit' },
  { label: '9', value: '9', kind: 'digit' },
  { label: '×', value: '*', kind: 'operator', ariaLabel: 'Multiply' },

  { label: '4', value: '4', kind: 'digit' },
  { label: '5', value: '5', kind: 'digit' },
  { label: '6', value: '6', kind: 'digit' },
  { label: '−', value: '-', kind: 'operator', ariaLabel: 'Subtract' },

  { label: '1', value: '1', kind: 'digit' },
  { label: '2', value: '2', kind: 'digit' },
  { label: '3', value: '3', kind: 'digit' },
  { label: '+', value: '+', kind: 'operator', ariaLabel: 'Add' },

  { label: '±', value: 'NEGATE', kind: 'digit', ariaLabel: 'Toggle sign' },
  { label: '0', value: '0', kind: 'digit' },
  { label: '.', value: '.', kind: 'digit', ariaLabel: 'Decimal' },
  { label: '=', value: 'EQUALS', kind: 'equals', ariaLabel: 'Equals' },
];

const SCIENTIFIC_KEYS: KeyDef[] = [
  { label: 'sin', value: 'sin(', kind: 'sci' },
  { label: 'cos', value: 'cos(', kind: 'sci' },
  { label: 'tan', value: 'tan(', kind: 'sci' },
  { label: 'π', value: 'π', kind: 'sci' },
  { label: '(', value: '(', kind: 'sci' },

  { label: 'log', value: 'log(', kind: 'sci' },
  { label: 'ln', value: 'ln(', kind: 'sci' },
  { label: '√', value: '√(', kind: 'sci', ariaLabel: 'Square root' },
  { label: 'xʸ', value: '^', kind: 'sci', ariaLabel: 'Power' },
  { label: ')', value: ')', kind: 'sci' },
];

export const CalculatorView: React.FC<CalculatorViewProps> = ({
  history,
  theme,
  soundEnabled,
  onToggleTheme,
  onAddHistory,
  onUpdateHistoryNote,
  onToggleHistoryPin,
  onDeleteHistory,
  onClearHistory,
  onCheckPasscode,
  onSecretHeaderTap,
  showFirstRunHint,
  onOpenSetup,
}) => {
  const [expression, setExpression] = useState('');
  const [lastExpression, setLastExpression] = useState('');
  const [errorText, setErrorText] = useState('');
  const [justEvaluated, setJustEvaluated] = useState(false);
  const [displayAnimKey, setDisplayAnimKey] = useState(0);
  const [mode, setMode] = useState<CalcMode>('standard');
  const [useDegrees, setUseDegrees] = useState(true);
  const [mobileHistoryOpen, setMobileHistoryOpen] = useState(false);

  const livePreview = useMemo(() => {
    if (!expression || justEvaluated || errorText) return '';
    if (!/[+\-*/%^√a-zA-Z]/.test(expression)) return '';
    try {
      const value = evaluateExpression(expression, useDegrees);
      return formatResultNumber(value);
    } catch {
      return '';
    }
  }, [expression, justEvaluated, errorText, useDegrees]);

  const handleClear = useCallback(() => {
    setExpression('');
    setLastExpression('');
    setErrorText('');
    setJustEvaluated(false);
    setDisplayAnimKey((k) => k + 1);
  }, []);

  const handleBackspace = useCallback(() => {
    setErrorText('');
    if (justEvaluated) {
      setJustEvaluated(false);
      setExpression((prev) => prev.slice(0, -1));
      return;
    }
    setExpression((prev) => prev.slice(0, -1));
  }, [justEvaluated]);

  const handleNegate = useCallback(() => {
    setErrorText('');
    setJustEvaluated(false);
    setExpression((prev) => {
      if (!prev) return '-';
      if (prev.startsWith('-') && !/[+\-*/^]/.test(prev.slice(1))) {
        return prev.slice(1);
      }
      if (/^\d+(\.\d+)?$/.test(prev)) {
        return `-${prev}`;
      }
      return `-(${prev})`;
    });
  }, []);

  const handleAppend = useCallback(
    (val: string) => {
      setErrorText('');
      const isOperator = '+-*/^%'.includes(val);
      if (justEvaluated) {
        setJustEvaluated(false);
        if (isOperator) {
          setExpression((prev) => prev + val);
        } else {
          setLastExpression('');
          setExpression(val === '.' ? '0.' : val);
        }
        setDisplayAnimKey((k) => k + 1);
        return;
      }

      setExpression((prev) => {
        if (isOperator && !prev && val !== '-') return '';
        if (isOperator && prev && '+-*/^'.includes(prev[prev.length - 1])) {
          return prev.slice(0, -1) + val;
        }
        if (val === '.') {
          const parts = prev.split(/[+\-*/^%()]/);
          const lastNum = parts[parts.length - 1] || '';
          if (lastNum.includes('.')) return prev;
          if (!lastNum) return prev + '0.';
        }
        return prev + val;
      });
      setDisplayAnimKey((k) => k + 1);
    },
    [justEvaluated]
  );

  const handleEquals = useCallback(async () => {
    const trimmed = expression.trim();
    if (!trimmed) return;

    // Secret vault check: purely numeric 4-8 digit strings only
    if (/^\d{4,8}$/.test(trimmed)) {
      const unlocked = await onCheckPasscode(trimmed);
      if (unlocked) {
        setExpression('');
        setLastExpression('');
        setErrorText('');
        setJustEvaluated(false);
        return;
      }
    }

    try {
      const numericValue = evaluateExpression(trimmed, useDegrees);
      const formatted = formatResultNumber(numericValue);
      setLastExpression(trimmed);
      setExpression(numericValue.toString());
      setErrorText('');
      setJustEvaluated(true);
      setDisplayAnimKey((k) => k + 1);

      if (/[+\-*/%^√a-zA-Z()]/.test(trimmed)) {
        onAddHistory({
          expression: trimmed,
          result: formatted,
          numericValue,
        });
      }
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : 'Error');
      setJustEvaluated(false);
    }
  }, [expression, useDegrees, onCheckPasscode, onAddHistory]);

  const handleKeyPress = useCallback(
    (def: KeyDef) => {
      if (def.value === 'CLEAR') return handleClear();
      if (def.value === 'BACK') return handleBackspace();
      if (def.value === 'NEGATE') return handleNegate();
      if (def.value === 'EQUALS') {
        void handleEquals();
        return;
      }
      handleAppend(def.value);
    },
    [handleClear, handleBackspace, handleNegate, handleEquals, handleAppend]
  );

  const handleReuseValue = useCallback((value: string) => {
    setErrorText('');
    setJustEvaluated(false);
    setExpression(value);
    setDisplayAnimKey((k) => k + 1);
    setMobileHistoryOpen(false);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      ) {
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault();
        if (soundEnabled) playKeyClick('digit');
        handleAppend(e.key);
      } else if (['+', '-', '*', '/', '^', '%', '(', ')', '.'].includes(e.key)) {
        e.preventDefault();
        if (soundEnabled) playKeyClick('operator');
        handleAppend(e.key);
      } else if (e.key === 'Enter' || e.key === '=') {
        e.preventDefault();
        if (soundEnabled) playKeyClick('equals');
        void handleEquals();
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        if (soundEnabled) playKeyClick('clear');
        handleBackspace();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        if (soundEnabled) playKeyClick('clear');
        handleClear();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleAppend, handleEquals, handleBackspace, handleClear, soundEnabled]);

  const displayText = useMemo(() => {
    if (errorText) return errorText;
    if (!expression) return '0';
    if (justEvaluated) {
      const num = Number(expression);
      if (Number.isFinite(num)) return formatResultNumber(num);
    }
    return formatLiveExpression(expression);
  }, [expression, errorText, justEvaluated]);

  const displaySizeClass =
    displayText.length > 18
      ? 'text-2xl sm:text-3xl'
      : displayText.length > 12
      ? 'text-3xl sm:text-4xl'
      : 'text-4xl sm:text-5xl lg:text-6xl';

  return (
    <div className="min-h-screen w-full text-slate-900 dark:text-white flex flex-col animate-calc-return relative">
      <GlassBackdrop theme={theme} />

      {/* Floating frosted top bar */}
      <header className="w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 pb-2 shrink-0">
        <div className="h-14 px-4 sm:px-5 rounded-2xl glass-surface flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onSecretHeaderTap}
            className="font-[var(--font-display)] text-lg font-semibold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0 select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/60 rounded-lg"
          >
            Calculator
          </button>

          <div className="flex items-center gap-2 shrink-0">
            <div className="flex items-center p-0.5 rounded-xl bg-black/[0.06] dark:bg-white/[0.08] border border-white/30 dark:border-white/[0.08]">
              <button
                type="button"
                onClick={() => setMode('standard')}
                className={`px-3 py-1.5 text-xs font-medium rounded-[10px] transition-all whitespace-nowrap shrink-0 ${
                  mode === 'standard'
                    ? 'bg-white/85 dark:bg-white/[0.18] text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-white/65 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Standard
              </button>
              <button
                type="button"
                onClick={() => setMode('scientific')}
                className={`px-3 py-1.5 text-xs font-medium rounded-[10px] transition-all whitespace-nowrap shrink-0 ${
                  mode === 'scientific'
                    ? 'bg-white/85 dark:bg-white/[0.18] text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-white/65 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Scientific
              </button>
            </div>

            {showFirstRunHint && (
              <button
                type="button"
                onClick={onOpenSetup}
                aria-label="Set App Lock passcode"
                title="Set App Lock passcode"
                className="min-h-[38px] px-3 flex items-center gap-1.5 rounded-xl bg-amber-400/25 hover:bg-amber-400/35 border border-amber-300/45 text-amber-900 dark:text-amber-200 text-xs font-semibold transition-all whitespace-nowrap shrink-0"
              >
                <Lock className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">App Lock</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setMobileHistoryOpen(true)}
              aria-label="Open history"
              className="lg:hidden min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-slate-700 dark:text-white/80 hover:bg-white/40 dark:hover:bg-white/[0.1] transition-colors"
            >
              <History className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light glass theme' : 'Switch to dark glass theme'}
              className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-slate-700 dark:text-white/80 hover:bg-white/40 dark:hover:bg-white/[0.1] transition-colors"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </header>

      {/* Main full-viewport transparent glass layout */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-5 flex items-stretch gap-5">
        {/* Left: Luminous Glass Calculator */}
        <section
          aria-label="Calculator"
          className="flex-1 min-w-0 flex flex-col rounded-[32px] glass-surface p-4 sm:p-6"
        >
          {/* Floating crystal display */}
          <div className="flex-1 min-h-[128px] sm:min-h-[164px] rounded-[24px] glass-display px-5 py-4 mb-4 sm:mb-5 flex flex-col justify-end items-end overflow-hidden">
            <div className="w-full flex items-center justify-between mb-auto">
              {mode === 'scientific' ? (
                <button
                  type="button"
                  onClick={() => setUseDegrees((d) => !d)}
                  className="px-2.5 py-1 text-xs font-semibold rounded-lg bg-white/40 dark:bg-white/[0.08] text-slate-700 dark:text-white/80 hover:text-amber-500 transition-colors"
                >
                  {useDegrees ? 'DEG' : 'RAD'}
                </button>
              ) : (
                <span />
              )}
              {lastExpression && (
                <p className="font-[var(--font-mono)] text-xs sm:text-sm text-slate-600/80 dark:text-white/50 truncate max-w-[75%]">
                  {formatLiveExpression(lastExpression)} =
                </p>
              )}
            </div>

            <div
              key={`${displayAnimKey}-${justEvaluated}`}
              className={`w-full text-right font-[var(--font-mono)] font-medium tracking-tight tabular-nums break-all leading-tight ${displaySizeClass} ${
                errorText
                  ? 'text-rose-500 dark:text-rose-300'
                  : 'text-slate-950 dark:text-white'
              } ${justEvaluated ? 'animate-result-settle' : 'animate-digit-pop'}`}
              aria-live="polite"
            >
              {displayText}
            </div>

            <div className="h-6 mt-1.5 flex items-center justify-end">
              {livePreview && (
                <span className="font-[var(--font-mono)] text-sm sm:text-base tabular-nums text-slate-600 dark:text-amber-200/80">
                  = {livePreview}
                </span>
              )}
            </div>
          </div>

          {/* Scientific keypad row */}
          {mode === 'scientific' && (
            <div className="grid grid-cols-5 gap-2 sm:gap-2.5 mb-2.5 sm:mb-3 animate-sheet-up">
              {SCIENTIFIC_KEYS.map((key) => (
                <CalcKey
                  key={key.label}
                  def={key}
                  onPress={handleKeyPress}
                  soundEnabled={soundEnabled}
                  className="h-11 sm:h-12"
                />
              ))}
            </div>
          )}

          {/* Decorated frosted glass keypad */}
          <div className="grid grid-cols-4 gap-2.5 sm:gap-3.5">
            {STANDARD_KEYS.map((key) => (
              <CalcKey
                key={key.value}
                def={key}
                onPress={handleKeyPress}
                soundEnabled={soundEnabled}
                className="h-[58px] sm:h-16 lg:h-[70px] text-xl sm:text-2xl"
              />
            ))}
          </div>
        </section>

        {/* Right: Matching transparent glass History panel */}
        <aside className="hidden lg:flex w-[360px] xl:w-[390px] shrink-0 rounded-[32px] overflow-hidden glass-surface">
          <div className="w-full h-[calc(100vh-116px)] min-h-[540px]">
            <HistoryPanel
              entries={history}
              onReuseValue={handleReuseValue}
              onUpdateNote={onUpdateHistoryNote}
              onTogglePin={onToggleHistoryPin}
              onDeleteEntry={onDeleteHistory}
              onClearAll={onClearHistory}
            />
          </div>
        </aside>
      </main>

      {/* Mobile Glass History Bottom Sheet */}
      {mobileHistoryOpen && (
        <div
          className="fixed inset-0 z-40 lg:hidden flex flex-col justify-end bg-black/50 backdrop-blur-sm"
          onClick={() => setMobileHistoryOpen(false)}
        >
          <div
            className="h-[78vh] w-full rounded-t-[32px] overflow-hidden glass-surface animate-sheet-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1 rounded-full bg-slate-400/60 dark:bg-white/30 mx-auto mt-2.5" />
            <div className="h-[calc(100%-14px)]">
              <HistoryPanel
                entries={history}
                onReuseValue={handleReuseValue}
                onUpdateNote={onUpdateHistoryNote}
                onTogglePin={onToggleHistoryPin}
                onDeleteEntry={onDeleteHistory}
                onClearAll={onClearHistory}
                onCloseMobile={() => setMobileHistoryOpen(false)}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
