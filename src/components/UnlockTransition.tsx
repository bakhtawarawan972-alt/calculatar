import React from 'react';
import { LockOpen } from 'lucide-react';

export const UnlockTransition: React.FC = () => {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#060711]/65 backdrop-blur-3xl overflow-hidden pointer-events-none"
      aria-hidden="true"
    >
      {/* Prism iris glow */}
      <div className="absolute w-80 h-80 rounded-full bg-gradient-to-tr from-amber-400/35 via-rose-400/20 to-indigo-400/30 blur-3xl animate-vault-iris" />

      {/* Concentric crystal rings */}
      <div className="absolute w-44 h-44 rounded-full border border-amber-300/60 animate-vault-ring" />
      <div
        className="absolute w-64 h-64 rounded-full border border-white/30 animate-vault-ring"
        style={{ animationDelay: '90ms' }}
      />

      {/* Center unlock prism */}
      <div className="relative flex flex-col items-center gap-3 animate-result-settle">
        <div className="w-16 h-16 rounded-2xl glass-surface flex items-center justify-center text-amber-300 shadow-[0_0_40px_rgba(251,191,36,0.35)]">
          <LockOpen className="w-7 h-7" />
        </div>
        <p className="font-[var(--font-display)] text-sm font-medium tracking-wide text-white">
          Unlocking vault
        </p>
      </div>
    </div>
  );
};
