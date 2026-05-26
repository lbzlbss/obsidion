import { readFile, writeFile, mkdir, readdir, stat, unlink } from 'fs/promises';
import { join } from 'path';

const RECOVERY_DIR = '.obsidion/recovery';
const MAX_SNAPSHOTS_PER_FILE = 20;

export interface RecoveryEntry {
  id: string;
  path: string;
  savedAt: string;
  size: number;
}

export class RecoveryService {
  async snapshot(rootPath: string, relativePath: string, content: string): Promise<void> {
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const safePath = relativePath.replace(/[/\\]/g, '__');
    const dir = join(rootPath, RECOVERY_DIR, safePath);
    await mkdir(dir, { recursive: true });
    const file = join(dir, `${stamp}.md`);
    await writeFile(file, content, 'utf-8');
    await this.prune(rootPath, relativePath, safePath);
  }

  private async prune(rootPath: string, relativePath: string, safePath: string): Promise<void> {
    const dir = join(rootPath, RECOVERY_DIR, safePath);
    let files: string[] = [];
    try {
      files = (await readdir(dir)).filter((f) => f.endsWith('.md')).sort().reverse();
    } catch {
      return;
    }
    for (const f of files.slice(MAX_SNAPSHOTS_PER_FILE)) {
      try {
        await unlink(join(dir, f));
      } catch {
        /* ignore */
      }
    }
  }

  async list(rootPath: string, relativePath: string): Promise<RecoveryEntry[]> {
    const safePath = relativePath.replace(/[/\\]/g, '__');
    const dir = join(rootPath, RECOVERY_DIR, safePath);
    try {
      const files = await readdir(dir);
      const entries: RecoveryEntry[] = [];
      for (const f of files.filter((x) => x.endsWith('.md'))) {
        const full = join(dir, f);
        const info = await stat(full);
        entries.push({
          id: f.replace(/\.md$/, ''),
          path: relativePath,
          savedAt: f.replace(/\.md$/, '').replace(/-/g, ':').replace('T', ' ').slice(0, 19),
          size: info.size,
        });
      }
      return entries.sort((a, b) => b.id.localeCompare(a.id));
    } catch {
      return [];
    }
  }

  async restore(rootPath: string, relativePath: string, snapshotId: string): Promise<string> {
    const safePath = relativePath.replace(/[/\\]/g, '__');
    const file = join(rootPath, RECOVERY_DIR, safePath, `${snapshotId}.md`);
    return readFile(file, 'utf-8');
  }
}
