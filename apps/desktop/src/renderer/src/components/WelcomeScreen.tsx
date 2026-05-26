import styles from './WelcomeScreen.module.css';

interface Props {
  onOpenVault: () => void;
}

export function WelcomeScreen({ onOpenVault }: Props): React.ReactElement {
  return (
    <div className={styles.root}>
      <div className={styles.card}>
        <h1 className={styles.title}>Obsidion</h1>
        <p className={styles.subtitle}>本地优先的笔记应用</p>
        <button type="button" className={styles.primary} onClick={onOpenVault}>
          打开库文件夹
        </button>
        <p className={styles.hint}>或按 Ctrl+O · 支持 Markdown 笔记与 Obsidian 配置</p>
      </div>
    </div>
  );
}
