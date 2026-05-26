import { useCallback, useEffect, useState } from 'react';
import type { MigrationProgress } from '@obsidion/core';
import styles from './MigrationWizard.module.css';

interface Props {
  onOpenVault: () => void;
  onImported?: (vaultPath: string) => void;
}

export function MigrationWizard({ onOpenVault, onImported }: Props): React.ReactElement {
  const [progress, setProgress] = useState<MigrationProgress | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    return window.vaultApi.onMigrationProgress(setProgress);
  }, []);

  const handleBulkImport = useCallback(async () => {
    setBusy(true);
    setMessage(null);
    try {
      const sources = await window.vaultApi.pickMigrationSources();
      if (sources.length === 0) return;
      const destParent = await window.vaultApi.pickMigrationDestParent();
      if (!destParent) return;
      const result = await window.vaultApi.bulkImportVaults(sources, destParent, {
        migrateConfig: true,
      });
      const paths = result.results.map((r) => r.vaultPath);
      if (result.results.length > 0) {
        onImported?.(result.results[0].vaultPath);
      }
      setMessage(
        `导入完成：${result.results.length} 个库` +
          (result.failed.length ? `，失败 ${result.failed.length} 个` : '') +
          (paths.length > 0
            ? `\n已打开：${paths[0].split(/[/\\]/).pop()}` +
              (paths.length > 1 ? `（另有 ${paths.length - 1} 个库在同目录下）` : '')
            : ''),
      );
    } catch (e) {
      setMessage(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
      setProgress(null);
    }
  }, [onImported]);

  return (
    <div className={styles.root}>
      <div className={styles.card}>
        <h1 className={styles.title}>Obsidion</h1>
        <p className={styles.subtitle}>本地优先 · 兼容 Obsidian 笔记库与社区插件</p>

        <button type="button" className={styles.primary} onClick={onOpenVault} disabled={busy}>
          打开已有库
        </button>
        <p className={styles.hint}>直接打开 Obsidian 库文件夹，将自动迁移日记/模板配置</p>

        <button
          type="button"
          className={styles.secondary}
          onClick={() => void handleBulkImport()}
          disabled={busy}
        >
          批量导入 Obsidian 库…
        </button>
        <p className={styles.hint}>多选源库 → 复制到目标目录（含 .obsidian 与附件）</p>

        {progress && (
          <div className={styles.progress}>
            <div className={styles.progressBar}>
              <div
                className={styles.progressFill}
                style={{
                  width:
                    progress.total > 0
                      ? `${Math.round((progress.current / progress.total) * 100)}%`
                      : '0%',
                }}
              />
            </div>
            <span className={styles.progressText}>{progress.message}</span>
          </div>
        )}

        {message && <p className={styles.toast}>{message}</p>}
      </div>
    </div>
  );
}
