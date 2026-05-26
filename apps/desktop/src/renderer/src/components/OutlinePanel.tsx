import { useMemo } from 'react';
import { useAppStore } from '../store/app-store';
import styles from './Panel.module.css';

const HEADING_RE = /^(#{1,6})\s+(.+)$/gm;

export function OutlinePanel(): React.ReactElement {
  const editorContent = useAppStore((s) => s.editorContent);
  const activeFilePath = useAppStore((s) => s.activeFilePath);

  const headings = useMemo(() => {
    const list: { level: number; text: string }[] = [];
    let m: RegExpExecArray | null;
    HEADING_RE.lastIndex = 0;
    while ((m = HEADING_RE.exec(editorContent)) !== null) {
      list.push({ level: m[1].length, text: m[2].trim() });
    }
    return list;
  }, [editorContent]);

  if (!activeFilePath) return <></>;

  return (
    <section className={styles.panel}>
      <h3 className={styles.title}>大纲</h3>
      {headings.length === 0 ? (
        <p className={styles.empty}>无标题</p>
      ) : (
        <ul className={styles.list}>
          {headings.map((h, i) => (
            <li
              key={`${i}-${h.text}`}
              className={styles.outlineItem}
              style={{ paddingLeft: 8 + (h.level - 1) * 10 }}
            >
              {h.text}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
