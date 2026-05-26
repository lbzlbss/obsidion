import { contextBridge, ipcRenderer } from 'electron';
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

const api = {
  openVaultDialog: (): Promise<VaultStatePayload | null> =>
    ipcRenderer.invoke('vault:open-dialog'),
  openVaultPath: (rootPath: string): Promise<VaultStatePayload | null> =>
    ipcRenderer.invoke('vault:open-path', rootPath),
  getVaultState: (): Promise<VaultStatePayload | null> =>
    ipcRenderer.invoke('vault:get-state'),
  readFile: (path: string): Promise<string> => ipcRenderer.invoke('vault:read-file', path),
  readEmbeds: (paths: string[]): Promise<Record<string, string>> =>
    ipcRenderer.invoke('vault:read-embeds', paths),
  writeFile: (path: string, content: string): Promise<void> =>
    ipcRenderer.invoke('vault:write-file', path, content),
  createNote: (folderPath?: string): Promise<string> =>
    ipcRenderer.invoke('vault:create-note', folderPath),
  createDailyNote: (): Promise<string> => ipcRenderer.invoke('vault:create-daily-note'),
  getBacklinks: (path: string): Promise<BacklinksPayload> =>
    ipcRenderer.invoke('vault:get-backlinks', path),
  getGraph: (options?: {
    centerPath?: string;
    depth?: number;
    local?: boolean;
  }): Promise<GraphData | null> => ipcRenderer.invoke('vault:get-graph', options),
  listTemplates: (): Promise<string[]> => ipcRenderer.invoke('vault:list-templates'),
  readTemplate: (name: string): Promise<string> =>
    ipcRenderer.invoke('vault:read-template', name),
  listRecovery: (path: string): Promise<RecoveryEntryPayload[]> =>
    ipcRenderer.invoke('vault:list-recovery', path),
  restoreRecovery: (path: string, snapshotId: string): Promise<string> =>
    ipcRenderer.invoke('vault:restore-recovery', path, snapshotId),
  listPlugins: (): Promise<PluginManifest[]> => ipcRenderer.invoke('vault:list-plugins'),
  getSyncStatus: (): Promise<SyncStatus | null> => ipcRenderer.invoke('sync:get-status'),
  configureSync: (remotePath: string): Promise<SyncConfig> =>
    ipcRenderer.invoke('sync:configure', remotePath),
  runSync: (): Promise<SyncResult> => ipcRenderer.invoke('sync:run'),
  reloadPlugins: (): Promise<PluginCommandDef[]> => ipcRenderer.invoke('plugins:reload'),
  runPluginCommand: (commandId: string): Promise<{ ok: boolean; message?: string }> =>
    ipcRenderer.invoke('plugins:run', commandId),
  exportPublish: (): Promise<PublishResult | null> => ipcRenderer.invoke('publish:export'),
  analyzeMigration: (vaultPath: string): Promise<MigrationAnalyzeResult> =>
    ipcRenderer.invoke('migration:analyze', vaultPath),
  migrateInPlace: (vaultPath: string): Promise<MigrationResult> =>
    ipcRenderer.invoke('migration:migrate-in-place', vaultPath),
  pickMigrationSources: (): Promise<string[]> => ipcRenderer.invoke('migration:pick-sources'),
  pickMigrationDestParent: (): Promise<string | null> =>
    ipcRenderer.invoke('migration:pick-dest-parent'),
  bulkImportVaults: (
    sourcePaths: string[],
    destParent: string,
    options?: { migrateConfig?: boolean },
  ): Promise<BulkImportResult> =>
    ipcRenderer.invoke('migration:bulk-import', sourcePaths, destParent, options),
  searchPluginCatalog: (query: string, force?: boolean): Promise<PluginSearchResult> =>
    ipcRenderer.invoke('plugins:search-catalog', query, force),
  installPlugin: (pluginId: string): Promise<PluginInstallResult> =>
    ipcRenderer.invoke('plugins:install', pluginId),
  uninstallPlugin: (pluginId: string): Promise<void> =>
    ipcRenderer.invoke('plugins:uninstall', pluginId),
  togglePlugin: (pluginId: string, enabled: boolean): Promise<void> =>
    ipcRenderer.invoke('plugins:toggle', pluginId, enabled),
  getPluginStyles: (): Promise<string> => ipcRenderer.invoke('plugins:get-styles'),
  onMigrationProgress: (cb: (p: MigrationProgress) => void): (() => void) => {
    const handler = (_: unknown, p: MigrationProgress) => cb(p);
    ipcRenderer.on('migration:progress', handler);
    return () => ipcRenderer.removeListener('migration:progress', handler);
  },
  onVaultChanged: (cb: (state: VaultStatePayload | null) => void): (() => void) => {
    const handler = (_: unknown, state: VaultStatePayload | null) => cb(state);
    ipcRenderer.on('vault:changed', handler);
    ipcRenderer.send('vault:subscribe');
    return () => ipcRenderer.removeListener('vault:changed', handler);
  },
  onMenuOpenVault: (cb: () => void): (() => void) => {
    const handler = () => cb();
    ipcRenderer.on('menu:open-vault', handler);
    return () => ipcRenderer.removeListener('menu:open-vault', handler);
  },
  onMenuDailyNote: (cb: () => void): (() => void) => {
    const handler = () => cb();
    ipcRenderer.on('menu:daily-note', handler);
    return () => ipcRenderer.removeListener('menu:daily-note', handler);
  },
  onMenuGraphView: (cb: () => void): (() => void) => {
    const handler = () => cb();
    ipcRenderer.on('menu:graph-view', handler);
    return () => ipcRenderer.removeListener('menu:graph-view', handler);
  },
  onMenuTogglePreview: (cb: () => void): (() => void) => {
    const handler = () => cb();
    ipcRenderer.on('menu:toggle-preview', handler);
    return () => ipcRenderer.removeListener('menu:toggle-preview', handler);
  },
  onMenuSync: (cb: () => void): (() => void) => {
    const handler = () => cb();
    ipcRenderer.on('menu:sync', handler);
    return () => ipcRenderer.removeListener('menu:sync', handler);
  },
  onMenuPublish: (cb: () => void): (() => void) => {
    const handler = () => cb();
    ipcRenderer.on('menu:publish', handler);
    return () => ipcRenderer.removeListener('menu:publish', handler);
  },
  onMenuBulkImport: (cb: () => void): (() => void) => {
    const handler = () => cb();
    ipcRenderer.on('menu:bulk-import', handler);
    return () => ipcRenderer.removeListener('menu:bulk-import', handler);
  },
};

contextBridge.exposeInMainWorld('vaultApi', api);
