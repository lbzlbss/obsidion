import { access, copyFile, mkdir, readdir, writeFile } from 'fs/promises';
import { join, relative, sep, basename, dirname } from 'path';
import {
  mapObsidianToCloneSettings,
  DEFAULT_VAULT_SETTINGS,
  type MigrationAnalyzeResult,
  type MigrationProgress,
  type MigrationResult,
  type BulkImportResult,
  type BulkImportOptions,
} from '@obsidion/core';

const SKIP_DIRS = new Set(['.git', 'node_modules', '.trash']);
const OBSIDIAN_DIR = '.obsidian';
const CLONE_DIR = '.obsidion';

type ProgressCb = (p: MigrationProgress) => void;

export interface ResolveVaultRootResult {
  path: string;
  /** 从用户选择的容器目录解析到真实库目录 */
  redirected: boolean;
  /** 多个子库时需用户选择 */
  candidates?: Array<{ path: string; name: string; markdownCount: number }>;
}

export class MigrationService {
  /**
   * 若选中的是「库容器」（仅含子文件夹、根本身无笔记），解析到真实库路径。
   */
  async resolveVaultRoot(selectedPath: string): Promise<ResolveVaultRootResult> {
    const self = await this.analyzeVault(selectedPath);
    if (self.markdownCount > 0 || self.isObsidianVault) {
      return { path: selectedPath, redirected: false };
    }

    const entries = await readdir(selectedPath, { withFileTypes: true });
    const candidates: Array<{ path: string; name: string; markdownCount: number }> = [];

    for (const ent of entries) {
      if (!ent.isDirectory() || ent.name.startsWith('.')) continue;
      if (SKIP_DIRS.has(ent.name)) continue;
      const sub = join(selectedPath, ent.name);
      const subA = await this.analyzeVault(sub);
      if (subA.markdownCount > 0 || subA.isObsidianVault) {
        candidates.push({
          path: sub,
          name: subA.vaultName,
          markdownCount: subA.markdownCount,
        });
      }
    }

    if (candidates.length === 1) {
      return { path: candidates[0].path, redirected: true };
    }

    return {
      path: selectedPath,
      redirected: false,
      candidates: candidates.length > 1 ? candidates : undefined,
    };
  }

  async analyzeVault(vaultPath: string): Promise<MigrationAnalyzeResult> {
    const vaultName = basename(vaultPath);
    const hasObsidian = await pathExists(join(vaultPath, OBSIDIAN_DIR));
    const hasClone = await pathExists(join(vaultPath, CLONE_DIR));
    const { md, attachments } = await countFiles(vaultPath, vaultPath);
    const enabledPluginIds = hasObsidian
      ? await readCommunityPlugins(join(vaultPath, OBSIDIAN_DIR, 'community-plugins.json'))
      : [];
    let pluginCount = 0;
    if (hasObsidian) {
      try {
        const dirs = await readdir(join(vaultPath, OBSIDIAN_DIR, 'plugins'));
        pluginCount = dirs.filter((d) => !d.startsWith('.')).length;
      } catch {
        pluginCount = 0;
      }
    }

    return {
      vaultPath,
      vaultName,
      isObsidianVault: hasObsidian,
      markdownCount: md,
      attachmentCount: attachments,
      pluginCount,
      enabledPluginIds,
      hasCloneConfig: hasClone,
      suggestMigrate: hasObsidian && !hasClone,
    };
  }

  /** 就地迁移：Obsidian 配置 → .obsidion，并同步插件启用状态 */
  async migrateInPlace(vaultPath: string, onProgress?: ProgressCb): Promise<MigrationResult> {
    const warnings: string[] = [];
    onProgress?.({ phase: 'config', current: 0, total: 3, message: '读取 Obsidian 配置…' });

    const partial = await this.readObsidianSettingsSources(vaultPath);
    const mapped = mapObsidianToCloneSettings(partial);
    const settings = {
      dailyNotes: {
        ...DEFAULT_VAULT_SETTINGS.dailyNotes,
        ...mapped.dailyNotes,
      },
      templates: {
        ...DEFAULT_VAULT_SETTINGS.templates,
        ...mapped.templates,
      },
    };

    await mkdir(join(vaultPath, CLONE_DIR), { recursive: true });
    await writeFile(
      join(vaultPath, CLONE_DIR, 'settings.json'),
      JSON.stringify(settings, null, 2),
      'utf-8',
    );

    onProgress?.({ phase: 'config', current: 1, total: 3, message: '同步社区插件启用状态…' });
    const enabledIds = await readCommunityPlugins(
      join(vaultPath, OBSIDIAN_DIR, 'community-plugins.json'),
    );
    let syncedPlugins = 0;
    for (const id of enabledIds) {
      try {
        const dataPath = join(vaultPath, OBSIDIAN_DIR, 'plugins', id, 'data.json');
        let data: Record<string, unknown> = {};
        try {
          const { readFile } = await import('fs/promises');
          data = JSON.parse(await readFile(dataPath, 'utf-8')) as Record<string, unknown>;
        } catch {
          /* new */
        }
        data.enabled = true;
        await writeFile(dataPath, JSON.stringify(data, null, 2), 'utf-8');
        syncedPlugins++;
      } catch {
        warnings.push(`无法写入插件 data.json: ${id}`);
      }
    }

    onProgress?.({ phase: 'done', current: 3, total: 3, message: '迁移完成' });

    return {
      vaultPath,
      copiedFiles: 0,
      migratedSettings: true,
      syncedPlugins,
      warnings,
    };
  }

  async importVault(
    sourcePath: string,
    destPath: string,
    options: BulkImportOptions = {},
    onProgress?: ProgressCb,
  ): Promise<MigrationResult> {
    const includeObsidian = options.includeObsidianConfig !== false;
    const warnings: string[] = [];

    onProgress?.({ phase: 'scan', current: 0, total: 1, message: '扫描源库…' });
    const files = await listAllFiles(sourcePath, sourcePath, includeObsidian);
    const total = files.length;

    onProgress?.({ phase: 'copy', current: 0, total, message: '复制文件…' });
    let copied = 0;
    for (let i = 0; i < files.length; i++) {
      const rel = files[i];
      const src = join(sourcePath, rel);
      const dst = join(destPath, rel);
      await mkdir(dirname(dst), { recursive: true });
      try {
        await copyFile(src, dst);
        copied++;
      } catch (e) {
        warnings.push(`复制失败 ${rel}: ${e instanceof Error ? e.message : String(e)}`);
      }
      if (i % 20 === 0 || i === files.length - 1) {
        onProgress?.({
          phase: 'copy',
          current: i + 1,
          total,
          message: `复制 ${i + 1}/${total}`,
        });
      }
    }

    let migratedSettings = false;
    let syncedPlugins = 0;
    if (options.migrateConfig !== false) {
      const r = await this.migrateInPlace(destPath, onProgress);
      migratedSettings = r.migratedSettings;
      syncedPlugins = r.syncedPlugins;
      warnings.push(...r.warnings);
    }

    onProgress?.({ phase: 'done', current: total, total, message: '导入完成' });

    return {
      vaultPath: destPath,
      copiedFiles: copied,
      migratedSettings,
      syncedPlugins,
      warnings,
    };
  }

  async bulkImport(
    sourcePaths: string[],
    destParent: string,
    options: BulkImportOptions = {},
    onProgress?: ProgressCb,
  ): Promise<BulkImportResult> {
    const results: MigrationResult[] = [];
    const failed: Array<{ sourcePath: string; error: string }> = [];

    for (let i = 0; i < sourcePaths.length; i++) {
      const src = sourcePaths[i];
      const name = basename(src);
      const dest = join(destParent, name);
      onProgress?.({
        phase: 'copy',
        current: i,
        total: sourcePaths.length,
        message: `导入库 ${i + 1}/${sourcePaths.length}: ${name}`,
      });
      try {
        await mkdir(dest, { recursive: true });
        const r = await this.importVault(src, dest, options, onProgress);
        results.push(r);
      } catch (e) {
        failed.push({
          sourcePath: src,
          error: e instanceof Error ? e.message : String(e),
        });
      }
    }

    onProgress?.({
      phase: 'done',
      current: sourcePaths.length,
      total: sourcePaths.length,
      message: `完成：成功 ${results.length}，失败 ${failed.length}`,
    });

    return { results, failed };
  }

  private async readObsidianSettingsSources(vaultPath: string) {
    const obsidian = join(vaultPath, OBSIDIAN_DIR);
    const readJson = async <T>(p: string): Promise<T | null> => {
      try {
        const { readFile } = await import('fs/promises');
        return JSON.parse(await readFile(p, 'utf-8')) as T;
      } catch {
        return null;
      }
    };

    const dailyNotesJson = await readJson<{ format?: string; folder?: string }>(
      join(obsidian, 'daily-notes.json'),
    );
    const periodicNotesJson = await readJson<{ format?: string; folder?: string }>(
      join(obsidian, 'plugins', 'periodic-notes', 'data.json'),
    );
    const dailyPluginJson = await readJson<{ format?: string; folder?: string }>(
      join(obsidian, 'plugins', 'daily-notes', 'data.json'),
    );

    const templatesJson = await readJson<{ folder?: string }>(
      join(obsidian, 'plugins', 'templates', 'data.json'),
    );

    return {
      dailyNotesJson: dailyNotesJson ?? dailyPluginJson,
      periodicNotesJson: periodicNotesJson ?? undefined,
      templatesFolder: templatesJson?.folder ?? null,
    };
  }
}

async function pathExists(p: string): Promise<boolean> {
  try {
    await access(p);
    return true;
  } catch {
    return false;
  }
}

async function readCommunityPlugins(path: string): Promise<string[]> {
  try {
    const { readFile } = await import('fs/promises');
    const raw = await readFile(path, 'utf-8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

async function countFiles(
  root: string,
  scanRoot: string,
): Promise<{ md: number; attachments: number }> {
  let md = 0;
  let attachments = 0;
  const files = await listAllFiles(root, scanRoot, true);
  for (const f of files) {
    if (/\.md$/i.test(f)) md++;
    else attachments++;
  }
  return { md, attachments };
}

async function listAllFiles(
  root: string,
  scanRoot: string,
  includeObsidian: boolean,
): Promise<string[]> {
  const result: string[] = [];

  async function walk(dir: string): Promise<void> {
    let entries;
    try {
      entries = await readdir(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const ent of entries) {
      if (ent.name === '.git' || SKIP_DIRS.has(ent.name)) continue;
      if (!includeObsidian && ent.name === OBSIDIAN_DIR) continue;
      if (ent.name === CLONE_DIR) continue;
      const full = join(dir, ent.name);
      if (ent.isDirectory()) {
        await walk(full);
      } else {
        result.push(relative(scanRoot, full).split(sep).join('/'));
      }
    }
  }

  await walk(root);
  return result;
}
