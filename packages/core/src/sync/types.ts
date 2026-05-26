export interface SyncConfig {
  enabled: boolean;
  /** Local mirror folder (M4: folder-based sync, not cloud E2EE yet) */
  remotePath: string;
  lastSyncAt: string | null;
  conflictStrategy: 'duplicate' | 'newer-wins';
}

export const DEFAULT_SYNC_CONFIG: SyncConfig = {
  enabled: false,
  remotePath: '',
  lastSyncAt: null,
  conflictStrategy: 'duplicate',
};

export interface SyncResult {
  pushed: number;
  pulled: number;
  conflicts: string[];
  syncedAt: string;
}

export interface SyncStatus {
  config: SyncConfig;
  pendingLocal: number;
  pendingRemote: number;
}
