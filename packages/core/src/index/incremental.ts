import { buildVaultIndex } from './build-index.js';
import type { NoteSource } from './build-index.js';
import type { VaultIndex } from './types.js';

/** Rebuild index from in-memory sources (no disk I/O). */
export function buildIndexFromSources(sources: Map<string, string>): VaultIndex {
  const list: NoteSource[] = [];
  for (const [path, content] of sources) {
    list.push({ path, content });
  }
  return buildVaultIndex(list);
}

export function upsertSource(
  sources: Map<string, string>,
  path: string,
  content: string,
): void {
  sources.set(path.replace(/\\/g, '/'), content);
}

export function removeSource(sources: Map<string, string>, path: string): void {
  sources.delete(path.replace(/\\/g, '/'));
}

export function allMarkdownPaths(sources: Map<string, string>): string[] {
  return [...sources.keys()].filter((p) => /\.md$/i.test(p));
}
