import { useAppStore } from '../store/app-store';
import { LeftRail } from './LeftRail';
import { EditorArea } from './EditorArea';
import { GraphView } from './GraphView';
import { RightSidebar } from './RightSidebar';
import { StatusBar } from './StatusBar';
import styles from './AppShell.module.css';

interface Props {
  onOpenVault: () => void;
}

export function AppShell({ onOpenVault }: Props): React.ReactElement {
  const vaultName = useAppStore((s) => s.vault?.name ?? '未打开库');
  const searchQuery = useAppStore((s) => s.searchQuery);
  const setSearchQuery = useAppStore((s) => s.setSearchQuery);
  const centerView = useAppStore((s) => s.centerView);
  const setCenterView = useAppStore((s) => s.setCenterView);

  return (
    <div className={styles.root}>
      <header className={styles.header}>
        <span className={styles.vaultName}>{vaultName}</span>
        <input
          className={styles.search}
          type="search"
          placeholder="搜索笔记…"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
        <button
          type="button"
          className={styles.headerBtn}
          onClick={() => setCenterView(centerView === 'graph' ? 'editor' : 'graph')}
        >
          {centerView === 'graph' ? '编辑器' : '图谱'}
        </button>
        <button type="button" className={styles.headerBtn} onClick={onOpenVault}>
          切换库
        </button>
      </header>
      <div className={styles.body}>
        <aside className={styles.left}>
          <LeftRail />
        </aside>
        <main className={styles.center}>
          {centerView === 'graph' ? <GraphView /> : <EditorArea />}
        </main>
        <aside className={styles.right}>
          <RightSidebar />
        </aside>
      </div>
      <StatusBar />
    </div>
  );
}
