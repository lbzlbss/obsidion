import { useMemo } from 'react';
import { useAppStore } from '../store/app-store';
import styles from './Panel.module.css';

export function TagsPanel(): React.ReactElement {
  const index = useAppStore((s) => s.vault?.index);
  const activeFilePath = useAppStore((s) => s.activeFilePath);
  const openFile = useAppStore((s) => s.openFile);

  const tags = useMemo(() => {
    if (!index) return [];
    return Object.entries(index.tagIndex).sort((a, b) => a[0].localeCompare(b[0]));
  }, [index]);

  const activeTags = activeFilePath ? (index?.notes[activeFilePath]?.tags ?? []) : [];

  return (
    <section className={styles.panel}>
      <h3 className={styles.title}>当前标签</h3>
      {activeTags.length === 0 ? (
        <p className={styles.empty}>无</p>
      ) : (
        <div className={styles.tagRow}>
          {activeTags.map((t) => (
            <span key={t} className={styles.tag}>
              #{t}
            </span>
          ))}
        </div>
      )}

      <h3 className={styles.title}>全库标签</h3>
      {tags.length === 0 ? (
        <p className={styles.empty}>无标签</p>
      ) : (
        <ul className={styles.list}>
          {tags.map(([tag, paths]) => (
            <li key={tag} className={styles.tagListItem}>
              <span className={styles.tag}>#{tag}</span>
              <span className={styles.tagCount}>{paths.length}</span>
              <ul className={styles.nested}>
                {paths.slice(0, 5).map((p) => (
                  <li key={p}>
                    <button type="button" className={styles.link} onClick={() => openFile(p)}>
                      {p.replace(/\.md$/i, '')}
                    </button>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
