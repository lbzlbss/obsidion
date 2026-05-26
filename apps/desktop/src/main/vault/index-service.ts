import { readFile } from 'fs/promises';
import { join } from 'path';
import {
  buildGraphData,
  buildIndexFromSources,
  upsertSource,
  removeSource,
  allMarkdownPaths,
  type VaultIndex,
  type GraphData,
} from '@obsidion/core';

export class IndexService {
  private index: VaultIndex | null = null;
  private readonly sources = new Map<string, string>();

  getIndex(): VaultIndex | null {
    return this.index;
  }

  getMarkdownPaths(): string[] {
    return allMarkdownPaths(this.sources);
  }

  async rebuild(rootPath: string, markdownPaths: string[]): Promise<VaultIndex> {
    this.sources.clear();
    const reads = markdownPaths.map(async (rel) => {
      try {
        const content = await readFile(join(rootPath, rel), 'utf-8');
        upsertSource(this.sources, rel, content);
      } catch {
        /* skip */
      }
    });
    await Promise.all(reads);
    this.reindexFromMemory();
    return this.index!;
  }

  updateFile(path: string, content: string): VaultIndex {
    upsertSource(this.sources, path, content);
    this.reindexFromMemory();
    return this.index!;
  }

  removeFile(path: string): VaultIndex {
    removeSource(this.sources, path);
    this.reindexFromMemory();
    return this.index!;
  }

  private reindexFromMemory(): void {
    this.index = buildIndexFromSources(this.sources);
  }

  clear(): void {
    this.index = null;
    this.sources.clear();
  }

  getBacklinks(path: string): { linked: string[]; unlinked: string[] } {
    if (!this.index) return { linked: [], unlinked: [] };
    return {
      linked: this.index.backlinks[path] ?? [],
      unlinked: this.index.unlinkedMentions[path] ?? [],
    };
  }

  getGraph(options?: {
    centerPath?: string;
    depth?: number;
    local?: boolean;
  }): GraphData | null {
    if (!this.index) return null;
    const isLocal = Boolean(options?.local && options.centerPath);
    return buildGraphData(this.index, {
      centerPath: isLocal ? options!.centerPath : undefined,
      depth: isLocal ? (options?.depth ?? 1) : 1,
      includeUnresolved: false,
    });
  }
}
