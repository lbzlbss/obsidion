import { useAppStore } from '../store/app-store';
import { MarkdownEditor } from './MarkdownEditor';
import { MarkdownPreview } from './MarkdownPreview';
import styles from './EditorArea.module.css';

export function EditorArea(): React.ReactElement {
  const openTabs = useAppStore((s) => s.openTabs);
  const activeFilePath = useAppStore((s) => s.activeFilePath);
  const isDirty = useAppStore((s) => s.isDirty);
  const editorMode = useAppStore((s) => s.editorMode);
  const editorContent = useAppStore((s) => s.editorContent);
  const openFile = useAppStore((s) => s.openFile);
  const closeTab = useAppStore((s) => s.closeTab);

  const modeLabel =
    editorMode === 'source' ? '源码' : editorMode === 'preview' ? '预览' : '分屏';

  return (
    <div className={styles.root}>
      {openTabs.length > 0 && (
        <div className={styles.tabs}>
          {openTabs.map((path) => (
            <div
              key={path}
              className={`${styles.tab} ${path === activeFilePath ? styles.tabActive : ''}`}
            >
              <button type="button" className={styles.tabLabel} onClick={() => openFile(path)}>
                {path.split('/').pop()?.replace(/\.md$/i, '')}
                {path === activeFilePath && isDirty ? ' •' : ''}
              </button>
              <button
                type="button"
                className={styles.tabClose}
                aria-label="关闭"
                onClick={(e) => {
                  e.stopPropagation();
                  closeTab(path);
                }}
              >
                ×
              </button>
            </div>
          ))}
          {activeFilePath && (
            <button
              type="button"
              className={styles.modeBtn}
              title="Ctrl+E 切换编辑模式"
              onClick={() => useAppStore.getState().cycleEditorMode()}
            >
              {modeLabel}
            </button>
          )}
        </div>
      )}
      <div
        className={`${styles.editorWrap} ${
          editorMode === 'split' ? styles.split : editorMode === 'preview' ? styles.previewOnly : ''
        }`}
      >
        {activeFilePath ? (
          <>
            {editorMode !== 'preview' && <MarkdownEditor />}
            {editorMode !== 'source' && <MarkdownPreview content={editorContent} />}
          </>
        ) : (
          <div className={styles.placeholder}>选择或新建一篇笔记开始编辑</div>
        )}
      </div>
    </div>
  );
}
