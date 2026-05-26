import { readFile, readdir } from 'fs/promises';
import { join } from 'path';
import vm from 'node:vm';
import { createObsidianShim, type LoadedPlugin, type PluginCommandDef } from '@obsidion/core';

interface CommandHandler {
  pluginId: string;
  name: string;
  fn: () => unknown;
}

const APP_VERSION = '1.5.0';

export class PluginHost {
  private readonly commands = new Map<string, CommandHandler>();
  private loaded: LoadedPlugin[] = [];
  private styleBlocks: string[] = [];

  getPlugins(): LoadedPlugin[] {
    return this.loaded;
  }

  getCommands(): PluginCommandDef[] {
    return [...this.commands.entries()].map(([id, h]) => ({ id, name: h.name }));
  }

  getPluginStyles(): string {
    return this.styleBlocks.join('\n');
  }

  async loadVaultPlugins(vaultRoot: string): Promise<LoadedPlugin[]> {
    this.unloadAll();
    const pluginsDir = join(vaultRoot, '.obsidian', 'plugins');
    const enabledIds = await this.readCommunityPlugins(vaultRoot);
    let dirs: string[] = [];
    try {
      dirs = await readdir(pluginsDir);
    } catch {
      this.loaded = [];
      return [];
    }

    this.styleBlocks = [];

    for (const id of dirs) {
      if (id.startsWith('.')) continue;
      try {
        await this.loadPlugin(vaultRoot, id, enabledIds);
      } catch (err) {
        console.error(`Plugin ${id} failed to load:`, err);
        this.loaded.push({
          id,
          name: id,
          version: '?',
          commands: [],
          enabled: false,
          loadError: err instanceof Error ? err.message : String(err),
        });
      }
    }

    return this.loaded;
  }

  private async readCommunityPlugins(vaultRoot: string): Promise<Set<string>> {
    try {
      const raw = await readFile(join(vaultRoot, '.obsidian', 'community-plugins.json'), 'utf-8');
      const list = JSON.parse(raw) as string[];
      return new Set(Array.isArray(list) ? list : []);
    } catch {
      return new Set();
    }
  }

  private async loadPlugin(
    vaultRoot: string,
    pluginId: string,
    communityEnabled: Set<string>,
  ): Promise<void> {
    const base = join(vaultRoot, '.obsidian', 'plugins', pluginId);
    const manifestRaw = await readFile(join(base, 'manifest.json'), 'utf-8');
    const manifest = JSON.parse(manifestRaw) as {
      id: string;
      name: string;
      version: string;
      minAppVersion?: string;
    };

    let enabled = communityEnabled.size === 0 ? true : communityEnabled.has(manifest.id ?? pluginId);
    try {
      const dataRaw = await readFile(join(base, 'data.json'), 'utf-8');
      const data = JSON.parse(dataRaw) as { enabled?: boolean };
      if (data.enabled === false) enabled = false;
      if (data.enabled === true) enabled = true;
    } catch {
      /* default from community list */
    }

    if (manifest.minAppVersion && !versionGte(APP_VERSION, manifest.minAppVersion)) {
      this.loaded.push({
        id: manifest.id ?? pluginId,
        name: manifest.name ?? pluginId,
        version: manifest.version ?? '?',
        commands: [],
        enabled: false,
        loadError: `需要 Obsidian ${manifest.minAppVersion} 或更高版本`,
      });
      return;
    }

    if (!enabled) {
      this.loaded.push({
        id: manifest.id ?? pluginId,
        name: manifest.name ?? pluginId,
        version: manifest.version ?? '?',
        commands: [],
        enabled: false,
      });
      return;
    }

    try {
      const css = await readFile(join(base, 'styles.css'), 'utf-8');
      this.styleBlocks.push(`/* plugin: ${manifest.id} */\n${css}`);
    } catch {
      /* no styles */
    }

    const mainPath = join(base, 'main.js');
    const code = await readFile(mainPath, 'utf-8');
    const pluginCommands: PluginCommandDef[] = [];
    const commandFns = new Map<string, () => unknown>();

    const registerCommand = (def: { id: string; name: string; callback: () => void }) => {
      const cmdId = `${manifest.id}:${def.id}`;
      pluginCommands.push({ id: cmdId, name: def.name });
      commandFns.set(cmdId, def.callback);
    };

    const obsidian = createObsidianShim({
      pluginId: manifest.id,
      registerCommand,
      log: (...args: unknown[]) => console.log(`[${manifest.id}]`, ...args),
    });

    const sandbox: Record<string, unknown> = {
      module: { exports: {} },
      exports: {},
      console,
      api: {
        registerCommand,
        log: (...args: unknown[]) => console.log(`[${manifest.id}]`, ...args),
      },
      require: (id: string) => {
        if (id === 'obsidian') return obsidian;
        throw new Error(`插件无法 require('${id}')，仅支持 obsidian`);
      },
    };

    const wrapped = wrapPluginCode(code);
    vm.runInNewContext(
      `(function(exports, module, require) { ${wrapped} })(module.exports, module, require);`,
      sandbox,
      { filename: mainPath, timeout: 3000 },
    );

    for (const [cmdId, fn] of commandFns) {
      const name = pluginCommands.find((c) => c.id === cmdId)!.name;
      this.commands.set(cmdId, { pluginId: manifest.id, name, fn });
    }

    this.loaded.push({
      id: manifest.id ?? pluginId,
      name: manifest.name ?? pluginId,
      version: manifest.version ?? '?',
      commands: pluginCommands,
      enabled: true,
    });
  }

  runCommand(commandId: string): { ok: boolean; message?: string } {
    const handler = this.commands.get(commandId);
    if (!handler) return { ok: false, message: '命令不存在' };
    try {
      const result = handler.fn();
      return { ok: true, message: result != null ? String(result) : undefined };
    } catch (e) {
      return { ok: false, message: e instanceof Error ? e.message : String(e) };
    }
  }

  unloadAll(): void {
    this.commands.clear();
    this.loaded = [];
    this.styleBlocks = [];
  }
}

function wrapPluginCode(code: string): string {
  if (code.includes('module.exports') || code.includes('export default')) {
    return `
      const PluginClass = module.exports.default || module.exports;
      if (typeof PluginClass === 'function') {
        const inst = new PluginClass();
        if (inst.onload) {
          const r = inst.onload();
          if (r && typeof r.then === 'function') { /* async onload */ }
        }
      }
    `;
  }
  return code;
}

function versionGte(current: string, min: string): boolean {
  const parse = (v: string) => v.split('.').map((n) => parseInt(n, 10) || 0);
  const a = parse(current);
  const b = parse(min);
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    if ((a[i] ?? 0) > (b[i] ?? 0)) return true;
    if ((a[i] ?? 0) < (b[i] ?? 0)) return false;
  }
  return true;
}
