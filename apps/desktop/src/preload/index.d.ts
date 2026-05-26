import type {
  VaultIndex,
  GraphData,
  ObsidianVaultConfig,
  PluginManifest,
  SyncConfig,
  SyncResult,
  SyncStatus,
  PluginCommandDef,
  LoadedPlugin,
  PublishResult,
  MigrationAnalyzeResult,
  MigrationResult,
  MigrationProgress,
  BulkImportResult,
  PluginSearchResult,
  PluginInstallResult,
} from '@obsidion/core';

export interface VaultStatePayload {
  rootPath: string;
  name: string;
  tree: Array<{
    path: string;
    name: string;
    isDirectory: boolean;
    children?: VaultStatePayload['tree'];
  }>;
  markdownPaths: string[];
  index: VaultIndex | null;
  obsidianConfig: ObsidianVaultConfig;
  plugins: PluginManifest[];
  syncConfig: SyncConfig;
  loadedPlugins: LoadedPlugin[];
  pluginCommands: PluginCommandDef[];
  pluginStyles?: string;
}

export interface BacklinksPayload {
  linked: string[];
  unlinked: string[];
}

export interface RecoveryEntryPayload {
  id: string;
  path: string;
  savedAt: string;
  size: number;
}

export interface VaultApi {
  openVaultDialog: () => Promise<VaultStatePayload | null>;
  openVaultPath: (rootPath: string) => Promise<VaultStatePayload | null>;
  getVaultState: () => Promise<VaultStatePayload | null>;
  readFile: (path: string) => Promise<string>;
  readEmbeds: (paths: string[]) => Promise<Record<string, string>>;
  writeFile: (path: string, content: string) => Promise<void>;
  createNote: (folderPath?: string) => Promise<string>;
  createDailyNote: () => Promise<string>;
  getBacklinks: (path: string) => Promise<BacklinksPayload>;
  getGraph: (options?: {
    centerPath?: string;
    depth?: number;
    local?: boolean;
  }) => Promise<GraphData | null>;
  listTemplates: () => Promise<string[]>;
  readTemplate: (name: string) => Promise<string>;
  listRecovery: (path: string) => Promise<RecoveryEntryPayload[]>;
  restoreRecovery: (path: string, snapshotId: string) => Promise<string>;
  listPlugins: () => Promise<PluginManifest[]>;
  getSyncStatus: () => Promise<SyncStatus | null>;
  configureSync: (remotePath: string) => Promise<SyncConfig>;
  runSync: () => Promise<SyncResult>;
  reloadPlugins: () => Promise<PluginCommandDef[]>;
  runPluginCommand: (commandId: string) => Promise<{ ok: boolean; message?: string }>;
  exportPublish: () => Promise<PublishResult | null>;
  analyzeMigration: (vaultPath: string) => Promise<MigrationAnalyzeResult>;
  migrateInPlace: (vaultPath: string) => Promise<MigrationResult>;
  pickMigrationSources: () => Promise<string[]>;
  pickMigrationDestParent: () => Promise<string | null>;
  bulkImportVaults: (
    sourcePaths: string[],
    destParent: string,
    options?: { migrateConfig?: boolean },
  ) => Promise<BulkImportResult>;
  searchPluginCatalog: (query: string, force?: boolean) => Promise<PluginSearchResult>;
  installPlugin: (pluginId: string) => Promise<PluginInstallResult>;
  uninstallPlugin: (pluginId: string) => Promise<void>;
  togglePlugin: (pluginId: string, enabled: boolean) => Promise<void>;
  getPluginStyles: () => Promise<string>;
  onMigrationProgress: (cb: (p: MigrationProgress) => void) => () => void;
  onVaultChanged: (cb: (state: VaultStatePayload | null) => void) => () => void;
  onMenuOpenVault: (cb: () => void) => () => void;
  onMenuDailyNote: (cb: () => void) => () => void;
  onMenuGraphView: (cb: () => void) => () => void;
  onMenuTogglePreview: (cb: () => void) => () => void;
  onMenuSync: (cb: () => void) => () => void;
  onMenuPublish: (cb: () => void) => () => void;
  onMenuBulkImport: (cb: () => void) => () => void;
}

declare global {
  interface Window {
    vaultApi: VaultApi;
  }
}
