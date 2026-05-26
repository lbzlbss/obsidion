import { useEffect, useState } from 'react';
import { parseWikiLinks, resolveWikiLinkTarget } from '@obsidion/core';
import { useAppStore } from '../store/app-store';
import styles from './Panel.module.css';

export function BacklinksPanel(): React.ReactElement {
  const vault = useAppStore((s) => s.vault);
  const activeFilePath = useAppStore((s) => s.activeFilePath);
  const editorContent = useAppStore((s) => s.editorContent);
  const openFile = useAppStore((s) => s.openFile);

  const [linked, setLinked] = useState<string[]>([]);
  const [unlinked, setUnlinked] = useState<string[]>([]);

  const outgoing =
    vault && activeFilePath
      ? [
          ...new Set(
            parseWikiLinks(editorContent)
              .map((l) => resolveWikiLinkTarget(l.target, vault.markdownPaths))
              .filter((p): p is string => p !== null),
          ),
        ]
      : [];

  useEffect(() => {
    if (!activeFilePath) {
      setLinked([]);
      setUnlinked([]);
      return;
    }
    void window.vaultApi.getBacklinks(activeFilePath).then((r) => {
      setLinked(r.linked);
      setUnlinked(r.unlinked);
    });
  }, [activeFilePath, vault?.index, editorContent]);

  if (!activeFilePath) {
    return (
      <section className={styles.panel}>
        <p className={styles.empty}>未打开笔记</p>
      </section>
    );
  }

  return (
    <section className={styles.panel}>
      <h3 className={styles.title}>出链</h3>
      {outgoing.length === 0 ? (
        <p className={styles.empty}>无</p>
      ) : (
        <ul className={styles.list}>
          {outgoing.map((path) => (
            <li key={path}>
              <button type="button" className={styles.link} onClick={() => openFile(path)}>
                {path.replace(/\.md$/i, '')}
              </button>
            </li>
          ))}
        </ul>
      )}

      <h3 className={styles.title}>反链</h3>
      {linked.length === 0 ? (
        <p className={styles.empty}>无</p>
      ) : (
        <ul className={styles.list}>
          {linked.map((path) => (
            <li key={path}>
              <button type="button" className={styles.link} onClick={() => openFile(path)}>
                {path.replace(/\.md$/i, '')}
              </button>
            </li>
          ))}
        </ul>
      )}

      <h3 className={styles.title}>未链接提及</h3>
      {unlinked.length === 0 ? (
        <p className={styles.empty}>无</p>
      ) : (
        <ul className={styles.list}>
          {unlinked.map((path) => (
            <li key={path}>
              <button type="button" className={styles.linkMuted} onClick={() => openFile(path)}>
                {path.replace(/\.md$/i, '')}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
