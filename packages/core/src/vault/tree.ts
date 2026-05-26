import type { VaultEntry, VaultTreeNode } from './types.js';

const MARKDOWN_EXT = /\.md$/i;
const SKIP_DIRS = new Set(['.git', '.obsidian', 'node_modules']);

export function buildVaultTree(entries: VaultEntry[]): VaultTreeNode[] {
  const roots = entries.filter((e) => !e.path.includes('/') && !e.path.includes('\\'));
  return sortNodes(roots.map(toTreeNode));
}

function toTreeNode(entry: VaultEntry): VaultTreeNode {
  return {
    path: entry.path,
    name: entry.name,
    isDirectory: entry.isDirectory,
    children: entry.children ? sortNodes(entry.children.map(toTreeNode)) : [],
  };
}

function sortNodes(nodes: VaultTreeNode[]): VaultTreeNode[] {
  return [...nodes].sort((a, b) => {
    if (a.isDirectory !== b.isDirectory) return a.isDirectory ? -1 : 1;
    return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
  });
}

export function flattenMarkdownFiles(nodes: VaultTreeNode[]): string[] {
  const result: string[] = [];
  const walk = (list: VaultTreeNode[]) => {
    for (const node of list) {
      if (node.isDirectory) {
        if (!SKIP_DIRS.has(node.name)) walk(node.children);
      } else if (MARKDOWN_EXT.test(node.name)) {
        result.push(node.path);
      }
    }
  };
  walk(nodes);
  return result;
}
