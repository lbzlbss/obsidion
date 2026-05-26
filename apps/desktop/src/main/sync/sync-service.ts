import { readFile, writeFile, mkdir, stat, readdir, copyFile } from 'fs/promises';
import { join, relative, sep, dirname } from 'path';
import type { SyncConfig, SyncResult, SyncStatus } from '@obsidion/core';
import { DEFAULT_SYNC_CONFIG } from '@obsidion/core';

const CONFIG_PATH = '.obsidion/sync.json';
const SKIP = new Set(['.git', '.obsidian', '.obsidion', 'node_modules', '.trash']);

export class SyncService {
  private config: SyncConfig = { ...DEFAULT_SYNC_CONFIG };

  async load(vaultRoot: string): Promise<SyncConfig> {
    try {
      const raw = await readFile(join(vaultRoot, CONFIG_PATH), 'utf-8');
      this.config = { ...DEFAULT_SYNC_CONFIG, ...JSON.parse(raw) };
    } catch {
      this.config = { ...DEFAULT_SYNC_CONFIG };
    }
    return this.config;
  }

  async save(vaultRoot: string): Promise<void> {
    await mkdir(join(vaultRoot, '.obsidion'), { recursive: true });
    await writeFile(join(vaultRoot, CONFIG_PATH), JSON.stringify(this.config, null, 2), 'utf-8');
  }

  getConfig(): SyncConfig {
    return this.config;
  }

  async setRemotePath(vaultRoot: string, remotePath: string): Promise<SyncConfig> {
    this.config = { ...this.config, enabled: true, remotePath };
    await this.save(vaultRoot);
    return this.config;
  }

  async getStatus(vaultRoot: string): Promise<SyncStatus> {
    if (!this.config.enabled || !this.config.remotePath) {
      return { config: this.config, pendingLocal: 0, pendingRemote: 0 };
    }
    const localFiles = await listMdFiles(vaultRoot, vaultRoot);
    const remoteFiles = await listMdFiles(this.config.remotePath, this.config.remotePath);
    let pendingLocal = 0;
    let pendingRemote = 0;

    const remoteMap = new Map(remoteFiles.map((f) => [f.rel, f.mtime]));
    for (const lf of localFiles) {
      const rm = remoteMap.get(lf.rel);
      if (!rm || lf.mtime > rm) pendingLocal++;
    }
    const localMap = new Map(localFiles.map((f) => [f.rel, f.mtime]));
    for (const rf of remoteFiles) {
      const lm = localMap.get(rf.rel);
      if (!lm || rf.mtime > lm) pendingRemote++;
    }

    return { config: this.config, pendingLocal, pendingRemote };
  }

  async sync(vaultRoot: string): Promise<SyncResult> {
    if (!this.config.remotePath) throw new Error('未配置同步目录');
    await mkdir(this.config.remotePath, { recursive: true });

    const localFiles = await listMdFiles(vaultRoot, vaultRoot);
    const remoteFiles = await listMdFiles(this.config.remotePath, this.config.remotePath);
    const conflicts: string[] = [];
    let pushed = 0;
    let pulled = 0;

    const remoteMap = new Map(remoteFiles.map((f) => [f.rel, f]));
    const localMap = new Map(localFiles.map((f) => [f.rel, f]));

    for (const lf of localFiles) {
      const rf = remoteMap.get(lf.rel);
      const localAbs = join(vaultRoot, lf.rel);
      const remoteAbs = join(this.config.remotePath, lf.rel);

      if (!rf) {
        await mkdir(dirname(remoteAbs), { recursive: true });
        await copyFile(localAbs, remoteAbs);
        pushed++;
        continue;
      }

      if (lf.mtime > rf.mtime) {
        await copyFile(localAbs, remoteAbs);
        pushed++;
      } else if (rf.mtime > lf.mtime) {
        if (Math.abs(lf.mtime - rf.mtime) < 2000 && lf.size !== rf.size) {
          const conflictName = `${lf.rel}.sync-conflict-${Date.now()}`;
          const conflictAbs = join(vaultRoot, conflictName);
          await mkdir(dirname(conflictAbs), { recursive: true });
          await copyFile(remoteAbs, conflictAbs);
          conflicts.push(conflictName);
        }
        await copyFile(remoteAbs, localAbs);
        pulled++;
      }
    }

    for (const rf of remoteFiles) {
      if (!localMap.has(rf.rel)) {
        const localAbs = join(vaultRoot, rf.rel);
        await mkdir(dirname(localAbs), { recursive: true });
        await copyFile(join(this.config.remotePath, rf.rel), localAbs);
        pulled++;
      }
    }

    const syncedAt = new Date().toISOString();
    this.config = { ...this.config, lastSyncAt: syncedAt };
    await this.save(vaultRoot);

    return { pushed, pulled, conflicts, syncedAt };
  }
}

interface FileEntry {
  rel: string;
  mtime: number;
  size: number;
}

async function listMdFiles(root: string, scanRoot: string): Promise<FileEntry[]> {
  const result: FileEntry[] = [];

  async function walk(dir: string): Promise<void> {
    let entries;
    try {
      entries = await readdir(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const ent of entries) {
      if (ent.name.startsWith('.')) continue;
      if (SKIP.has(ent.name)) continue;
      const full = join(dir, ent.name);
      if (ent.isDirectory()) {
        await walk(full);
      } else if (/\.md$/i.test(ent.name)) {
        const st = await stat(full);
        result.push({
          rel: relative(scanRoot, full).split(sep).join('/'),
          mtime: st.mtimeMs,
          size: st.size,
        });
      }
    }
  }

  await walk(root);
  return result;
}
