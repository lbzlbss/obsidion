export interface MigrationAnalyzeResult {
  vaultPath: string;
  vaultName: string;
  isObsidianVault: boolean;
  markdownCount: number;
  attachmentCount: number;
  pluginCount: number;
  enabledPluginIds: string[];
  hasCloneConfig: boolean;
  /** 建议执行就地配置迁移 */
  suggestMigrate: boolean;
}

export interface MigrationProgress {
  phase: 'scan' | 'copy' | 'config' | 'done' | 'error';
  current: number;
  total: number;
  message: string;
}

export interface MigrationResult {
  vaultPath: string;
  copiedFiles: number;
  migratedSettings: boolean;
  syncedPlugins: number;
  warnings: string[];
}

export interface BulkImportResult {
  results: MigrationResult[];
  failed: Array<{ sourcePath: string; error: string }>;
}

export interface BulkImportOptions {
  /** 复制到目标父目录下的子文件夹（默认 true） */
  createSubfolders?: boolean;
  /** 复制后执行 Obsidian → clone 配置迁移 */
  migrateConfig?: boolean;
  /** 包含 .obsidian 目录 */
  includeObsidianConfig?: boolean;
}
