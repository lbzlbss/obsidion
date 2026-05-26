import { useAppStore, type LeftPanel } from '../store/app-store';
import { FileExplorer } from './FileExplorer';
import { SettingsPanel } from './SettingsPanel';
import styles from './LeftRail.module.css';

const ITEMS: { id: LeftPanel; label: string; icon: string }[] = [
  { id: 'files', label: '文件', icon: '📁' },
  { id: 'graph', label: '图谱', icon: '◉' },
  { id: 'settings', label: '设置', icon: '⚙' },
];

export function LeftRail(): React.ReactElement {
  const leftPanel = useAppStore((s) => s.leftPanel);
  const setLeftPanel = useAppStore((s) => s.setLeftPanel);
  const setCenterView = useAppStore((s) => s.setCenterView);

  return (
    <div className={styles.root}>
      <nav className={styles.rail}>
        {ITEMS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`${styles.railBtn} ${leftPanel === item.id ? styles.active : ''}`}
            title={item.label}
            onClick={() => {
              setLeftPanel(item.id);
              if (item.id === 'graph') setCenterView('graph');
            }}
          >
            {item.icon}
          </button>
        ))}
      </nav>
      <div className={styles.panel}>
        {leftPanel === 'files' && <FileExplorer />}
        {leftPanel === 'graph' && <p className={styles.hint}>在中间区域查看关系图谱</p>}
        {leftPanel === 'settings' && <SettingsPanel />}
      </div>
    </div>
  );
}
