/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { AppView, HistoryEntry, ToastMessage, VaultScope, VaultSettings } from './types';
import { hashPin, verifyPin } from './utils/vaultCrypto';
import { playUnlockChime } from './utils/sound';
import { CalculatorView } from './components/CalculatorView';
import { VaultGallery } from './components/VaultGallery';
import { UnlockTransition } from './components/UnlockTransition';
import { PinSetupModal } from './components/PinSetupModal';

const SETTINGS_KEY = 'calc_prefs_v1';
const HISTORY_KEY = 'calc_history_v1';

const DEFAULT_SETTINGS: VaultSettings = {
  pinHash: null,
  pinSalt: null,
  decoyPinHash: null,
  decoyPinSalt: null,
  setupDismissed: false,
  autoLockMode: 'instant',
  autoLockOnHide: true,
  soundEnabled: true,
  theme: 'dark',
  failedAttempts: [],
};

function loadSettings(): VaultSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<VaultSettings>;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      failedAttempts: Array.isArray(parsed.failedAttempts) ? parsed.failedAttempts : [],
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function loadHistory(): HistoryEntry[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as HistoryEntry[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [settings, setSettings] = useState<VaultSettings>(loadSettings);
  const [history, setHistory] = useState<HistoryEntry[]>(loadHistory);
  const [view, setView] = useState<AppView>('calculator');
  const [vaultScope, setVaultScope] = useState<VaultScope>('real');
  const [pinModal, setPinModal] = useState<'setup' | 'change' | 'decoy' | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const toastTimerRef = useRef<number | null>(null);
  const headerTapRef = useRef<{ count: number; last: number }>({ count: 0, last: 0 });
  const unlockTimerRef = useRef<number | null>(null);

  // Sync Tailwind dark class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', settings.theme === 'dark');
  }, [settings.theme]);

  // Persist settings
  useEffect(() => {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage quota errors
    }
  }, [settings]);

  // Persist calculation history
  useEffect(() => {
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(history.slice(0, 120)));
    } catch {
      // Ignore storage quota errors
    }
  }, [history]);

  // Auto-lock when browser tab is hidden / minimized
  useEffect(() => {
    const handleVisibility = () => {
      if (document.hidden && view === 'vault' && settings.autoLockOnHide && settings.autoLockMode !== 'manual') {
        setView('calculator');
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [view, settings.autoLockOnHide, settings.autoLockMode]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      if (unlockTimerRef.current) window.clearTimeout(unlockTimerRef.current);
    };
  }, []);

  const notify = useCallback((text: string, kind: ToastMessage['kind'] = 'neutral') => {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    setToast({ id: String(Date.now()), text, kind });
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  const updateSettings = useCallback((patch: Partial<VaultSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleToggleTheme = useCallback(() => {
    setSettings((prev) => ({ ...prev, theme: prev.theme === 'dark' ? 'light' : 'dark' }));
  }, []);

  const handleAddHistory = useCallback(
    (entry: Omit<HistoryEntry, 'id' | 'timestamp' | 'note' | 'pinned'>) => {
      const next: HistoryEntry = {
        ...entry,
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: Date.now(),
        note: '',
        pinned: false,
      };
      setHistory((prev) => [next, ...prev].slice(0, 120));
    },
    []
  );

  const handleUpdateHistoryNote = useCallback((id: string, note: string) => {
    setHistory((prev) => prev.map((item) => (item.id === id ? { ...item, note } : item)));
  }, []);

  const handleToggleHistoryPin = useCallback((id: string) => {
    setHistory((prev) =>
      prev.map((item) => (item.id === id ? { ...item, pinned: !item.pinned } : item))
    );
  }, []);

  const handleDeleteHistory = useCallback((id: string) => {
    setHistory((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const handleClearHistory = useCallback(() => {
    setHistory([]);
    notify('History cleared.');
  }, [notify]);

  const startUnlock = useCallback(
    (scope: VaultScope) => {
      setVaultScope(scope);
      setView('unlocking');
      if (settings.soundEnabled) playUnlockChime();
      if (unlockTimerRef.current) window.clearTimeout(unlockTimerRef.current);
      unlockTimerRef.current = window.setTimeout(() => {
        setView('vault');
      }, 640);
    },
    [settings.soundEnabled]
  );

  const handleCheckPasscode = useCallback(
    async (rawCode: string): Promise<boolean> => {
      if (settings.pinHash && settings.pinSalt) {
        const isReal = await verifyPin(rawCode, settings.pinHash, settings.pinSalt);
        if (isReal) {
          startUnlock('real');
          return true;
        }
      }
      if (settings.decoyPinHash && settings.decoyPinSalt) {
        const isDecoy = await verifyPin(rawCode, settings.decoyPinHash, settings.decoyPinSalt);
        if (isDecoy) {
          startUnlock('decoy');
          return true;
        }
      }
      return false;
    },
    [settings.pinHash, settings.pinSalt, settings.decoyPinHash, settings.decoyPinSalt, startUnlock]
  );

  const handleVerifyAppLock = useCallback(
    async (pin: string): Promise<'real' | 'decoy' | 'wrong'> => {
      if (settings.pinHash && settings.pinSalt) {
        const isReal = await verifyPin(pin, settings.pinHash, settings.pinSalt);
        if (isReal) {
          if (settings.soundEnabled) playUnlockChime();
          return 'real';
        }
      }
      if (settings.decoyPinHash && settings.decoyPinSalt) {
        const isDecoy = await verifyPin(pin, settings.decoyPinHash, settings.decoyPinSalt);
        if (isDecoy) {
          if (settings.soundEnabled) playUnlockChime();
          return 'decoy';
        }
      }
      // Log real failed attempt on the App Lock screen
      setSettings((prev) => ({
        ...prev,
        failedAttempts: [
          { id: String(Date.now()), timestamp: Date.now(), length: pin.length },
          ...prev.failedAttempts,
        ].slice(0, 20),
      }));
      return 'wrong';
    },
    [settings.pinHash, settings.pinSalt, settings.decoyPinHash, settings.decoyPinSalt, settings.soundEnabled]
  );

  const handleLockToCalculator = useCallback(() => {
    if (unlockTimerRef.current) window.clearTimeout(unlockTimerRef.current);
    setView('calculator');
  }, []);

  const handleSecretHeaderTap = useCallback(() => {
    if (settings.pinHash) return;
    const now = Date.now();
    if (now - headerTapRef.current.last > 1400) {
      headerTapRef.current = { count: 1, last: now };
    } else {
      headerTapRef.current.count += 1;
      headerTapRef.current.last = now;
    }
    if (headerTapRef.current.count >= 4) {
      headerTapRef.current = { count: 0, last: 0 };
      setPinModal('setup');
    }
  }, [settings.pinHash]);

  const handleSavePin = async (pin: string) => {
    if (pinModal === 'decoy') {
      const { hash, salt } = await hashPin(pin);
      updateSettings({ decoyPinHash: hash, decoyPinSalt: salt });
      setPinModal(null);
      notify('Decoy passcode saved.', 'success');
      return;
    }

    const { hash, salt } = await hashPin(pin);
    updateSettings({ pinHash: hash, pinSalt: salt, setupDismissed: true });
    setPinModal(null);
    notify(
      pinModal === 'change'
        ? 'Passcode updated.'
        : 'Passcode saved. Dial it + = anytime to unlock.',
      'success'
    );
  };

  const handleVerifyCurrentPin = async (candidate: string): Promise<boolean> => {
    return verifyPin(candidate, settings.pinHash, settings.pinSalt);
  };

  const showFirstRunHint = !settings.pinHash && !settings.setupDismissed;

  return (
    <div className="min-h-screen w-full relative">
      {view === 'vault' ? (
        <VaultGallery
          scope={vaultScope}
          settings={settings}
          onExitToCalculator={handleLockToCalculator}
          onUpdateSettings={updateSettings}
          onVerifyAppLock={handleVerifyAppLock}
          onSwitchScope={setVaultScope}
          onOpenChangePin={() => setPinModal('change')}
          onOpenDecoyPin={() => setPinModal('decoy')}
          onNotify={notify}
        />
      ) : (
        <CalculatorView
          history={history}
          theme={settings.theme}
          soundEnabled={settings.soundEnabled}
          onToggleTheme={handleToggleTheme}
          onAddHistory={handleAddHistory}
          onUpdateHistoryNote={handleUpdateHistoryNote}
          onToggleHistoryPin={handleToggleHistoryPin}
          onDeleteHistory={handleDeleteHistory}
          onClearHistory={handleClearHistory}
          onCheckPasscode={handleCheckPasscode}
          onSecretHeaderTap={handleSecretHeaderTap}
          showFirstRunHint={showFirstRunHint}
          onOpenSetup={() => setPinModal('setup')}
        />
      )}

      {view === 'unlocking' && <UnlockTransition />}

      {pinModal && (
        <PinSetupModal
          mode={pinModal}
          onSave={handleSavePin}
          onSkip={
            pinModal === 'setup'
              ? () => {
                  updateSettings({ setupDismissed: true });
                  setPinModal(null);
                }
              : undefined
          }
          onClose={pinModal !== 'setup' ? () => setPinModal(null) : undefined}
          verifyCurrentPin={pinModal === 'change' ? handleVerifyCurrentPin : undefined}
        />
      )}

      {toast && (
        <div
          key={toast.id}
          role="status"
          className={`fixed bottom-5 left-1/2 z-50 px-4 py-2.5 rounded-2xl text-xs font-medium shadow-2xl glass-surface animate-toast-in whitespace-nowrap ${
            toast.kind === 'error'
              ? 'text-rose-700 dark:text-rose-200 border-rose-400/50'
              : toast.kind === 'success'
              ? 'text-amber-800 dark:text-amber-200 border-amber-400/50'
              : 'text-slate-900 dark:text-white'
          }`}
        >
          {toast.text}
        </div>
      )}
    </div>
  );
}
