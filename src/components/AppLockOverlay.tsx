import React, { useEffect, useState } from 'react';
import { Calculator, Delete, Lock } from 'lucide-react';
import { playKeyClick } from '../utils/sound';

interface AppLockOverlayProps {
  soundEnabled: boolean;
  onAttemptUnlock: (pin: string) => Promise<'real' | 'decoy' | 'wrong'>;
  onSwitchToCalculator: () => void;
}

export const AppLockOverlay: React.FC<AppLockOverlayProps> = ({
  soundEnabled,
  onAttemptUnlock,
  onSwitchToCalculator,
}) => {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [shake, setShake] = useState(false);
  const [checking, setChecking] = useState(false);

  const handleDigit = (digit: string) => {
    if (checking || pin.length >= 8) return;
    if (soundEnabled) playKeyClick('digit');
    setError('');
    setPin((prev) => prev + digit);
  };

  const handleBackspace = () => {
    if (checking) return;
    if (soundEnabled) playKeyClick('clear');
    setError('');
    setPin((prev) => prev.slice(0, -1));
  };

  const handleSubmit = async () => {
    if (checking || pin.length < 4) return;
    if (soundEnabled) playKeyClick('equals');
    setChecking(true);
    try {
      const outcome = await onAttemptUnlock(pin);
      if (outcome === 'wrong') {
        setError('Incorrect passcode');
        setPin('');
        setShake(false);
        requestAnimationFrame(() => setShake(true));
      }
    } finally {
      setChecking(false);
    }
  };

  // Keyboard support
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (/^[0-9]$/.test(e.key)) {
        handleDigit(e.key);
      } else if (e.key === 'Backspace') {
        handleBackspace();
      } else if (e.key === 'Enter') {
        void handleSubmit();
      } else if (e.key === 'Escape') {
        onSwitchToCalculator();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const dotCount = Math.max(4, pin.length);

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center p-5 bg-[#060711]/55 backdrop-blur-3xl animate-vault-enter"
      role="dialog"
      aria-modal="true"
      aria-label="Gallery App Lock"
    >
      <div
        className={`w-full max-w-[336px] rounded-[34px] glass-surface p-7 text-center text-white ${
          shake ? 'animate-gentle-shake' : ''
        }`}
      >
        <div className="mx-auto w-14 h-14 rounded-2xl bg-amber-400/18 border border-amber-300/35 flex items-center justify-center text-amber-300 shadow-[inset_0_1px_0_rgba(255,255,255,0.4)]">
          <Lock className="w-6 h-6" />
        </div>

        <h2 className="mt-4 font-[var(--font-display)] text-xl font-semibold tracking-tight text-white">
          Gallery locked
        </h2>
        <p className="mt-1 text-xs text-white/65">
          Enter your passcode to continue
        </p>

        {/* Glowing glass PIN indicator dots */}
        <div className="mt-6 flex items-center justify-center gap-3 h-7">
          {Array.from({ length: dotCount }).map((_, idx) => {
            const filled = idx < pin.length;
            return (
              <span
                key={idx}
                className={`rounded-full transition-all duration-150 ${
                  filled
                    ? 'w-3.5 h-3.5 bg-amber-300 shadow-[0_0_14px_rgba(252,211,77,0.8)] scale-110'
                    : 'w-2.5 h-2.5 bg-white/20 border border-white/35'
                }`}
              />
            );
          })}
        </div>

        <div className="h-5 mt-2">
          {error && (
            <p className="text-xs font-medium text-rose-300" role="alert">
              {error}
            </p>
          )}
        </div>

        {/* Circular translucent glass keypad */}
        <div className="mt-2 grid grid-cols-3 gap-3 justify-items-center">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
            <button
              key={digit}
              type="button"
              onClick={() => handleDigit(digit)}
              className="w-[68px] h-[68px] rounded-full glass-key-digit active:scale-[0.9] flex items-center justify-center text-2xl font-[var(--font-mono)] font-medium text-white transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300/70"
            >
              {digit}
            </button>
          ))}

          <button
            type="button"
            onClick={() => {
              if (soundEnabled) playKeyClick('clear');
              setPin('');
              setError('');
            }}
            className="w-[68px] h-[68px] rounded-full glass-key-action active:scale-[0.9] flex items-center justify-center text-xs font-medium text-white/80 transition-all duration-150"
          >
            Clear
          </button>

          <button
            type="button"
            onClick={() => handleDigit('0')}
            className="w-[68px] h-[68px] rounded-full glass-key-digit active:scale-[0.9] flex items-center justify-center text-2xl font-[var(--font-mono)] font-medium text-white transition-all duration-150"
          >
            0
          </button>

          <button
            type="button"
            onClick={handleBackspace}
            aria-label="Backspace"
            className="w-[68px] h-[68px] rounded-full glass-key-action active:scale-[0.9] flex items-center justify-center text-white/85 transition-all duration-150"
          >
            <Delete className="w-5 h-5" />
          </button>
        </div>

        <button
          type="button"
          disabled={checking || pin.length < 4}
          onClick={() => void handleSubmit()}
          className="relative overflow-hidden equals-sheen mt-6 w-full h-12 rounded-2xl glass-key-equals disabled:opacity-40 disabled:pointer-events-none text-zinc-950 font-semibold text-sm transition-all active:scale-[0.97]"
        >
          {checking ? 'Checking...' : 'Unlock'}
        </button>

        <button
          type="button"
          onClick={onSwitchToCalculator}
          className="mt-4 inline-flex items-center gap-1.5 text-xs text-white/65 hover:text-white transition-colors"
        >
          <Calculator className="w-3.5 h-3.5" />
          Switch to Calculator
        </button>
      </div>
    </div>
  );
};
