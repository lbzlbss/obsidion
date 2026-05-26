import { readFile, writeFile, mkdir } from 'fs/promises';
import { join } from 'path';
import { app } from 'electron';
import {
  localizePluginDescription,
  type CommunityPluginEntry,
  type PluginSearchResult,
} from '@obsidion/core';

const CATALOG_URL =
  'https://raw.githubusercontent.com/obsidianmd/obsidian-releases/master/community-plugins.json';
const CACHE_TTL_MS = 1000 * 60 * 60 * 6; // 6h

interface CacheFile {
  cachedAt: string;
  plugins: CommunityPluginEntry[];
}

export class PluginRegistry {
  private cache: CommunityPluginEntry[] = [];
  private cachedAt: string | null = null;

  async fetchCatalog(force = false): Promise<PluginSearchResult> {
    const cachePath = this.cachePath();
    if (!force) {
      const disk = await this.readDiskCache(cachePath);
      if (disk) {
        this.cache = disk.plugins;
        this.cachedAt = disk.cachedAt;
        return {
          plugins: disk.plugins.map((p) => ({
            ...p,
            description: localizePluginDescription(p.id, p.name, p.description),
          })),
          cachedAt: disk.cachedAt,
          source: 'cache',
        };
      }
    }

    try {
      const res = await fetch(CATALOG_URL);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const raw = (await res.json()) as CommunityPluginEntry[];
      this.cache = raw.map((p) => ({
        ...p,
        description: localizePluginDescription(p.id, p.name, p.description),
      }));
      this.cachedAt = new Date().toISOString();
      await mkdir(join(app.getPath('userData'), 'plugin-cache'), { recursive: true });
      await writeFile(
        cachePath,
        JSON.stringify({ cachedAt: this.cachedAt, plugins: raw } satisfies CacheFile),
        'utf-8',
      );
      return { plugins: raw, cachedAt: this.cachedAt, source: 'remote' };
    } catch (e) {
      const disk = await this.readDiskCache(cachePath);
      if (disk) {
        return {
          plugins: disk.plugins.map((p) => ({
            ...p,
            description: localizePluginDescription(p.id, p.name, p.description),
          })),
          cachedAt: disk.cachedAt,
          source: 'offline',
        };
      }
      throw e;
    }
  }

  search(query: string, limit = 50): CommunityPluginEntry[] {
    const q = query.trim().toLowerCase();
    if (!q) return this.cache.slice(0, limit);
    return this.cache
      .filter(
        (p) =>
          p.id.toLowerCase().includes(q) ||
          p.name.toLowerCase().includes(q) ||
          p.description?.toLowerCase().includes(q) ||
          p.author?.toLowerCase().includes(q),
      )
      .slice(0, limit);
  }

  getById(id: string): CommunityPluginEntry | undefined {
    return this.cache.find((p) => p.id === id);
  }

  private cachePath(): string {
    return join(app.getPath('userData'), 'plugin-cache', 'community-plugins.json');
  }

  private async readDiskCache(path: string): Promise<CacheFile | null> {
    try {
      const raw = await readFile(path, 'utf-8');
      const data = JSON.parse(raw) as CacheFile;
      const age = Date.now() - new Date(data.cachedAt).getTime();
      if (age > CACHE_TTL_MS) return null;
      return data;
    } catch {
      return null;
    }
  }
}
