import { useCallback, useEffect, useState } from 'react';
import { useAppStore } from '../store/app-store';
import type { SyncStatus } from '@obsidion/core';
import { PluginMarketplace } from './PluginMarketplace';
import styles from './SettingsPanel.module.css';

const THEME_LABELS: Record<string, string> = {
  obsidian: '深色（Obsidian 默认）',
  moon: '浅色',
};

function formatThemeName(theme?: string): string {
  if (!theme) return '默认';
  return THEME_LABELS[theme] ?? theme;
}

const CORE_PLUGIN_LABELS: Record<string, string> = {
  graph: '关系图谱',
  'daily-notes': '今日日记',
  templates: '模板',
  backlink: '反向链接',
  outline: '大纲',
  'file-recovery': '文件恢复',
};

export function SettingsPanel(): React.ReactElement {
  const vault = useAppStore((s) => s.vault);
  const obsidianConfig = vault?.obsidianConfig;
  const plugins = vault?.plugins ?? [];
  const loadedPlugins = vault?.loadedPlugins ?? [];
  const syncConfig = vault?.syncConfig;

  const [remoteInput, setRemoteInput] = useState(syncConfig?.remotePath ?? '');
  const [syncStatus, setSyncStatus] = useState<SyncStatus | null>(null);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setRemoteInput(syncConfig?.remotePath ?? '');
  }, [syncConfig?.remotePath]);

  const refreshSyncStatus = useCallback(() => {
    void window.vaultApi.getSyncStatus().then(setSyncStatus);
  }, []);

  useEffect(() => {
    if (vault) refreshSyncStatus();
  }, [vault, refreshSyncStatus, syncConfig?.lastSyncAt]);

  const handleConfigureSync = async () => {
    if (!remoteInput.trim()) return;
    setBusy(true);
    setSyncMessage(null);
    try {
      await window.vaultApi.configureSync(remoteInput.trim());
      refreshSyncStatus();
      setSyncMessage('已保存同步目录');
    } catch (e) {
      setSyncMessage(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const handleRunSync = async () => {
    setBusy(true);
    setSyncMessage(null);
    try {
      const result = await window.vaultApi.runSync();
      setSyncMessage(
        `同步完成：推送 ${result.pushed}，拉取 ${result.pulled}` +
          (result.conflicts.length ? `，冲突 ${result.conflicts.length} 个` : ''),
      );
      refreshSyncStatus();
    } catch (e) {
      setSyncMessage(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const handleReloadPlugins = async () => {
    setBusy(true);
    try {
      await window.vaultApi.reloadPlugins();
      setSyncMessage('插件已重新加载');
    } finally {
      setBusy(false);
    }
  };

  const handlePublish = async () => {
    setBusy(true);
    setSyncMessage(null);
    try {
      const result = await window.vaultApi.exportPublish();
      if (result) {
        setSyncMessage(`已发布 ${result.pageCount} 页到 ${result.outputPath}`);
      }
    } catch (e) {
      setSyncMessage(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  if (!vault) {
    return <p className={styles.empty}>未打开库</p>;
  }

  const coreEntries = Object.entries(obsidianConfig?.corePlugins ?? {}).filter(
    ([id]) => CORE_PLUGIN_LABELS[id],
  );

  return (
    <div className={styles.root}>
      <section className={styles.section}>
        <h3 className={styles.title}>文件夹同步（M4）</h3>
        <p className={styles.hint}>
          将库与另一本地目录双向镜像（配置保存在 .obsidion/sync.json）
        </p>
        <label className={styles.label}>
          远程目录
          <input
            className={styles.input}
            value={remoteInput}
            onChange={(e) => setRemoteInput(e.target.value)}
            placeholder="例如 D:\VaultSync\mirror"
            disabled={busy}
          />
        </label>
        <div className={styles.actions}>
          <button type="button" className={styles.btn} disabled={busy} onClick={() => void handleConfigureSync()}>
            保存目录
          </button>
          <button type="button" className={styles.btnPrimary} disabled={busy} onClick={() => void handleRunSync()}>
            立即同步
          </button>
        </div>
        {syncStatus && (
          <p className={styles.meta}>
            待推送 {syncStatus.pendingLocal} · 待拉取 {syncStatus.pendingRemote}
            {syncConfig?.lastSyncAt ? ` · 上次 ${new Date(syncConfig.lastSyncAt).toLocaleString()}` : ''}
          </p>
        )}
      </section>

      <section className={styles.section}>
        <h3 className={styles.title}>发布站点（M4）</h3>
        <p className={styles.hint}>导出静态网页（首页、各笔记页与样式表）</p>
        <button type="button" className={styles.btnPrimary} disabled={busy} onClick={() => void handlePublish()}>
          导出静态站点…
        </button>
      </section>

      <section className={styles.section}>
        <h3 className={styles.title}>Obsidian 配置</h3>
        <p className={styles.meta}>
          来源：{obsidianConfig?.source === 'obsidian' ? '.obsidian/' : '默认'}
        </p>
        <p className={styles.meta}>
          主题：{formatThemeName(obsidianConfig?.appearance.theme)}
        </p>
      </section>

      {coreEntries.length > 0 && (
        <section className={styles.section}>
          <h3 className={styles.title}>核心插件（只读）</h3>
          <ul className={styles.list}>
            {coreEntries.map(([id, on]) => (
              <li key={id} className={styles.row}>
                <span>{CORE_PLUGIN_LABELS[id] ?? id}</span>
                <span className={on ? styles.on : styles.off}>{on ? '开' : '关'}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <PluginMarketplace installed={plugins} />

      <section className={styles.section}>
        <h3 className={styles.title}>已加载插件</h3>
        <p className={styles.hint}>在沙箱中加载插件主程序，支持注册命令类插件</p>
        <button type="button" className={styles.btn} disabled={busy} onClick={() => void handleReloadPlugins()}>
          重新加载插件
        </button>
        {loadedPlugins.length === 0 ? (
          <p className={styles.empty}>无已加载插件</p>
        ) : (
          <ul className={styles.list}>
            {loadedPlugins.map((p) => (
              <li key={p.id} className={styles.plugin}>
                <div className={styles.pluginName}>{p.name}</div>
                <div className={styles.pluginMeta}>
                  v{p.version} · {p.enabled ? '运行中' : '已禁用'}
                  {p.commands.length > 0 ? ` · ${p.commands.length} 条命令` : ''}
                </div>
              </li>
            ))}
          </ul>
        )}
        {plugins.length > 0 && (
          <>
            <h4 className={styles.subtitle}>已安装（清单）</h4>
            <ul className={styles.list}>
              {plugins.map((p) => (
                <li key={p.id} className={styles.plugin}>
                  <div className={styles.pluginName}>{p.name}</div>
                  <div className={styles.pluginMeta}>
                    版本 {p.version}
                    {p.isEnabled ? ' · 已启用' : ' · 已禁用'}
                  </div>
                  {p.description && <p className={styles.pluginDesc}>{p.description}</p>}
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      {syncMessage && <p className={styles.toast}>{syncMessage}</p>}
    </div>
  );
}
