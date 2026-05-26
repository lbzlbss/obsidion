import { parseWikiLinks, resolveWikiLinkTarget } from '../links/wiki-links.js';
import { extractFrontmatter } from '../markdown/frontmatter.js';
import type { LinkEdge, NoteIndexEntry, VaultIndex } from './types.js';

const TAG_RE = /(?:^|\s)#([a-zA-Z0-9_/-]+)/g;
const MD_LINK_RE = /(?<!\[)\[([^\]]+)\]\(([^)]+)\)/g;

export interface NoteSource {
  path: string;
  content: string;
}

export function buildVaultIndex(sources: NoteSource[]): VaultIndex {
  const markdownPaths = sources.map((s) => s.path);
  const notes: Record<string, NoteIndexEntry> = {};
  const edges: LinkEdge[] = [];
  const backlinks: Record<string, string[]> = {};

  for (const { path, content } of sources) {
    const { attributes, body } = extractFrontmatter(content);
    const title =
      (typeof attributes.title === 'string' && attributes.title) ||
      path.split('/').pop()?.replace(/\.md$/i, '') ||
      path;

    const tags = new Set<string>();
    if (Array.isArray(attributes.tags)) {
      for (const t of attributes.tags) if (typeof t === 'string') tags.add(t);
    } else if (typeof attributes.tags === 'string') {
      tags.add(attributes.tags);
    }
    let m: RegExpExecArray | null;
    TAG_RE.lastIndex = 0;
    while ((m = TAG_RE.exec(body)) !== null) tags.add(m[1]);

    const outgoing: string[] = [];
    const unresolved: string[] = [];

    for (const link of parseWikiLinks(body)) {
      const resolved = resolveWikiLinkTarget(link.target, markdownPaths);
      if (resolved) {
        outgoing.push(resolved);
        edges.push({ source: path, target: resolved });
        if (!backlinks[resolved]) backlinks[resolved] = [];
        if (!backlinks[resolved].includes(path)) backlinks[resolved].push(path);
      } else {
        unresolved.push(link.target);
        edges.push({ source: path, target: `__unresolved:${link.target}`, rawTarget: link.target });
      }
    }

    MD_LINK_RE.lastIndex = 0;
    while ((m = MD_LINK_RE.exec(body)) !== null) {
      const href = m[2].trim();
      if (href.endsWith('.md') || !href.includes('://')) {
        const resolved = resolveWikiLinkTarget(href.replace(/^\.\//, ''), markdownPaths);
        if (resolved && !outgoing.includes(resolved)) {
          outgoing.push(resolved);
          edges.push({ source: path, target: resolved });
          if (!backlinks[resolved]) backlinks[resolved] = [];
          if (!backlinks[resolved].includes(path)) backlinks[resolved].push(path);
        }
      }
    }

    notes[path] = {
      path,
      title,
      tags: [...tags],
      outgoing: [...new Set(outgoing)],
      unresolved,
    };
  }

  const unlinkedMentions = findUnlinkedMentions(sources, notes);

  const tagIndex: Record<string, string[]> = {};
  for (const entry of Object.values(notes)) {
    for (const tag of entry.tags) {
      if (!tagIndex[tag]) tagIndex[tag] = [];
      tagIndex[tag].push(entry.path);
    }
  }

  return { notes, backlinks, unlinkedMentions, edges, tagIndex };
}

/** Notes that mention another note's basename without a wiki link */
function findUnlinkedMentions(
  sources: NoteSource[],
  notes: Record<string, NoteIndexEntry>,
): Record<string, string[]> {
  const result: Record<string, string[]> = {};
  const basenames = new Map<string, string>();

  for (const path of Object.keys(notes)) {
    const base = path.split('/').pop()?.replace(/\.md$/i, '').toLowerCase();
    if (base) basenames.set(base, path);
  }

  for (const { path, content } of sources) {
    const { body } = extractFrontmatter(content);
    const withoutLinks = body.replace(/\[\[[^\]]+\]\]/g, ' ');
    const lower = withoutLinks.toLowerCase();

    for (const [base, targetPath] of basenames) {
      if (targetPath === path) continue;
      if (lower.includes(base)) {
        if (!result[targetPath]) result[targetPath] = [];
        if (!result[targetPath].includes(path)) result[targetPath].push(path);
      }
    }
  }

  return result;
}

export interface GraphNode {
  id: string;
  label: string;
  linkCount: number;
}

export interface GraphData {
  nodes: GraphNode[];
  edges: LinkEdge[];
}

export function buildGraphData(
  index: VaultIndex,
  options?: { centerPath?: string; depth?: number; includeUnresolved?: boolean },
): GraphData {
  const depth = options?.depth ?? 1;
  const includeUnresolved = options?.includeUnresolved ?? false;

  let edgeSet = index.edges.filter((e) =>
    includeUnresolved ? true : !e.target.startsWith('__unresolved:'),
  );

  if (options?.centerPath) {
    const allowed = new Set<string>([options.centerPath]);
    let frontier = [options.centerPath];
    for (let d = 0; d < depth && frontier.length > 0; d++) {
      const next: string[] = [];
      for (const id of frontier) {
        for (const e of edgeSet) {
          if (e.source === id && !e.target.startsWith('__unresolved:')) {
            if (!allowed.has(e.target)) {
              allowed.add(e.target);
              next.push(e.target);
            }
          }
          if (e.target === id) {
            if (!allowed.has(e.source)) {
              allowed.add(e.source);
              next.push(e.source);
            }
          }
        }
      }
      frontier = next;
    }
    edgeSet = edgeSet.filter(
      (e) => allowed.has(e.source) && allowed.has(e.target),
    );
  }

  const nodeIds = new Set<string>();
  for (const e of edgeSet) {
    nodeIds.add(e.source);
    if (!e.target.startsWith('__unresolved:')) nodeIds.add(e.target);
  }

  if (options?.centerPath) {
    nodeIds.add(options.centerPath);
  } else {
    for (const path of Object.keys(index.notes)) {
      nodeIds.add(path);
    }
  }

  const nodes: GraphNode[] = [...nodeIds].map((id) => {
    const entry = index.notes[id];
    const label = entry?.title ?? id.split('/').pop()?.replace(/\.md$/i, '') ?? id;
    const linkCount =
      (entry?.outgoing.length ?? 0) + (index.backlinks[id]?.length ?? 0);
    return { id, label, linkCount };
  });

  return { nodes, edges: edgeSet };
}
