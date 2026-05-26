import { extractFrontmatter } from './frontmatter.js';
import { resolveWikiLinkTarget } from '../links/wiki-links.js';

const MAX_EMBED_DEPTH = 3;

export interface RenderOptions {
  markdownPaths?: string[];
  /** Preloaded content for ![[embed]] targets */
  embedContents?: Record<string, string>;
  /** Nesting depth for ![[embed]] recursion */
  embedDepth?: number;
}

/** Lightweight Markdown → HTML (M4: callouts + embeds). */
export function markdownToHtml(source: string, options?: RenderOptions): string {
  const { body } = extractFrontmatter(source);
  const paths = options?.markdownPaths ?? [];
  const embeds = options?.embedContents ?? {};
  let text = body;

  text = renderCallouts(text);
  text = renderEmbeds(text, paths, embeds, options?.embedDepth ?? 0);
  text = renderWikiLinks(text, paths);

  let html = text;
  html = html.replace(/^### (.+)$/gm, (_, t) => `<h3>${esc(t)}</h3>`);
  html = html.replace(/^## (.+)$/gm, (_, t) => `<h2>${esc(t)}</h2>`);
  html = html.replace(/^# (.+)$/gm, (_, t) => `<h1>${esc(t)}</h1>`);
  html = html.replace(/\*\*(.+?)\*\*/g, (_, t) => `<strong>${esc(t)}</strong>`);
  html = html.replace(/\*(.+?)\*/g, (_, t) => `<em>${esc(t)}</em>`);
  html = html.replace(/`([^`]+)`/g, (_, t) => `<code>${esc(t)}</code>`);
  html = html.replace(/^- \[x\] (.+)$/gim, (_, t) => `<li class="task done">${esc(t)}</li>`);
  html = html.replace(/^- \[ \] (.+)$/gim, (_, t) => `<li class="task">${esc(t)}</li>`);
  html = html.replace(/^- (.+)$/gm, (_, t) => `<li>${esc(t)}</li>`);
  html = html.replace(/(<li[\s\S]*?<\/li>\n?)+/g, (block) => `<ul>${block}</ul>`);
  html = html.replace(/\n\n+/g, '</p><p>');
  html = html.split('\n').map((line) => {
    const t = line.trim();
    if (/^<(h[123]|ul|li|div|blockquote|a|span)/.test(t)) return line;
    if (!t) return '';
    if (line.startsWith('<')) return line;
    return esc(line);
  }).join('\n');
  html = `<div class="md-preview"><p>${html}</p></div>`;
  html = cleanupParagraphs(html);

  return html;
}

function renderWikiLinks(text: string, paths: string[]): string {
  return text.replace(
    /\[\[([^\]|#]+)(?:#[^\]|]+)?(?:\|([^\]]+))?\]\]/g,
    (_m, target: string, alias?: string) => {
      const resolved = paths.length ? resolveWikiLinkTarget(target.trim(), paths) : null;
      const label = esc((alias ?? target).trim());
      if (resolved) {
        return `<a href="#" class="wiki-link" data-path="${escAttr(resolved)}">${label}</a>`;
      }
      return `<span class="wiki-link-unresolved">${label}</span>`;
    },
  );
}

function renderEmbeds(
  text: string,
  paths: string[],
  embeds: Record<string, string>,
  depth: number,
): string {
  return text.replace(
    /!\[\[([^\]|#]+)(?:#[^\]|]+)?(?:\|([^\]]+))?\]\]/g,
    (_m, target: string) => {
      const resolved = paths.length ? resolveWikiLinkTarget(target.trim(), paths) : null;
      if (!resolved) {
        return `<div class="embed embed-missing">无法嵌入：${esc(target)}</div>`;
      }
      if (depth >= MAX_EMBED_DEPTH) {
        return `<div class="embed embed-too-deep">嵌入层级过深：${esc(resolved)}</div>`;
      }
      const inner = embeds[resolved];
      if (inner === undefined) {
        return `<div class="embed embed-loading" data-embed-path="${escAttr(resolved)}">加载中：${esc(resolved)}</div>`;
      }
      const preview = markdownToHtml(inner, {
        markdownPaths: paths,
        embedContents: embeds,
        embedDepth: depth + 1,
      });
      return `<div class="embed" data-embed-path="${escAttr(resolved)}">${preview}</div>`;
    },
  );
}

function renderCallouts(text: string): string {
  const lines = text.split('\n');
  const out: string[] = [];
  let i = 0;

  while (i < lines.length) {
    const calloutMatch = lines[i].match(/^>\s*\[!(\w+)\]\s*(.*)$/);
    if (!calloutMatch) {
      out.push(lines[i]);
      i++;
      continue;
    }

    const type = calloutMatch[1].toLowerCase();
    const title = calloutMatch[2].trim();
    const bodyLines: string[] = [];
    i++;
    while (i < lines.length && /^>\s?/.test(lines[i])) {
      bodyLines.push(lines[i].replace(/^>\s?/, ''));
      i++;
    }

    const bodyHtml = bodyLines.join('\n');
    out.push(
      `<div class="callout callout-${escAttr(type)}">` +
        (title ? `<div class="callout-title">${esc(title)}</div>` : '') +
        `<div class="callout-content">${bodyHtml}</div></div>`,
    );
  }

  return out.join('\n');
}

function cleanupParagraphs(html: string): string {
  let h = html.replace(/<p><\/p>/g, '');
  h = h.replace(/<p>(<h[123]>)/g, '$1');
  h = h.replace(/(<\/h[123]>)<\/p>/g, '$1');
  h = h.replace(/<p>(<ul>)/g, '$1');
  h = h.replace(/(<\/ul>)<\/p>/g, '$1');
  h = h.replace(/<p>(<div class="callout)/g, '$1');
  h = h.replace(/(<\/div>)<\/p>/g, '$1');
  h = h.replace(/<p>(<div class="embed)/g, '$1');
  return h;
}

function esc(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function escAttr(s: string): string {
  return s.replace(/"/g, '&quot;');
}

/** Collect paths referenced by ![[embed]] in markdown */
export function collectEmbedPaths(source: string, markdownPaths: string[]): string[] {
  const { body } = extractFrontmatter(source);
  const paths = new Set<string>();
  const re = /!\[\[([^\]|#]+)(?:#[^\]|]+)?(?:\|([^\]]+))?\]\]/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(body)) !== null) {
    const resolved = resolveWikiLinkTarget(m[1].trim(), markdownPaths);
    if (resolved) paths.add(resolved);
  }
  return [...paths];
}
