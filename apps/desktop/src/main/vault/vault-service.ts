import { readdir, readFile, writeFile, mkdir, stat } from 'fs/promises';
import { join, relative, sep, dirname } from 'path';
import chokidar, { type FSWatcher } from 'chokidar';
import type {
  VaultEntry,
  VaultIndex,
  GraphData,
  ObsidianVaultConfig,
  PluginManifest,
  SyncConfig,
  PluginCommandDef,
  LoadedPlugin,
} from '@obsidion/core';
import { IndexService } from './index-service';
import { SettingsService } from './settings-service';
import { RecoveryService, type RecoveryEntry } from './recovery-service';
import { ObsidianConfigService } from './obsidian-config-service';

const SKIP_DIRS = new Set(['.git', 'node_modules', '.trash']);
const HIDDEN_SKIP = new Set(['.obsidian', '.obsidion']);

export interface VaultState {
  rootPath: string;
  name: string;
  tree: VaultEntry[];
  markdownPaths: string[];
  index: VaultIndex | null;
  obsidianConfig: ObsidianVaultConfig;
  plugins: PluginManifest[];
  syncConfig: SyncConfig;
  loadedPlugins: LoadedPlugin[];
  pluginCommands: PluginCommandDef[];
  pluginStyles?: string;
}

type VaultListener = (state: VaultState | null) => void;

export class VaultService {
  private rootPath: string | null = null;
  private watcher: FSWatcher | null = null;
  private state: VaultState | null = null;
  private listeners = new Set<VaultListener>();
  private readonly indexService = new IndexService();
  private readonly settingsService = new SettingsService();
  private readonly recoveryService = new RecoveryService();
  private readonly obsidianConfigService = new ObsidianConfigService();
  private treeDebounce: ReturnType<typeof setTimeout> | null = null;
  syncConfig: SyncConfig | null = null;
  loadedPlugins: LoadedPlugin[] = [];
  pluginCommands: PluginCommandDef[] = [];

  onChange(cb: VaultListener): () => void {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  private emit(): void {
    for (const cb of this.listeners) cb(this.state);
  }

  getState(): VaultState | null {
    return this.state;
  }

  async reloadSettings(rootPath: string): Promise<void> {
    await this.settingsService.load(rootPath);
  }

  async openVault(rootPath: string): Promise<VaultState> {
    await this.closeWatcher();
    this.rootPath = rootPath;
    await this.reloadSettings(rootPath);
    const obsidianConfig = await this.obsidianConfigService.load(rootPath);
    const plugins = await this.obsidianConfigService.listPlugins(rootPath);
    const tree = await this.scanTree();
    const markdownPaths = collectMarkdownPaths(tree);
    const index = await this.indexService.rebuild(rootPath, markdownPaths);
    const name = rootPath.split(sep).pop() ?? '库';
    this.state = {
      rootPath,
      name,
      tree,
      markdownPaths,
      index,
      obsidianConfig,
      plugins,
      syncConfig: this.syncConfig ?? {
        enabled: false,
        remotePath: '',
        lastSyncAt: null,
        conflictStrategy: 'duplicate',
      },
      loadedPlugins: this.loadedPlugins,
      pluginCommands: this.pluginCommands,
    };

    this.watcher = chokidar.watch(rootPath, {
      ignored: (path) => {
        const parts = path.split(sep);
        return parts.some((p) => SKIP_DIRS.has(p) || HIDDEN_SKIP.has(p));
      },
      ignoreInitial: true,
      awaitWriteFinish: { stabilityThreshold: 300, pollInterval: 100 },
    });
    this.watcher.on('all', (event, filePath) => {
      void this.handleFsEvent(event, filePath);
    });
    this.emit();
    return this.state;
  }

  private async handleFsEvent(event: string, absPath: string): Promise<void> {
    if (!this.rootPath || !this.state) return;
    const rel = relative(this.rootPath, absPath).split(sep).join('/');
    if (!rel || rel.startsWith('..')) return;

    const isMd = /\.md$/i.test(rel);

    if ((event === 'add' || event === 'change') && isMd) {
      try {
        const content = await readFile(absPath, 'utf-8');
        const index = this.indexService.updateFile(rel, content);
        if (event === 'add') {
          this.scheduleTreeRefresh();
        } else {
          this.patchState({ index, markdownPaths: this.indexService.getMarkdownPaths() });
        }
      } catch {
        /* ignore */
      }
      return;
    }

    if (event === 'unlink' && isMd) {
      const index = this.indexService.removeFile(rel);
      this.scheduleTreeRefresh();
      this.patchState({ index, markdownPaths: this.indexService.getMarkdownPaths() });
      return;
    }

    if (event === 'add' || event === 'unlink' || event === 'addDir' || event === 'unlinkDir') {
      this.scheduleTreeRefresh();
    }
  }

  private patchState(partial: Partial<VaultState>): void {
    if (!this.state) return;
    this.state = { ...this.state, ...partial };
    this.emit();
  }

  private scheduleTreeRefresh(): void {
    if (this.treeDebounce) clearTimeout(this.treeDebounce);
    this.treeDebounce = setTimeout(() => {
      void this.refreshTree();
    }, 500);
  }

  private async refreshTree(): Promise<void> {
    if (!this.rootPath || !this.state) return;
    const tree = await this.scanTree();
    const markdownPaths = collectMarkdownPaths(tree);
    const index = await this.indexService.rebuild(this.rootPath, markdownPaths);
    this.state = { ...this.state, tree, markdownPaths, index };
    this.emit();
  }

  patchM4(partial: {
    syncConfig?: SyncConfig;
    loadedPlugins?: LoadedPlugin[];
    pluginCommands?: PluginCommandDef[];
    plugins?: PluginManifest[];
    pluginStyles?: string;
  }): void {
    if (partial.syncConfig) this.syncConfig = partial.syncConfig;
    if (partial.loadedPlugins) this.loadedPlugins = partial.loadedPlugins;
    if (partial.pluginCommands) this.pluginCommands = partial.pluginCommands;
    if (this.state) {
      this.state = {
        ...this.state,
        syncConfig: this.syncConfig ?? this.state.syncConfig,
        loadedPlugins: this.loadedPlugins,
        pluginCommands: this.pluginCommands,
        ...(partial.plugins ? { plugins: partial.plugins } : {}),
        ...(partial.pluginStyles !== undefined ? { pluginStyles: partial.pluginStyles } : {}),
      };
      this.emit();
    }
  }

  close(): void {
    void this.closeWatcher();
    if (this.treeDebounce) clearTimeout(this.treeDebounce);
    this.rootPath = null;
    this.state = null;
    this.syncConfig = null;
    this.loadedPlugins = [];
    this.pluginCommands = [];
    this.indexService.clear();
    this.emit();
  }

  private async closeWatcher(): Promise<void> {
    if (this.watcher) {
      await this.watcher.close();
      this.watcher = null;
    }
  }

  private async scanTree(): Promise<VaultEntry[]> {
    return this.readDirRecursive(this.rootPath!, this.rootPath!);
  }

  private async readDirRecursive(absPath: string, root: string): Promise<VaultEntry[]> {
    let entries;
    try {
      entries = await readdir(absPath, { withFileTypes: true });
    } catch {
      return [];
    }
    const result: VaultEntry[] = [];

    for (const ent of entries) {
      if (ent.name.startsWith('.') && !ent.name.startsWith('..')) continue;
      if (SKIP_DIRS.has(ent.name) || HIDDEN_SKIP.has(ent.name)) continue;

      const full = join(absPath, ent.name);
      const rel = relative(root, full).split(sep).join('/');

      let info;
      try {
        info = await stat(full);
      } catch {
        continue;
      }

      if (info.isDirectory()) {
        const children = await this.readDirRecursive(full, root);
        result.push({ path: rel, name: ent.name, isDirectory: true, children });
      } else if (info.isFile()) {
        result.push({ path: rel, name: ent.name, isDirectory: false });
      }
    }

    return result.sort((a, b) => {
      if (a.isDirectory !== b.isDirectory) return a.isDirectory ? -1 : 1;
      return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
    });
  }

  async readFile(relativePath: string): Promise<string> {
    if (!this.rootPath) throw new Error('No vault open');
    const abs = join(this.rootPath, relativePath);
    const info = await stat(abs);
    if (!info.isFile()) throw new Error('Not a file');
    return readFile(abs, 'utf-8');
  }

  async writeFile(relativePath: string, content: string): Promise<void> {
    if (!this.rootPath || !this.state) throw new Error('No vault open');
    const abs = join(this.rootPath, relativePath);
    try {
      const prev = await readFile(abs, 'utf-8');
      if (prev !== content) {
        await this.recoveryService.snapshot(this.rootPath, relativePath, prev);
      }
    } catch {
      /* new file */
    }
    await writeFile(abs, content, 'utf-8');
    const index = this.indexService.updateFile(relativePath, content);
    this.patchState({
      index,
      markdownPaths: this.indexService.getMarkdownPaths(),
    });
  }

  async createNote(folderPath?: string, content?: string): Promise<string> {
    if (!this.rootPath) throw new Error('No vault open');
    const base = folderPath ? join(this.rootPath, folderPath) : this.rootPath;
    await mkdir(base, { recursive: true });
    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    let name = `Untitled ${stamp}.md`;
    let rel = folderPath ? join(folderPath, name).split(sep).join('/') : name;
    let abs = join(base, name);
    let n = 1;
    while (true) {
      try {
        await stat(abs);
        name = `Untitled ${stamp} ${n}.md`;
        rel = folderPath ? join(folderPath, name).split(sep).join('/') : name;
        abs = join(base, name);
        n++;
      } catch {
        break;
      }
    }
    const initial = content ?? `---\ncreated: ${new Date().toISOString()}\n---\n\n`;
    await writeFile(abs, initial, 'utf-8');
    const index = this.indexService.updateFile(rel, initial);
    this.scheduleTreeRefresh();
    this.patchState({ index, markdownPaths: this.indexService.getMarkdownPaths() });
    return rel;
  }

  async createDailyNote(): Promise<string> {
    if (!this.rootPath) throw new Error('No vault open');
    const rel = this.settingsService.dailyNotePath();
    const abs = join(this.rootPath, rel);
    try {
      await stat(abs);
      return rel;
    } catch {
      /* create */
    }
    await mkdir(dirname(abs), { recursive: true });
    const body = this.settingsService.applyTemplate(
      `---\ndate: {{date}}\n---\n\n# {{date}}\n\n`,
    );
    await writeFile(abs, body, 'utf-8');
    const index = this.indexService.updateFile(rel, body);
    this.scheduleTreeRefresh();
    this.patchState({ index, markdownPaths: this.indexService.getMarkdownPaths() });
    return rel;
  }

  async listTemplates(): Promise<string[]> {
    if (!this.rootPath) throw new Error('No vault open');
    const folder = this.settingsService.get().templates.folder;
    const abs = join(this.rootPath, folder);
    try {
      const entries = await readdir(abs, { withFileTypes: true });
      return entries.filter((e) => e.isFile() && /\.md$/i.test(e.name)).map((e) => e.name);
    } catch {
      return [];
    }
  }

  async readTemplate(name: string): Promise<string> {
    if (!this.rootPath) throw new Error('No vault open');
    const folder = this.settingsService.get().templates.folder;
    const raw = await readFile(join(this.rootPath, folder, name), 'utf-8');
    return this.settingsService.applyTemplate(raw);
  }

  getBacklinks(path: string): { linked: string[]; unlinked: string[] } {
    return this.indexService.getBacklinks(path);
  }

  getGraph(options?: { centerPath?: string; depth?: number; local?: boolean }): GraphData | null {
    return this.indexService.getGraph(options);
  }

  async listRecovery(relativePath: string): Promise<RecoveryEntry[]> {
    if (!this.rootPath) return [];
    return this.recoveryService.list(this.rootPath, relativePath);
  }

  async restoreRecovery(relativePath: string, snapshotId: string): Promise<string> {
    if (!this.rootPath) throw new Error('No vault open');
    const content = await this.recoveryService.restore(this.rootPath, relativePath, snapshotId);
    await this.writeFile(relativePath, content);
    return content;
  }

  async listPlugins(): Promise<PluginManifest[]> {
    if (!this.rootPath) return [];
    return this.obsidianConfigService.listPlugins(this.rootPath);
  }
}

function collectMarkdownPaths(entries: VaultEntry[]): string[] {
  const out: string[] = [];
  const walk = (list: VaultEntry[]) => {
    for (const e of list) {
      if (e.isDirectory && e.children) walk(e.children);
      else if (/\.md$/i.test(e.name)) out.push(e.path);
    }
  };
  walk(entries);
  return out;
}
