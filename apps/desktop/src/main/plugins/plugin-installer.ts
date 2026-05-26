import { mkdir, writeFile, readFile, rm } from 'fs/promises';
import { join } from 'path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);
import type { CommunityPluginEntry, PluginInstallResult } from '@obsidion/core';

export class PluginInstaller {
  async installFromCatalog(
    vaultRoot: string,
    entry: CommunityPluginEntry,
  ): Promise<PluginInstallResult> {
    const [owner, repo] = parseRepo(entry.repo);
    const release = await this.fetchLatestRelease(owner, repo);
    const version = release.tag_name.replace(/^v/, '');
    const asset =
      release.assets.find((a) => a.name === `${entry.id}-${version}.zip`) ??
      release.assets.find((a) => a.name.endsWith('.zip'));

    if (!asset) {
      throw new Error(`未找到 ${entry.id} 的发布包（${version}）`);
    }

    const pluginsDir = join(vaultRoot, '.obsidian', 'plugins');
    const zipPath = join(pluginsDir, `.${entry.id}-download.zip`);
    await mkdir(pluginsDir, { recursive: true });
    await this.downloadFile(asset.browser_download_url, zipPath);

    const dest = join(pluginsDir, entry.id);
    await rm(dest, { recursive: true, force: true });
    await mkdir(dest, { recursive: true });
    await extractZip(zipPath, dest);
    await rm(zipPath, { force: true });

    await this.ensureEnabled(vaultRoot, entry.id);
    await this.addToCommunityList(vaultRoot, entry.id);

    const manifestRaw = await readFile(join(dest, 'manifest.json'), 'utf-8');
    const manifest = JSON.parse(manifestRaw) as { name?: string; version?: string };

    return {
      id: entry.id,
      name: manifest.name ?? entry.name,
      version: manifest.version ?? version,
      path: dest,
    };
  }

  async uninstall(vaultRoot: string, pluginId: string): Promise<void> {
    const dest = join(vaultRoot, '.obsidian', 'plugins', pluginId);
    await rm(dest, { recursive: true, force: true });
    await this.removeFromCommunityList(vaultRoot, pluginId);
  }

  async setEnabled(vaultRoot: string, pluginId: string, enabled: boolean): Promise<void> {
    const dataPath = join(vaultRoot, '.obsidian', 'plugins', pluginId, 'data.json');
    let data: Record<string, unknown> = {};
    try {
      data = JSON.parse(await readFile(dataPath, 'utf-8')) as Record<string, unknown>;
    } catch {
      /* new */
    }
    data.enabled = enabled;
    await writeFile(dataPath, JSON.stringify(data, null, 2), 'utf-8');
    if (enabled) {
      await this.addToCommunityList(vaultRoot, pluginId);
    } else {
      await this.removeFromCommunityList(vaultRoot, pluginId);
    }
  }

  private async ensureEnabled(vaultRoot: string, pluginId: string): Promise<void> {
    const dataPath = join(vaultRoot, '.obsidian', 'plugins', pluginId, 'data.json');
    let data: Record<string, unknown> = {};
    try {
      data = JSON.parse(await readFile(dataPath, 'utf-8')) as Record<string, unknown>;
    } catch {
      /* new */
    }
    data.enabled = true;
    await writeFile(dataPath, JSON.stringify(data, null, 2), 'utf-8');
  }

  private async addToCommunityList(vaultRoot: string, pluginId: string): Promise<void> {
    const path = join(vaultRoot, '.obsidian', 'community-plugins.json');
    let list: string[] = [];
    try {
      list = JSON.parse(await readFile(path, 'utf-8')) as string[];
      if (!Array.isArray(list)) list = [];
    } catch {
      list = [];
    }
    if (!list.includes(pluginId)) {
      list.push(pluginId);
      await mkdir(join(vaultRoot, '.obsidian'), { recursive: true });
      await writeFile(path, JSON.stringify(list, null, 2), 'utf-8');
    }
  }

  private async removeFromCommunityList(vaultRoot: string, pluginId: string): Promise<void> {
    const path = join(vaultRoot, '.obsidian', 'community-plugins.json');
    try {
      const list = JSON.parse(await readFile(path, 'utf-8')) as string[];
      const next = list.filter((id) => id !== pluginId);
      await writeFile(path, JSON.stringify(next, null, 2), 'utf-8');
    } catch {
      /* no file */
    }
  }

  private async fetchLatestRelease(
    owner: string,
    repo: string,
  ): Promise<{
    tag_name: string;
    assets: Array<{ name: string; browser_download_url: string }>;
  }> {
    const url = `https://api.github.com/repos/${owner}/${repo}/releases/latest`;
    const res = await fetch(url, {
      headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'obsidion' },
    });
    if (!res.ok) throw new Error(`GitHub API ${res.status}: ${await res.text()}`);
    return res.json() as Promise<{
      tag_name: string;
      assets: Array<{ name: string; browser_download_url: string }>;
    }>;
  }

  private async downloadFile(url: string, dest: string): Promise<void> {
    const res = await fetch(url, {
      headers: { 'User-Agent': 'obsidion' },
    });
    if (!res.ok) throw new Error(`下载失败 ${res.status}`);
    const buf = Buffer.from(await res.arrayBuffer());
    await writeFile(dest, buf);
  }
}

function parseRepo(repo: string): [string, string] {
  const m = repo.match(/^([^/]+)\/([^/]+)$/);
  if (!m) throw new Error(`无效 repo: ${repo}`);
  return [m[1], m[2]];
}

async function extractZip(zipPath: string, dest: string): Promise<void> {
  const escapedZip = zipPath.replace(/'/g, "''");
  const escapedDest = dest.replace(/'/g, "''");
  if (process.platform === 'win32') {
    await execFileAsync(
      'powershell.exe',
      [
        '-NoProfile',
        '-Command',
        `Expand-Archive -LiteralPath '${escapedZip}' -DestinationPath '${escapedDest}' -Force`,
      ],
      { windowsHide: true },
    );
    return;
  }
  await execFileAsync('unzip', ['-o', zipPath, '-d', dest]);
}
