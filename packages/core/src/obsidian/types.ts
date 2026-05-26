export interface ObsidianAppearance {
  theme?: string;
  baseFontSize?: number;
  accentColor?: string;
}

export interface ObsidianCorePlugins {
  [pluginId: string]: boolean;
}

export interface ObsidianVaultConfig {
  appearance: ObsidianAppearance;
  corePlugins: ObsidianCorePlugins;
  /** Merged: obsidian + obsidion */
  source: 'obsidian' | 'clone' | 'merged';
}

export interface PluginManifest {
  id: string;
  name: string;
  version: string;
  minAppVersion?: string;
  description?: string;
  author?: string;
  isEnabled: boolean;
  repo?: string;
}
