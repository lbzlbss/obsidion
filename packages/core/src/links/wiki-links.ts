/** Matches [[target]] and [[target|alias]] */
const WIKI_LINK_RE = /\[\[([^\]|#]+)(?:#([^\]|]+))?(?:\|([^\]]+))?\]\]/g;

export interface WikiLinkMatch {
  raw: string;
  target: string;
  heading?: string;
  alias?: string;
  index: number;
}

export function parseWikiLinks(content: string): WikiLinkMatch[] {
  const matches: WikiLinkMatch[] = [];
  let m: RegExpExecArray | null;
  WIKI_LINK_RE.lastIndex = 0;
  while ((m = WIKI_LINK_RE.exec(content)) !== null) {
    matches.push({
      raw: m[0],
      target: m[1].trim(),
      heading: m[2]?.trim(),
      alias: m[3]?.trim(),
      index: m.index,
    });
  }
  return matches;
}

/**
 * Resolve wiki link target to a vault-relative path (Obsidian-style: by basename).
 */
export function resolveWikiLinkTarget(
  target: string,
  markdownPaths: string[],
): string | null {
  const normalized = target.replace(/\\/g, '/').replace(/\.md$/i, '');
  const exact = markdownPaths.find((p) => p.replace(/\\/g, '/') === `${normalized}.md`);
  if (exact) return exact;

  const baseName = normalized.split('/').pop()?.toLowerCase();
  if (!baseName) return null;

  const candidates = markdownPaths.filter((p) => {
    const name = p.split(/[/\\]/).pop()?.replace(/\.md$/i, '').toLowerCase();
    return name === baseName;
  });

  if (candidates.length === 0) return null;
  candidates.sort((a, b) => a.length - b.length);
  return candidates[0];
}
