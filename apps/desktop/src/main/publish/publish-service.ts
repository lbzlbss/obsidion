import { readFile, writeFile, mkdir, copyFile, readdir, stat } from 'fs/promises';
import { join, relative, sep, dirname } from 'path';
import { markdownToHtml } from '@obsidion/core';
import type { PublishConfig, PublishResult } from '@obsidion/core';
import { DEFAULT_PUBLISH_CONFIG } from '@obsidion/core';

const SKIP = new Set(['.git', '.obsidian', '.obsidion', 'node_modules', '.trash']);

export class PublishService {
  async exportSite(
    vaultRoot: string,
    outputPath: string,
    config: PublishConfig = DEFAULT_PUBLISH_CONFIG,
  ): Promise<PublishResult> {
    await mkdir(outputPath, { recursive: true });
    const mdFiles = await collectMd(vaultRoot, vaultRoot, config);
    const pages: { rel: string; title: string; html: string }[] = [];
    const allPaths = mdFiles.map((f) => f.rel);

    for (const file of mdFiles) {
      const content = await readFile(join(vaultRoot, file.rel), 'utf-8');
      const title = file.rel.replace(/\.md$/i, '').split('/').pop() ?? file.rel;
      const html = markdownToHtml(content, { markdownPaths: allPaths });
      pages.push({ rel: file.rel, title, html });
    }

    const indexItems = pages
      .map(
        (p) =>
          `<li><a href="${toPagePath(p.rel)}">${escapeHtml(p.title)}</a></li>`,
      )
      .join('\n');

    const indexHtml = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${escapeHtml(config.siteName)}</title>
<link rel="stylesheet" href="style.css"></head><body>
<header><h1>${escapeHtml(config.siteName)}</h1><p>${pages.length} pages</p></header>
<ul class="index">${indexItems}</ul></body></html>`;

    await writeFile(join(outputPath, 'index.html'), indexHtml, 'utf-8');
    await writeFile(join(outputPath, 'style.css'), PUBLISH_CSS, 'utf-8');

    for (const p of pages) {
      const outFile = join(outputPath, toPagePath(p.rel));
      await mkdir(dirname(outFile), { recursive: true });
      const pageHtml = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${escapeHtml(p.title)}</title>
<link rel="stylesheet" href="${relativeCssDepth(p.rel)}style.css"></head><body>
<nav><a href="${relativeIndex(p.rel)}">← 返回索引</a></nav>
<article class="md-preview">${p.html}</article></body></html>`;
      await writeFile(outFile, pageHtml, 'utf-8');
    }

    return {
      outputPath,
      pageCount: pages.length,
      publishedAt: new Date().toISOString(),
    };
  }
}

const PUBLISH_CSS = `
body { font-family: system-ui, sans-serif; max-width: 720px; margin: 0 auto; padding: 2rem; line-height: 1.6; color: #1e1e1e; }
header { border-bottom: 1px solid #ddd; margin-bottom: 2rem; }
.index { list-style: none; padding: 0; }
.index a { color: #6d5ce8; text-decoration: none; }
.callout { border-left: 4px solid #6d5ce8; padding: 0.5rem 1rem; margin: 1rem 0; background: #f5f5f7; border-radius: 4px; }
.embed { border: 1px dashed #ccc; padding: 1rem; margin: 1rem 0; }
`;

function toPagePath(rel: string): string {
  return rel.replace(/\.md$/i, '.html').split(sep).join('/');
}

function relativeCssDepth(rel: string): string {
  const depth = rel.split('/').length - 1;
  return depth > 0 ? '../'.repeat(depth) : '';
}

function relativeIndex(rel: string): string {
  const depth = rel.split('/').length - 1;
  return depth > 0 ? '../'.repeat(depth) + 'index.html' : 'index.html';
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

async function collectMd(
  dir: string,
  root: string,
  config: PublishConfig,
): Promise<{ rel: string }[]> {
  const out: { rel: string }[] = [];
  async function walk(d: string): Promise<void> {
    const entries = await readdir(d, { withFileTypes: true });
    for (const ent of entries) {
      if (ent.name.startsWith('.')) continue;
      if (SKIP.has(ent.name) || config.excludeFolders.includes(ent.name)) continue;
      const full = join(d, ent.name);
      const rel = relative(root, full).split(sep).join('/');
      if (ent.isDirectory()) await walk(full);
      else if (/\.md$/i.test(ent.name)) out.push({ rel });
    }
  }
  await walk(dir);
  return out;
}
