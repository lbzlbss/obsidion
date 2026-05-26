export interface VaultSettings {
  dailyNotes: {
    format: string;
    folder: string;
  };
  templates: {
    folder: string;
  };
}

export const DEFAULT_VAULT_SETTINGS: VaultSettings = {
  dailyNotes: { format: 'YYYY-MM-DD', folder: 'daily' },
  templates: { folder: 'templates' },
};

export function formatDailyNotePath(settings: VaultSettings, date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  const h = String(date.getHours()).padStart(2, '0');
  const min = String(date.getMinutes()).padStart(2, '0');

  const base = settings.dailyNotes.format
    .replace(/YYYY/g, String(y))
    .replace(/MM/g, m)
    .replace(/DD/g, d)
    .replace(/HH/g, h)
    .replace(/mm/g, min);

  const folder = settings.dailyNotes.folder.replace(/\\/g, '/').replace(/\/$/, '');
  return folder ? `${folder}/${base}.md` : `${base}.md`;
}

export function applyTemplateVariables(
  content: string,
  vars: Record<string, string>,
): string {
  let out = content;
  for (const [key, value] of Object.entries(vars)) {
    out = out.replaceAll(`{{${key}}}`, value);
    out = out.replaceAll(`{{${key}:date}}`, value);
  }
  return out;
}
