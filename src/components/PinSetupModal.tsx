import React, { useState } from 'react';
import { Delete, ShieldCheck, X } from 'lucide-react';
import { isValidPinFormat } from '../utils/vaultCrypto';

interface PinSetupModalProps {
  mode: 'setup' | 'change' | 'decoy';
  onSave: (pin: string) => Promise<void>;
  onSkip?: () => void;
  onClose?: () => void;
  verifyCurrentPin?: (pin: string) => Promise<boolean>;
}

type Stage = 'current' | 'enter' | 'confirm';

export const PinSetupModal: React.FC<PinSetupModalProps> = ({
  mode,
  onSave,
  onSkip,
  onClose,
  verifyCurrentPin,
}) => {
  const initialStage: Stage = mode === 'change' && verifyCurrentPin ? 'current' : 'enter';
  const [stage, setStage] = useState<Stage>(initialStage);
  const [input, setInput] = useState('');
  const [firstPin, setFirstPin] = useState('');
  const [error, setError] = useState('');
  const [shake, setShake] = useState(false);
  const [saving, setSaving] = useState(false);

  const triggerShake = (msg: string) => {
    setError(msg);
    setShake(false);
    requestAnimationFrame(() => setShake(true));
  };

  const handleDigit = (d: string) => {
    if (input.length >= 8) return;
    setError('');
    setInput((prev) => prev + d);
  };

  const handleBackspace = () => {
    setError('');
    setInput((prev) => prev.slice(0, -1));
  };

  const handleContinue = async () => {
    if (stage === 'current') {
      if (!verifyCurrentPin) return;
      const ok = await verifyCurrentPin(input);
      if (!ok) {
        triggerShake('Current passcode did not match.');
        setInput('');
        return;
      }
      setInput('');
      setError('');
      setStage('enter');
      return;
    }

    if (stage === 'enter') {
      if (!isValidPinFormat(input)) {
        triggerShake('Use 4 to 8 digits.');
        return;
      }
      setFirstPin(input);
      setInput('');
      setError('');
      setStage('confirm');
      return;
    }

    if (stage === 'confirm') {
      if (input !== firstPin) {
        triggerShake('Passcodes do not match. Try again.');
        setInput('');
        return;
      }
      setSaving(true);
      try {
        await onSave(input);
      } finally {
        setSaving(false);
      }
    }
  };

  const title =
    mode === 'decoy'
      ? stage === 'confirm'
        ? 'Confirm decoy passcode'
        : 'Set decoy passcode'
      : mode === 'change'
      ? stage === 'current'
        ? 'Enter current passcode'
        : stage === 'confirm'
        ? 'Confirm new passcode'
        : 'Choose new passcode'
      : stage === 'confirm'
      ? 'Confirm App Lock PIN'
      : 'Set App Lock PIN';

  const subtitle =
    mode === 'decoy'
      ? 'Dialing this code opens a separate empty gallery.'
      : stage === 'current'
      ? 'Verify your existing code before changing it.'
      : stage === 'confirm'
      ? 'Enter the same digits once more.'
      : 'Dial this code + = on the calculator to unlock your private gallery. All hints disappear once saved.';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#060711]/55 backdrop-blur-xl p-4">
      <div
        className={`w-full max-w-[348px] rounded-[34px] glass-surface text-white p-6 animate-sheet-up ${
          shake ? 'animate-gentle-shake' : ''
        }`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-amber-400/20 border border-amber-300/35 text-amber-300 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <h2 className="font-[var(--font-display)] text-lg font-semibold tracking-tight text-white">
              {title}
            </h2>
          </div>
          {(onClose || onSkip) && (
            <button
              type="button"
              onClick={onClose || onSkip}
              aria-label="Close"
              className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl text-white/65 hover:text-white hover:bg-white/[0.1] transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <p className="mt-2.5 text-xs leading-relaxed text-white/70">{subtitle}</p>

        {/* Glass digit readout */}
        <div className="mt-5 h-14 rounded-2xl glass-display flex items-center justify-center px-4">
          {input.length === 0 ? (
            <span className="text-xs text-white/50">4–8 digits</span>
          ) : (
            <span className="font-[var(--font-mono)] text-2xl font-medium tracking-[0.24em] text-amber-300 tabular-nums">
              {input}
            </span>
          )}
        </div>

        {error ? (
          <p className="mt-2 text-xs text-rose-300 text-center" role="alert">
            {error}
          </p>
        ) : (
          <div className="mt-2 h-4" />
        )}

        {/* Circular frosted glass keypad */}
        <div className="mt-2 grid grid-cols-3 gap-2.5 justify-items-center">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
            <button
              key={digit}
              type="button"
              onClick={() => handleDigit(digit)}
              className="w-14 h-14 rounded-full glass-key-digit active:scale-[0.9] text-xl font-[var(--font-mono)] font-medium text-white transition-all"
            >
              {digit}
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              setInput('');
              setError('');
            }}
            className="w-14 h-14 rounded-full glass-key-action active:scale-[0.9] text-[11px] font-medium text-white/80 transition-all"
          >
            Clear
          </button>
          <button
            type="button"
            onClick={() => handleDigit('0')}
            className="w-14 h-14 rounded-full glass-key-digit active:scale-[0.9] text-xl font-[var(--font-mono)] font-medium text-white transition-all"
          >
            0
          </button>
          <button
            type="button"
            onClick={handleBackspace}
            aria-label="Backspace"
            className="w-14 h-14 rounded-full glass-key-action active:scale-[0.9] flex items-center justify-center text-white/85 transition-all"
          >
            <Delete className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-5 flex flex-col gap-2">
          <button
            type="button"
            disabled={saving || input.length < 4}
            onClick={handleContinue}
            className="relative overflow-hidden equals-sheen w-full h-11 rounded-2xl glass-key-equals disabled:opacity-40 disabled:pointer-events-none text-zinc-950 font-semibold text-sm transition-all active:scale-[0.97]"
          >
            {saving
              ? 'Saving...'
              : stage === 'confirm'
              ? 'Save Passcode'
              : 'Continue'}
          </button>
          {mode === 'setup' && onSkip && (
            <button
              type="button"
              onClick={onSkip}
              className="w-full h-8 text-xs text-white/60 hover:text-white transition-colors"
            >
              Skip for now
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
