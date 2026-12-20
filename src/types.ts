export type CalcMode = 'standard' | 'scientific';

export type AppView = 'calculator' | 'unlocking' | 'vault';

export type VaultScope = 'real' | 'decoy';

export type MediaKind = 'image' | 'video';

export type AutoLockMode = 'instant' | '1m' | '5m' | 'manual';

export interface HistoryEntry {
  id: string;
  expression: string;
  result: string;
  numericValue: number;
  note: string;
  pinned: boolean;
  timestamp: number;
}

export interface VaultAlbum {
  id: string;
  name: string;
  createdAt: number;
}

export interface VaultMediaItem {
  id: string;
  name: string;
  note: string;
  kind: MediaKind;
  mimeType: string;
  size: number;
  width?: number;
  height?: number;
  duration?: number;
  albumId: string | null;
  favorite: boolean;
  createdAt: number;
  blob: Blob;
  thumbnailBlob?: Blob | null;
  scope: VaultScope;
}

export interface FailedAttempt {
  id: string;
  timestamp: number;
  length: number;
}

export interface VaultSettings {
  pinHash: string | null;
  pinSalt: string | null;
  decoyPinHash: string | null;
  decoyPinSalt: string | null;
  setupDismissed: boolean;
  autoLockMode: AutoLockMode;
  autoLockOnHide: boolean;
  soundEnabled: boolean;
  theme: 'dark' | 'light';
  failedAttempts: FailedAttempt[];
}

export interface ToastMessage {
  id: string;
  text: string;
  kind?: 'neutral' | 'success' | 'error';
}
