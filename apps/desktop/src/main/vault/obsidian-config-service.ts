import { readFile, writeFile, access, mkdir } from 'fs/promises';
import { join } from 'path';
import type { ObsidianVaultConfig, PluginManifest } from '@obsidion/core';
import { localizePluginDescription } from '@obsidion/core';

const OBSIDIAN_DIR = '.obsidian';

export class ObsidianConfigService {
  private config: ObsidianVaultConfig = {
    appearance: { theme: 'obsidian' },
    corePlugins: {},
    source: 'clone',
  };

  async load(rootPath: string): Promise<ObsidianVaultConfig> {
    const appearance = await this.readJson<Record<string, unknown>>(
      join(rootPath, OBSIDIAN_DIR, 'appearance.json'),
    );
    const corePlugins = await this.readJson<Record<string, boolean>>(
      join(rootPath, OBSIDIAN_DIR, 'core-plugins.json'),
    );

    this.config = {
      appearance: {
        theme: typeof appearance?.theme === 'string' ? appearance.theme : 'obsidian',
        baseFontSize:
          typeof appearance?.baseFontSize === 'number' ? appearance.baseFontSize : undefined,
        accentColor:
          typeof appearance?.cssTheme === 'string' ? appearance.cssTheme : undefined,
      },
      corePlugins: corePlugins ?? {},
      source: appearance || corePlugins ? 'obsidian' : 'clone',
    };
    return this.config;
  }

  get(): ObsidianVaultConfig {
    return this.config;
  }

  async readCommunityPlugins(rootPath: string): Promise<string[]> {
    const raw = await this.readJson<string[]>(
      join(rootPath, OBSIDIAN_DIR, 'community-plugins.json'),
    );
    return Array.isArray(raw) ? raw : [];
  }

  async listPlugins(rootPath: string): Promise<PluginManifest[]> {
    const pluginsDir = join(rootPath, OBSIDIAN_DIR, 'plugins');
    const community = new Set(await this.readCommunityPlugins(rootPath));
    let dirs: string[] = [];
    try {
      const { readdir } = await import('fs/promises');
      dirs = await readdir(pluginsDir);
    } catch {
      return [];
    }

    const result: PluginManifest[] = [];
    for (const id of dirs) {
      if (id.startsWith('.')) continue;
      try {
        const manifestRaw = await readFile(join(pluginsDir, id, 'manifest.json'), 'utf-8');
        const manifest = JSON.parse(manifestRaw) as Record<string, string>;
        let enabled = community.size === 0 ? true : community.has(manifest.id ?? id);
        try {
          const dataRaw = await readFile(join(pluginsDir, id, 'data.json'), 'utf-8');
          const data = JSON.parse(dataRaw) as { enabled?: boolean };
          if (data.enabled === false) enabled = false;
          if (data.enabled === true) enabled = true;
        } catch {
          /* default */
        }
        const pluginId = manifest.id ?? id;
        const pluginName = manifest.name ?? id;
        result.push({
          id: pluginId,
          name: pluginName,
          version: manifest.version ?? '?',
          minAppVersion: manifest.minAppVersion,
          description: manifest.description
            ? localizePluginDescription(pluginId, pluginName, manifest.description)
            : undefined,
          author: manifest.author,
          isEnabled: enabled,
          repo: manifest.repo,
        });
      } catch {
        /* skip invalid plugin */
      }
    }
    return result.sort((a, b) => a.name.localeCompare(b.name));
  }

  private async readJson<T>(path: string): Promise<T | null> {
    try {
      await access(path);
      const raw = await readFile(path, 'utf-8');
      return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  }
}
