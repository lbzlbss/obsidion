import { useMemo, useState } from 'react';
import { useAppStore } from '../store/app-store';
import type { VaultTreeNode } from '@obsidion/core';
import { createAndOpenNote } from '../lib/vault-client';
import styles from './FileExplorer.module.css';

const NOTE_EXT = /\.(md|markdown)$/i;

type ViewMode = 'tree' | 'flat';

export function FileExplorer(): React.ReactElement {
  const tree = useAppStore((s) => s.vault?.tree ?? []);
  const markdownPaths = useAppStore((s) => s.vault?.markdownPaths ?? []);
  const activeFilePath = useAppStore((s) => s.activeFilePath);
  const searchQuery = useAppStore((s) => s.searchQuery);
  const openFile = useAppStore((s) => s.openFile);
  const [viewMode, setViewMode] = useState<ViewMode>('flat');

  const filteredPaths = useMemo(() => {
    const sorted = [...markdownPaths].sort((a, b) =>
      a.localeCompare(b, undefined, { sensitivity: 'base' }),
    );
    const q = searchQuery.trim().toLowerCase();
    if (!q) return sorted;
    return sorted.filter(
      (p) => p.toLowerCase().includes(q) || displayName(p).toLowerCase().includes(q),
    );
  }, [markdownPaths, searchQuery]);

  const filteredTree = useMemo(() => {
    if (!searchQuery.trim()) return tree;
    const q = searchQuery.toLowerCase();
    return filterTree(tree, q);
  }, [tree, searchQuery]);

  const treeNoteCount = useMemo(() => countNotesInTree(tree), [tree]);

  return (
    <div className={styles.root}>
      <div className={styles.toolbar}>
        <span className={styles.label}>文件</span>
        <span className={styles.count}>{markdownPaths.length} 笔记</span>
        <button
          type="button"
          className={styles.iconBtn}
          title="新建笔记"
          onClick={() => void createAndOpenNote()}
        >
          +
        </button>
      </div>

      <div className={styles.modeBar}>
        <button
          type="button"
          className={`${styles.modeBtn} ${viewMode === 'flat' ? styles.modeActive : ''}`}
          onClick={() => setViewMode('flat')}
        >
          列表
        </button>
        <button
          type="button"
          className={`${styles.modeBtn} ${viewMode === 'tree' ? styles.modeActive : ''}`}
          onClick={() => setViewMode('tree')}
        >
          目录
        </button>
      </div>

      {markdownPaths.length === 0 && tree.length > 0 && (
        <p className={styles.warn}>
          未扫描到 .md 笔记。请确认打开的是库根目录（含笔记的文件夹），而非上一级容器目录。
        </p>
      )}

      {treeNoteCount === 0 && markdownPaths.length > 0 && viewMode === 'tree' && (
        <p className={styles.warn}>
          目录树未包含笔记节点，请切换到「列表」视图查看（已用索引路径修复显示）。
        </p>
      )}

      <div className={styles.tree}>
        {viewMode === 'flat' ? (
          filteredPaths.length === 0 ? (
            <p className={styles.empty}>无匹配笔记</p>
          ) : (
            filteredPaths.map((path) => (
              <button
                key={path}
                type="button"
                className={`${styles.file} ${activeFilePath === path ? styles.active : ''}`}
                style={{ paddingLeft: 12 }}
                onClick={() => openFile(path)}
                title={path}
              >
                <span className={styles.fileName}>{displayName(path)}</span>
                {path.includes('/') && <span className={styles.filePath}>{path}</span>}
              </button>
            ))
          )
        ) : filteredTree.length === 0 ? (
          <p className={styles.empty}>无匹配文件</p>
        ) : (
          filteredTree.map((node) => (
            <TreeNode
              key={node.path}
              node={node}
              depth={0}
              activePath={activeFilePath}
              onOpen={openFile}
            />
          ))
        )}
      </div>
    </div>
  );
}

function displayName(path: string): string {
  const base = path.split('/').pop() ?? path;
  return base.replace(/\.(md|markdown)$/i, '');
}

function filterTree(nodes: VaultTreeNode[], q: string): VaultTreeNode[] {
  const result: VaultTreeNode[] = [];
  for (const node of nodes) {
    if (node.isDirectory) {
      const children = filterTree(node.children ?? [], q);
      const nameMatch = node.name.toLowerCase().includes(q) || node.path.toLowerCase().includes(q);
      if (children.length > 0 || nameMatch) {
        result.push({ ...node, children });
      }
    } else if (NOTE_EXT.test(node.name)) {
      if (node.name.toLowerCase().includes(q) || node.path.toLowerCase().includes(q)) {
        result.push(node);
      }
    }
  }
  return result;
}

function countNotesInTree(nodes: VaultTreeNode[]): number {
  let n = 0;
  for (const node of nodes) {
    if (node.isDirectory) n += countNotesInTree(node.children ?? []);
    else if (NOTE_EXT.test(node.name)) n++;
  }
  return n;
}

function countNotesInSubtree(node: VaultTreeNode): number {
  if (!node.isDirectory) return NOTE_EXT.test(node.name) ? 1 : 0;
  return (node.children ?? []).reduce((sum, c) => sum + countNotesInSubtree(c), 0);
}

function TreeNode({
  node,
  depth,
  activePath,
  onOpen,
}: {
  node: VaultTreeNode;
  depth: number;
  activePath: string | null;
  onOpen: (path: string) => void;
}): React.ReactElement {
  const [expanded, setExpanded] = useState(depth < 2);
  const children = node.children ?? [];

  if (node.isDirectory) {
    const noteCount = countNotesInSubtree(node);
    return (
      <div>
        <button
          type="button"
          className={styles.folder}
          style={{ paddingLeft: 8 + depth * 12 }}
          onClick={() => setExpanded((e) => !e)}
        >
          <span className={styles.chevron}>{expanded ? '▾' : '▸'}</span>
          {node.name}
          {noteCount > 0 && <span className={styles.badge}>{noteCount}</span>}
        </button>
        {expanded &&
          children.map((child) => (
            <TreeNode
              key={child.path}
              node={child}
              depth={depth + 1}
              activePath={activePath}
              onOpen={onOpen}
            />
          ))}
      </div>
    );
  }

  if (!NOTE_EXT.test(node.name)) return <></>;

  return (
    <button
      type="button"
      className={`${styles.file} ${activePath === node.path ? styles.active : ''}`}
      style={{ paddingLeft: 24 + depth * 12 }}
      onClick={() => onOpen(node.path)}
      title={node.path}
    >
      {displayName(node.name)}
    </button>
  );
}
