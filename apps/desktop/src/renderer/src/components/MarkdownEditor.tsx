import { useEffect, useRef } from 'react';
import { EditorState } from '@codemirror/state';
import { EditorView, keymap, lineNumbers, highlightActiveLine } from '@codemirror/view';
import { defaultKeymap, history, historyKeymap } from '@codemirror/commands';
import { markdown, markdownLanguage } from '@codemirror/lang-markdown';
import { languages } from '@codemirror/language-data';
import { searchKeymap } from '@codemirror/search';
import { useAppStore } from '../store/app-store';
import { saveActiveFile } from '../lib/vault-client';
import styles from './MarkdownEditor.module.css';

const obsidianTheme = EditorView.theme({
  '&': {
    height: '100%',
    backgroundColor: '#1e1e1e',
    color: '#dcddde',
    fontSize: '15px',
  },
  '.cm-content': {
    fontFamily: 'var(--oc-mono)',
    padding: '16px 0',
  },
  '.cm-gutters': {
    backgroundColor: '#1e1e1e',
    color: '#555',
    border: 'none',
  },
  '.cm-activeLineGutter': { backgroundColor: '#262626' },
  '.cm-activeLine': { backgroundColor: '#26262644' },
  '&.cm-focused .cm-cursor': { borderLeftColor: '#7f6df2' },
  '&.cm-focused .cm-selectionBackground, .cm-selectionBackground': {
    backgroundColor: '#7f6df244 !important',
  },
});

export function MarkdownEditor(): React.ReactElement {
  const containerRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const activeFilePath = useAppStore((s) => s.activeFilePath);
  const editorContent = useAppStore((s) => s.editorContent);
  const setEditorContent = useAppStore((s) => s.setEditorContent);

  useEffect(() => {
    if (!containerRef.current) return;

    const saveKeymap = keymap.of([
      {
        key: 'Mod-s',
        run: () => {
          void saveActiveFile();
          return true;
        },
      },
    ]);

    const state = EditorState.create({
      doc: editorContent,
      extensions: [
        lineNumbers(),
        highlightActiveLine(),
        history(),
        markdown({ base: markdownLanguage, codeLanguages: languages }),
        keymap.of([...defaultKeymap, ...historyKeymap, ...searchKeymap]),
        saveKeymap,
        obsidianTheme,
        EditorView.updateListener.of((update) => {
          if (update.docChanged) {
            setEditorContent(update.state.doc.toString());
          }
        }),
      ],
    });

    const view = new EditorView({ state, parent: containerRef.current });
    viewRef.current = view;

    return () => {
      view.destroy();
      viewRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- remount when file changes
  }, [activeFilePath]);

  return <div ref={containerRef} className={styles.root} />;
}
