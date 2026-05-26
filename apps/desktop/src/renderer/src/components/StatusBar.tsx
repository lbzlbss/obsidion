import { useMemo } from 'react';
import { useAppStore } from '../store/app-store';
import styles from './StatusBar.module.css';

export function StatusBar(): React.ReactElement {
  const activeFilePath = useAppStore((s) => s.activeFilePath);
  const editorContent = useAppStore((s) => s.editorContent);
  const isDirty = useAppStore((s) => s.isDirty);
  const isSaving = useAppStore((s) => s.isSaving);

  const words = useMemo(() => {
    const text = editorContent.trim();
    if (!text) return 0;
    return text.split(/\s+/).filter(Boolean).length;
  }, [editorContent]);

  return (
    <footer className={styles.root}>
      <span>{activeFilePath ?? '—'}</span>
      <span className={styles.right}>
        {isSaving ? '保存中…' : isDirty ? '未保存' : '已保存'}
        <span className={styles.sep}>·</span>
        {words} 词
        <span className={styles.sep}>·</span>
        Ctrl+P 命令面板
      </span>
    </footer>
  );
}
