/** 来自 obsidianmd/obsidian-releases community-plugins.json */
export interface CommunityPluginEntry {
  id: string;
  name: string;
  author: string;
  description: string;
  repo: string;
}

export interface PluginInstallResult {
  id: string;
  name: string;
  version: string;
  path: string;
}

export interface PluginSearchResult {
  plugins: CommunityPluginEntry[];
  cachedAt: string | null;
  source: 'remote' | 'cache' | 'offline';
}
