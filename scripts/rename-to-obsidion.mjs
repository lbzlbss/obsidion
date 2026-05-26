import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SKIP_DIRS = new Set(['node_modules', 'out', 'dist', '.git']);
const EXT = new Set(['.ts', '.tsx', '.json', '.md', '.html', '.css', '.mjs', '.cjs']);

const replacements = [
  ['@obsidion', '@obsidion'],
  ['.obsidion', '.obsidion'],
  ['com.obsidion.desktop', 'com.obsidion.desktop'],
  ['Obsidion', 'Obsidion'],
  ["'obsidion'", "'obsidion'"],
  ['obsidion', 'obsidion'],
  ['obsidian + obsidion', 'obsidian + obsidion'],
  ['Obsidion', 'Obsidion'],
];

function shouldProcess(filePath) {
  const rel = path.relative(root, filePath);
  if (rel.includes('scripts/rename-to-obsidion.mjs')) return false;
  const parts = rel.split(path.sep);
  return !parts.some((p) => SKIP_DIRS.has(p)) && EXT.has(path.extname(filePath));
}

function transform(content) {
  let next = content;
  for (const [from, to] of replacements) {
    if (from === 'obsidian + obsidion') continue;
    next = next.split(from).join(to);
  }
  next = next.replace(/obsidian \+ obsidion/g, 'obsidian + obsidion');
  return next;
}

let changed = 0;
function walk(dir) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      if (SKIP_DIRS.has(ent.name)) continue;
      walk(full);
      continue;
    }
    if (!shouldProcess(full)) continue;
    const raw = fs.readFileSync(full, 'utf8');
    const next = transform(raw);
    if (next !== raw) {
      fs.writeFileSync(full, next, 'utf8');
      changed++;
      console.log('updated:', path.relative(root, full));
    }
  }
}

walk(root);
console.log(`Done. ${changed} files updated.`);
