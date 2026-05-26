import { useEffect, useMemo, useState } from 'react';
import { useAppStore } from '../store/app-store';
import {
  createAndOpenNote,
  saveActiveFile,
  openDailyNote,
  insertTemplate,
} from '../lib/vault-client';
import styles from './CommandPalette.module.css';

interface Props {
  onClose: () => void;
}

interface Command {
  id: string;
  label: string;
  run: () => void | Promise<void>;
}

export function CommandPalette({ onClose }: Props): React.ReactElement {
  const [query, setQuery] = useState('');
  const [index, setIndex] = useState(0);
  const [templates, setTemplates] = useState<string[]>([]);
  const vault = useAppStore((s) => s.vault);
  const markdownPaths = useAppStore((s) => s.vault?.markdownPaths ?? []);
  const pluginCommands = useAppStore((s) => s.vault?.pluginCommands ?? []);
  const openFile = useAppStore((s) => s.openFile);
  const setCenterView = useAppStore((s) => s.setCenterView);
  const setLeftPanel = useAppStore((s) => s.setLeftPanel);

  useEffect(() => {
    if (vault) void window.vaultApi.listTemplates().then(setTemplates);
  }, [vault]);

  const commands = useMemo((): Command[] => {
    const base: Command[] = [
      { id: 'save', label: '保存当前笔记', run: () => saveActiveFile() },
      { id: 'new', label: '新建笔记', run: () => createAndOpenNote() },
      { id: 'daily', label: '打开/创建今日日记', run: () => openDailyNote() },
      {
        id: 'graph',
        label: '打开关系图谱',
        run: () => {
          setLeftPanel('graph');
          setCenterView('graph');
          onClose();
        },
      },
      {
        id: 'preview',
        label: '切换编辑模式（源码/分屏/预览）',
        run: () => useAppStore.getState().cycleEditorMode(),
      },
      {
        id: 'sync',
        label: '立即同步（文件夹镜像）',
        run: async () => {
          await window.vaultApi.runSync();
          onClose();
        },
      },
      {
        id: 'publish',
        label: '发布静态站点…',
        run: async () => {
          await window.vaultApi.exportPublish();
          onClose();
        },
      },
      {
        id: 'settings',
        label: '打开设置（同步 / 发布 / 插件）',
        run: () => {
          setLeftPanel('settings');
          onClose();
        },
      },
    ];

    const pluginCmds: Command[] = pluginCommands.map((c) => ({
      id: `plugin:${c.id}`,
      label: `插件：${c.name}`,
      run: async () => {
        const res = await window.vaultApi.runPluginCommand(c.id);
        if (res.message) window.alert(res.ok ? res.message : `插件错误：${res.message}`);
      },
    }));

    const tpl: Command[] = templates.map((name) => ({
      id: `tpl:${name}`,
      label: `插入模板：${name}`,
      run: () => insertTemplate(name),
    }));

    const files: Command[] = markdownPaths.map((path) => ({
      id: `open:${path}`,
      label: `打开：${path.replace(/\.md$/i, '')}`,
      run: () => {
        openFile(path);
        onClose();
      },
    }));

    return [...base, ...pluginCmds, ...tpl, ...files];
  }, [
    markdownPaths,
    openFile,
    onClose,
    templates,
    pluginCommands,
    setCenterView,
    setLeftPanel,
  ]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return commands.slice(0, 40);
    return commands.filter((c) => c.label.toLowerCase().includes(q)).slice(0, 40);
  }, [commands, query]);

  useEffect(() => setIndex(0), [query]);

  const runSelected = () => {
    const cmd = filtered[index];
    if (!cmd) return;
    void Promise.resolve(cmd.run()).then(onClose);
  };

  if (!vault) return <></>;

  return (
    <div className={styles.overlay} onClick={onClose} role="presentation">
      <div className={styles.modal} onClick={(e) => e.stopPropagation()} role="dialog">
        <input
          className={styles.input}
          autoFocus
          placeholder="命令、模板或笔记名…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') onClose();
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              setIndex((i) => Math.min(i + 1, filtered.length - 1));
            }
            if (e.key === 'ArrowUp') {
              e.preventDefault();
              setIndex((i) => Math.max(i - 1, 0));
            }
            if (e.key === 'Enter') {
              e.preventDefault();
              runSelected();
            }
          }}
        />
        <ul className={styles.list}>
          {filtered.map((cmd, i) => (
            <li key={cmd.id}>
              <button
                type="button"
                className={`${styles.item} ${i === index ? styles.itemActive : ''}`}
                onMouseEnter={() => setIndex(i)}
                onClick={() => void Promise.resolve(cmd.run()).then(onClose)}
              >
                {cmd.label}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
