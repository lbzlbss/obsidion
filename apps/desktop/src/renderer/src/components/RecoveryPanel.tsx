import { useEffect, useState } from 'react';
import { useAppStore } from '../store/app-store';
import { restoreSnapshot } from '../lib/vault-client';
import styles from './Panel.module.css';

interface Entry {
  id: string;
  path: string;
  savedAt: string;
  size: number;
}

export function RecoveryPanel(): React.ReactElement {
  const activeFilePath = useAppStore((s) => s.activeFilePath);
  const [entries, setEntries] = useState<Entry[]>([]);

  useEffect(() => {
    if (!activeFilePath) {
      setEntries([]);
      return;
    }
    void window.vaultApi.listRecovery(activeFilePath).then(setEntries);
  }, [activeFilePath]);

  if (!activeFilePath) {
    return (
      <section className={styles.panel}>
        <h3 className={styles.title}>文件恢复</h3>
        <p className={styles.empty}>未打开笔记</p>
      </section>
    );
  }

  return (
    <section className={styles.panel}>
      <h3 className={styles.title}>文件恢复</h3>
      <p className={styles.empty}>保存前自动快照（最多 20 条）</p>
      {entries.length === 0 ? (
        <p className={styles.empty}>暂无快照</p>
      ) : (
        <ul className={styles.list}>
          {entries.map((e) => (
            <li key={e.id}>
              <button
                type="button"
                className={styles.link}
                onClick={() => void restoreSnapshot(e.id)}
              >
                {e.savedAt} ({e.size} B)
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
