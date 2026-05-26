/**
 * 最小 Obsidian API 兼容层，供社区插件 main.js 通过 require('obsidian') 使用。
 * 非完整 API，随 M5+ 逐步扩展。
 */

export interface ShimCommand {
  id: string;
  name: string;
  callback: () => unknown;
}

export interface ObsidianShimOptions {
  pluginId: string;
  registerCommand: (def: { id: string; name: string; callback: () => void }) => void;
  log: (...args: unknown[]) => void;
}

export function createObsidianShim(opts: ObsidianShimOptions): Record<string, unknown> {
  class Plugin {
    app: Record<string, unknown>;
    constructor(app: Record<string, unknown>) {
      this.app = app;
    }
    addCommand(def: ShimCommand): void {
      opts.registerCommand({
        id: def.id,
        name: def.name,
        callback: def.callback,
      });
    }
    addRibbonIcon(_icon: string, _title: string, _callback: () => void): void {
      /* M5 stub */
    }
    addSettingTab(_tab: unknown): void {
      /* M5 stub */
    }
    registerMarkdownCodeBlockProcessor(): void {
      /* stub */
    }
    loadData(): Promise<Record<string, unknown>> {
      return Promise.resolve({});
    }
    saveData(_data: Record<string, unknown>): Promise<void> {
      return Promise.resolve();
    }
  }

  const app = {
    plugins: { plugins: {} as Record<string, unknown> },
    workspace: {
      onLayoutReady: (cb: () => void) => cb(),
      getActiveFile: () => null,
    },
    vault: {
      getMarkdownFiles: () => [],
      getAbstractFileByPath: () => null,
    },
    metadataCache: {
      getFirstLinkpathDest: () => null,
    },
    setting: {
      openTab: () => ({ containerEl: { createEl: () => ({}) } }),
    },
  };

  const Notice = class {
    constructor(_message: string) {
      opts.log('[Notice]', _message);
    }
  };

  const Modal = class {
    open(): void {}
    close(): void {}
  };

  const PluginSettingTab = class {
    constructor(_app: unknown, _plugin: unknown) {}
  };

  const Setting = class {
    setName(): this {
      return this;
    }
    setDesc(): this {
      return this;
    }
    addText(): this {
      return this;
    }
    addToggle(): this {
      return this;
    }
  };

  return {
    Plugin: class extends Plugin {
      constructor() {
        super(app);
      }
    },
    Notice,
    Modal,
    PluginSettingTab,
    Setting,
    ItemView: class {},
    WorkspaceLeaf: class {},
    TFile: class {},
    TFolder: class {},
    moment: undefined,
  };
}
