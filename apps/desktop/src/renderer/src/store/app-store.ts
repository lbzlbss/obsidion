import { create } from 'zustand';
import type {
  VaultTreeNode,
  VaultIndex,
  ObsidianVaultConfig,
  PluginManifest,
  SyncConfig,
  LoadedPlugin,
  PluginCommandDef,
} from '@obsidion/core';

export interface VaultSnapshot {
  rootPath: string;
  name: string;
  tree: VaultTreeNode[];
  markdownPaths: string[];
  index: VaultIndex | null;
  obsidianConfig: ObsidianVaultConfig;
  plugins: PluginManifest[];
  syncConfig: SyncConfig;
  loadedPlugins: LoadedPlugin[];
  pluginCommands: PluginCommandDef[];
  pluginStyles?: string;
}

export type LeftPanel = 'files' | 'graph' | 'settings';
export type CenterView = 'editor' | 'graph';
export type EditorMode = 'source' | 'preview' | 'split';

interface AppState {
  vault: VaultSnapshot | null;
  activeFilePath: string | null;
  openTabs: string[];
  editorContent: string;
  isDirty: boolean;
  isSaving: boolean;
  searchQuery: string;
  commandPaletteOpen: boolean;
  leftPanel: LeftPanel;
  centerView: CenterView;
  editorMode: EditorMode;
  graphLocal: boolean;
  graphDepth: number;

  setVault: (vault: VaultSnapshot | null) => void;
  setActiveFile: (path: string | null) => void;
  openFile: (path: string) => void;
  closeTab: (path: string) => void;
  setEditorContent: (content: string, dirty?: boolean) => void;
  setSaving: (saving: boolean) => void;
  setSearchQuery: (q: string) => void;
  setCommandPaletteOpen: (open: boolean) => void;
  setLeftPanel: (panel: LeftPanel) => void;
  setCenterView: (view: CenterView) => void;
  setEditorMode: (mode: EditorMode) => void;
  cycleEditorMode: () => void;
  setGraphLocal: (local: boolean) => void;
}

interface TreePayloadEntry {
  path: string;
  name: string;
  isDirectory: boolean;
  children?: TreePayloadEntry[];
}

function treeFromPayload(entries: TreePayloadEntry[]): VaultTreeNode[] {
  return entries.map((e) => ({
    path: e.path,
    name: e.name,
    isDirectory: e.isDirectory,
    children: e.children ? treeFromPayload(e.children) : [],
  }));
}

const EDITOR_MODE_CYCLE: EditorMode[] = ['source', 'split', 'preview'];

export const useAppStore = create<AppState>((set, get) => ({
  vault: null,
  activeFilePath: null,
  openTabs: [],
  editorContent: '',
  isDirty: false,
  isSaving: false,
  searchQuery: '',
  commandPaletteOpen: false,
  leftPanel: 'files',
  centerView: 'editor',
  editorMode: 'source',
  graphLocal: false,
  graphDepth: 1,

  setVault: (vault) =>
    set({
      vault,
      searchQuery: '',
    }),
  setActiveFile: (path) => set({ activeFilePath: path }),
  openFile: (path) => {
    const tabs = get().openTabs;
    set({
      activeFilePath: path,
      openTabs: tabs.includes(path) ? tabs : [...tabs, path],
      centerView: 'editor',
    });
  },
  closeTab: (path) => {
    const tabs = get().openTabs.filter((t) => t !== path);
    const active = get().activeFilePath;
    let nextActive = active;
    if (active === path) {
      const idx = get().openTabs.indexOf(path);
      nextActive = tabs[Math.min(idx, tabs.length - 1)] ?? null;
    }
    set({ openTabs: tabs, activeFilePath: nextActive });
  },
  setEditorContent: (content, dirty = true) =>
    set({ editorContent: content, isDirty: dirty }),
  setSaving: (saving) => set({ isSaving: saving }),
  setSearchQuery: (q) => set({ searchQuery: q }),
  setCommandPaletteOpen: (open) => set({ commandPaletteOpen: open }),
  setLeftPanel: (panel) => set({ leftPanel: panel }),
  setCenterView: (view) => set({ centerView: view }),
  setEditorMode: (mode) => set({ editorMode: mode }),
  cycleEditorMode: () => {
    const cur = get().editorMode;
    const i = EDITOR_MODE_CYCLE.indexOf(cur);
    set({ editorMode: EDITOR_MODE_CYCLE[(i + 1) % EDITOR_MODE_CYCLE.length] });
  },
  setGraphLocal: (local) => set({ graphLocal: local }),
}));

export function vaultFromApi(payload: {
  rootPath: string;
  name: string;
  tree: TreePayloadEntry[];
  markdownPaths: string[];
  index: VaultIndex | null;
  obsidianConfig?: ObsidianVaultConfig;
  plugins?: PluginManifest[];
  syncConfig?: SyncConfig;
  loadedPlugins?: LoadedPlugin[];
  pluginCommands?: PluginCommandDef[];
  pluginStyles?: string;
}): VaultSnapshot {
  return {
    rootPath: payload.rootPath,
    name: payload.name,
    tree: treeFromPayload(payload.tree),
    markdownPaths: payload.markdownPaths,
    index: payload.index,
    obsidianConfig: payload.obsidianConfig ?? {
      appearance: { theme: 'obsidian' },
      corePlugins: {},
      source: 'clone',
    },
    plugins: payload.plugins ?? [],
    syncConfig: payload.syncConfig ?? {
      enabled: false,
      remotePath: '',
      lastSyncAt: null,
      conflictStrategy: 'duplicate',
    },
    loadedPlugins: payload.loadedPlugins ?? [],
    pluginCommands: payload.pluginCommands ?? [],
    pluginStyles: payload.pluginStyles,
  };
}
