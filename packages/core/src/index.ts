export type { VaultEntry, VaultTreeNode } from './vault/types.js';
export { buildVaultTree, flattenMarkdownFiles } from './vault/tree.js';
export { parseWikiLinks, resolveWikiLinkTarget } from './links/wiki-links.js';
export { extractFrontmatter } from './markdown/frontmatter.js';
export type { VaultIndex, NoteIndexEntry, LinkEdge } from './index/types.js';
export { buildVaultIndex, buildGraphData } from './index/build-index.js';
export type { NoteSource, GraphData, GraphNode } from './index/build-index.js';
export {
  formatDailyNotePath,
  applyTemplateVariables,
  DEFAULT_VAULT_SETTINGS,
} from './settings/daily-template.js';
export type { VaultSettings } from './settings/daily-template.js';
export {
  buildIndexFromSources,
  upsertSource,
  removeSource,
  allMarkdownPaths,
} from './index/incremental.js';
export { markdownToHtml, collectEmbedPaths } from './markdown/render.js';
export type { RenderOptions } from './markdown/render.js';
export type { SyncConfig, SyncResult, SyncStatus } from './sync/types.js';
export { DEFAULT_SYNC_CONFIG } from './sync/types.js';
export type { PluginCommandDef, LoadedPlugin, PluginHostState } from './plugin/types.js';
export type {
  CommunityPluginEntry,
  PluginInstallResult,
  PluginSearchResult,
} from './plugin/marketplace-types.js';
export { createObsidianShim } from './plugin/obsidian-shim.js';
export {
  localizePluginDescription,
  localizeCatalogSource,
  isMostlyChinese,
} from './plugin/plugin-descriptions-zh.js';
export type {
  MigrationAnalyzeResult,
  MigrationProgress,
  MigrationResult,
  BulkImportResult,
  BulkImportOptions,
} from './migration/types.js';
export { mapObsidianToCloneSettings } from './migration/obsidian-mapper.js';
export type { PublishConfig, PublishResult } from './publish/types.js';
export { DEFAULT_PUBLISH_CONFIG } from './publish/types.js';
export type {
  ObsidianAppearance,
  ObsidianCorePlugins,
  ObsidianVaultConfig,
  PluginManifest,
} from './obsidian/types.js';
