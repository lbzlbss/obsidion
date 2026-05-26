import { useCallback, useEffect, useState } from 'react';
import type { CommunityPluginEntry, PluginManifest } from '@obsidion/core';
import { localizeCatalogSource } from '@obsidion/core';
import styles from './PluginMarketplace.module.css';

interface Props {
  installed: PluginManifest[];
}

export function PluginMarketplace({ installed }: Props): React.ReactElement {
  const [query, setQuery] = useState('');
  const [catalog, setCatalog] = useState<CommunityPluginEntry[]>([]);
  const [source, setSource] = useState<'remote' | 'cache' | 'offline' | ''>('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const installedIds = new Set(installed.map((p) => p.id));

  const loadCatalog = useCallback(async (force = false) => {
    setBusy(true);
    try {
      const res = await window.vaultApi.searchPluginCatalog(query, force);
      setCatalog(res.plugins.slice(0, 80));
      setSource(res.source);
    } catch (e) {
      setMessage(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }, [query]);

  useEffect(() => {
    void loadCatalog();
  }, []);

  useEffect(() => {
    const t = setTimeout(() => void loadCatalog(), 300);
    return () => clearTimeout(t);
  }, [query, loadCatalog]);

  const handleInstall = async (id: string) => {
    setBusy(true);
    setMessage(null);
    try {
      const r = await window.vaultApi.installPlugin(id);
      setMessage(`已安装 ${r.name} v${r.version}`);
    } catch (e) {
      setMessage(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const handleToggle = async (id: string, enabled: boolean) => {
    setBusy(true);
    try {
      await window.vaultApi.togglePlugin(id, enabled);
    } finally {
      setBusy(false);
    }
  };

  const handleUninstall = async (id: string) => {
    if (!window.confirm(`卸载插件 ${id}？`)) return;
    setBusy(true);
    try {
      await window.vaultApi.uninstallPlugin(id);
      setMessage(`已卸载 ${id}`);
    } catch (e) {
      setMessage(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className={styles.root}>
      <h3 className={styles.title}>社区插件市场</h3>
      <p className={styles.hint}>
        目录来源：Obsidian 官方社区目录（{source ? localizeCatalogSource(source) : '…'}）
        · 仅部分插件可在本应用中运行
      </p>
      <div className={styles.toolbar}>
        <input
          className={styles.input}
          placeholder="搜索插件名、作者、描述…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          disabled={busy}
        />
        <button type="button" className={styles.btn} disabled={busy} onClick={() => void loadCatalog(true)}>
          刷新目录
        </button>
      </div>

      <ul className={styles.list}>
        {catalog.map((p) => {
          const isInstalled = installedIds.has(p.id);
          const inst = installed.find((x) => x.id === p.id);
          return (
            <li key={p.id} className={styles.item}>
              <div className={styles.itemHead}>
                <span className={styles.itemName}>{p.name}</span>
                <span className={styles.itemId}>{p.id}</span>
              </div>
              <p className={styles.itemDesc}>{p.description}</p>
              <p className={styles.itemMeta}>作者 {p.author}</p>
              <div className={styles.itemActions}>
                {!isInstalled ? (
                  <button
                    type="button"
                    className={styles.btnPrimary}
                    disabled={busy}
                    onClick={() => void handleInstall(p.id)}
                  >
                    安装
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      className={styles.btn}
                      disabled={busy}
                      onClick={() => void handleToggle(p.id, !inst?.isEnabled)}
                    >
                      {inst?.isEnabled ? '禁用' : '启用'}
                    </button>
                    <button
                      type="button"
                      className={styles.btnDanger}
                      disabled={busy}
                      onClick={() => void handleUninstall(p.id)}
                    >
                      卸载
                    </button>
                  </>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      {message && <p className={styles.toast}>{message}</p>}
    </section>
  );
}
