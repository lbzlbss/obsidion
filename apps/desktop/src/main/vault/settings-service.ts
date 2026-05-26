import { readFile, writeFile, mkdir } from 'fs/promises';
import { join } from 'path';
import {
  DEFAULT_VAULT_SETTINGS,
  formatDailyNotePath,
  applyTemplateVariables,
  type VaultSettings,
} from '@obsidion/core';

const CONFIG_DIR = '.obsidion';
const SETTINGS_FILE = 'settings.json';

export class SettingsService {
  private settings: VaultSettings = { ...DEFAULT_VAULT_SETTINGS };

  async load(rootPath: string): Promise<VaultSettings> {
    const path = join(rootPath, CONFIG_DIR, SETTINGS_FILE);
    try {
      const raw = await readFile(path, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<VaultSettings>;
      this.settings = {
        dailyNotes: { ...DEFAULT_VAULT_SETTINGS.dailyNotes, ...parsed.dailyNotes },
        templates: { ...DEFAULT_VAULT_SETTINGS.templates, ...parsed.templates },
      };
    } catch {
      this.settings = { ...DEFAULT_VAULT_SETTINGS };
      await this.save(rootPath);
    }
    return this.settings;
  }

  async save(rootPath: string): Promise<void> {
    const dir = join(rootPath, CONFIG_DIR);
    await mkdir(dir, { recursive: true });
    await writeFile(join(dir, SETTINGS_FILE), JSON.stringify(this.settings, null, 2), 'utf-8');
  }

  get(): VaultSettings {
    return this.settings;
  }

  dailyNotePath(date?: Date): string {
    return formatDailyNotePath(this.settings, date);
  }

  applyTemplate(content: string, extra: Record<string, string> = {}): string {
    const now = new Date();
    const vars: Record<string, string> = {
      date: now.toISOString().slice(0, 10),
      time: now.toTimeString().slice(0, 8),
      title: extra.title ?? 'Untitled',
      ...extra,
    };
    return applyTemplateVariables(content, vars);
  }
}
