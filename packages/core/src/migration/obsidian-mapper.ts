import type { VaultSettings } from '../settings/daily-template.js';
import { DEFAULT_VAULT_SETTINGS } from '../settings/daily-template.js';

/** Obsidian daily-notes / periodic-notes 常见配置形状 */
interface DailyNotesJson {
  format?: string;
  folder?: string;
  template?: string;
}

/**
 * 将 Obsidian 日记/模板配置映射为 clone 的 settings.json 结构。
 */
export function mapObsidianToCloneSettings(sources: {
  dailyNotesJson?: DailyNotesJson | null;
  periodicNotesJson?: DailyNotesJson | null;
  templatesFolder?: string | null;
}): Partial<VaultSettings> {
  const daily = sources.periodicNotesJson ?? sources.dailyNotesJson;
  const out: Partial<VaultSettings> = {};

  if (daily?.format || daily?.folder) {
    out.dailyNotes = {
      format: daily.format ?? DEFAULT_VAULT_SETTINGS.dailyNotes.format,
      folder: normalizeFolder(daily.folder ?? DEFAULT_VAULT_SETTINGS.dailyNotes.folder),
    };
  }

  if (sources.templatesFolder) {
    out.templates = {
      folder: normalizeFolder(sources.templatesFolder),
    };
  }

  return out;
}

function normalizeFolder(folder: string): string {
  return folder.replace(/\\/g, '/').replace(/^\/+|\/+$/g, '') || 'templates';
}
