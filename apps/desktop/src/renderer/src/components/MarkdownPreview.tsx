import { useMemo, useCallback, useEffect, useState } from 'react';
import { markdownToHtml, collectEmbedPaths } from '@obsidion/core';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import { useAppStore } from '../store/app-store';
import styles from './MarkdownPreview.module.css';

interface Props {
  content: string;
}

export function MarkdownPreview({ content }: Props): React.ReactElement {
  const debounced = useDebouncedValue(content, 120);
  const markdownPaths = useAppStore((s) => s.vault?.markdownPaths ?? []);
  const openFile = useAppStore((s) => s.openFile);
  const [embedContents, setEmbedContents] = useState<Record<string, string>>({});

  useEffect(() => {
    const paths = collectEmbedPaths(debounced, markdownPaths);
    if (paths.length === 0) {
      setEmbedContents({});
      return;
    }
    let cancelled = false;
    void window.vaultApi.readEmbeds(paths).then((map) => {
      if (!cancelled) setEmbedContents(map);
    });
    return () => {
      cancelled = true;
    };
  }, [debounced, markdownPaths]);

  const html = useMemo(
    () => markdownToHtml(debounced, { markdownPaths, embedContents }),
    [debounced, markdownPaths, embedContents],
  );

  const onClick = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      const target = (e.target as HTMLElement).closest('a.wiki-link');
      if (!target) return;
      e.preventDefault();
      const path = target.getAttribute('data-path');
      if (path) openFile(path);
    },
    [openFile],
  );

  return (
    <div
      className={styles.root}
      onClick={onClick}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
