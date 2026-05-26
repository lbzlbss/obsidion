export interface PluginCommandDef {
  id: string;
  name: string;
}

export interface LoadedPlugin {
  id: string;
  name: string;
  version: string;
  commands: PluginCommandDef[];
  enabled: boolean;
  loadError?: string;
}

export interface PluginHostState {
  plugins: LoadedPlugin[];
}
