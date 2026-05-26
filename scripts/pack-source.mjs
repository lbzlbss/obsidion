import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execSync } from 'node:child_process';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const parent = path.dirname(repoRoot);
const staging = path.join(parent, 'obsidion');
const zipPath = path.join(parent, 'Obsidion-source.zip');

const SKIP_DIRS = new Set(['node_modules', 'out', 'dist', '.git']);

function shouldSkip(relParts) {
  return relParts.some((p) => SKIP_DIRS.has(p));
}

function copyTree(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const ent of fs.readdirSync(src, { withFileTypes: true })) {
    const srcPath = path.join(src, ent.name);
    const destPath = path.join(dest, ent.name);
    const rel = path.relative(repoRoot, srcPath).split(path.sep);
    if (ent.isDirectory()) {
      if (SKIP_DIRS.has(ent.name)) continue;
      copyTree(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

if (fs.existsSync(staging)) fs.rmSync(staging, { recursive: true, force: true });
if (fs.existsSync(zipPath)) fs.rmSync(zipPath);

copyTree(repoRoot, staging);
console.log('Staged to', staging);

const psZip = `Compress-Archive -LiteralPath '${staging.replace(/'/g, "''")}' -DestinationPath '${zipPath.replace(/'/g, "''")}' -Force`;
execSync(`powershell -NoProfile -Command "${psZip}"`, { stdio: 'inherit' });

const stat = fs.statSync(zipPath);
console.log(`Created ${zipPath} (${(stat.size / 1024 / 1024).toFixed(2)} MB)`);
