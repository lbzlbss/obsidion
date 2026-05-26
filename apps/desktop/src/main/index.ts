import { app, shell, BrowserWindow, ipcMain, dialog, Menu } from 'electron';
import { join, basename } from 'path';
import { VaultService } from './vault/vault-service';
import { SyncService } from './sync/sync-service';
import { PluginHost } from './plugins/plugin-host';
import { PublishService } from './publish/publish-service';
import { collectEmbedPaths, type MigrationProgress } from '@obsidion/core';
import { MigrationService } from './migration/migration-service';
import { PluginRegistry } from './plugins/plugin-registry';
import { PluginInstaller } from './plugins/plugin-installer';

const isDev = !app.isPackaged;

let mainWindow: BrowserWindow | null = null;
const vaultService = new VaultService();
const syncService = new SyncService();
const pluginHost = new PluginHost();
const publishService = new PublishService();
const migrationService = new MigrationService();
const pluginRegistry = new PluginRegistry();
const pluginInstaller = new PluginInstaller();

function emitMigrationProgress(progress: MigrationProgress): void {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('migration:progress', progress);
  }
}

async function afterVaultOpen(rootPath: string): Promise<void> {
  const syncConfig = await syncService.load(rootPath);
  const loadedPlugins = await pluginHost.loadVaultPlugins(rootPath);
  const pluginCommands = pluginHost.getCommands();
  const plugins = await vaultService.listPlugins();
  vaultService.patchM4({
    syncConfig,
    loadedPlugins,
    pluginCommands,
    plugins,
    pluginStyles: pluginHost.getPluginStyles(),
  });
}

async function pickVaultFromCandidates(
  candidates: Array<{ path: string; name: string; markdownCount: number }>,
): Promise<string | null> {
  const labels = candidates.map(
    (c) => `${c.name}（${c.markdownCount} 篇笔记）`,
  );
  const result = await dialog.showMessageBox(mainWindow!, {
    type: 'question',
    title: '选择要打开的库',
    message: '当前文件夹是库容器，包含多个 Obsidian 库，请选择一个打开：',
    buttons: [...labels, '取消'],
    cancelId: labels.length,
  });
  if (result.response >= candidates.length) return null;
  return candidates[result.response].path;
}

async function openVaultWithMigration(rootPath: string): Promise<ReturnType<typeof vaultService.getState>> {
  const analysis = await migrationService.analyzeVault(rootPath);
  if (analysis.suggestMigrate) {
    await migrationService.migrateInPlace(rootPath, emitMigrationProgress);
    await vaultService.reloadSettings(rootPath);
  }
  const state = await vaultService.openVault(rootPath);
  await afterVaultOpen(rootPath);
  return state;
}

async function openVaultResolved(selectedPath: string): Promise<ReturnType<typeof vaultService.getState>> {
  const resolved = await migrationService.resolveVaultRoot(selectedPath);
  let root = resolved.path;

  if (resolved.candidates && resolved.candidates.length > 1) {
    const picked = await pickVaultFromCandidates(resolved.candidates);
    if (!picked) return null;
    root = picked;
  }

  if (resolved.redirected && mainWindow) {
    await dialog.showMessageBox(mainWindow, {
      type: 'info',
      title: '已定位库目录',
      message: `所选文件夹是导入容器，已自动打开子库：\n${basename(root)}`,
    });
  }

  return openVaultWithMigration(root);
}

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    show: false,
    autoHideMenuBar: false,
    title: 'Obsidion',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false,
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.on('ready-to-show', () => {
    mainWindow?.show();
  });

  mainWindow.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url);
    return { action: 'deny' };
  });

  if (isDev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL']);
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'));
  }
}

function registerIpc(): void {
  ipcMain.handle('vault:open-dialog', async () => {
    const result = await dialog.showOpenDialog(mainWindow!, {
      properties: ['openDirectory'],
      title: '打开库文件夹',
    });
    if (result.canceled || result.filePaths.length === 0) return null;
    return openVaultResolved(result.filePaths[0]);
  });

  ipcMain.handle('vault:open-path', async (_e, rootPath: string) => {
    if (!rootPath) return null;
    return openVaultResolved(rootPath);
  });

  ipcMain.handle('vault:get-state', () => vaultService.getState());

  ipcMain.handle('vault:read-file', (_e, relativePath: string) =>
    vaultService.readFile(relativePath),
  );

  ipcMain.handle('vault:read-embeds', async (_e, paths: string[]) => {
    const out: Record<string, string> = {};
    for (const p of paths) {
      try {
        out[p] = await vaultService.readFile(p);
      } catch {
        out[p] = '';
      }
    }
    return out;
  });

  ipcMain.handle('vault:collect-embeds', (_e, source: string) => {
    const state = vaultService.getState();
    if (!state) return [];
    return collectEmbedPaths(source, state.markdownPaths);
  });

  ipcMain.handle('vault:write-file', (_e, relativePath: string, content: string) =>
    vaultService.writeFile(relativePath, content),
  );

  ipcMain.handle('vault:create-note', (_e, folderPath?: string) =>
    vaultService.createNote(folderPath),
  );

  ipcMain.handle('vault:create-daily-note', () => vaultService.createDailyNote());

  ipcMain.handle('vault:get-backlinks', (_e, path: string) => vaultService.getBacklinks(path));

  ipcMain.handle('vault:get-graph', (_e, options?: { centerPath?: string; depth?: number; local?: boolean }) =>
    vaultService.getGraph(options),
  );

  ipcMain.handle('vault:list-templates', () => vaultService.listTemplates());

  ipcMain.handle('vault:read-template', (_e, name: string) => vaultService.readTemplate(name));

  ipcMain.handle('vault:list-recovery', (_e, path: string) => vaultService.listRecovery(path));

  ipcMain.handle('vault:restore-recovery', (_e, path: string, snapshotId: string) =>
    vaultService.restoreRecovery(path, snapshotId),
  );

  ipcMain.handle('vault:list-plugins', () => vaultService.listPlugins());

  ipcMain.handle('sync:get-status', async () => {
    const state = vaultService.getState();
    if (!state) return null;
    return syncService.getStatus(state.rootPath);
  });

  ipcMain.handle('sync:configure', async (_e, remotePath: string) => {
    const state = vaultService.getState();
    if (!state) throw new Error('No vault');
    const config = await syncService.setRemotePath(state.rootPath, remotePath);
    vaultService.patchM4({ syncConfig: config });
    return config;
  });

  ipcMain.handle('sync:run', async () => {
    const state = vaultService.getState();
    if (!state) throw new Error('No vault');
    const result = await syncService.sync(state.rootPath);
    vaultService.patchM4({ syncConfig: syncService.getConfig() });
    return openVaultWithMigration(state.rootPath).then(() => result);
  });

  ipcMain.handle('migration:analyze', (_e, vaultPath: string) =>
    migrationService.analyzeVault(vaultPath),
  );

  ipcMain.handle('migration:migrate-in-place', async (_e, vaultPath: string) => {
    const result = await migrationService.migrateInPlace(vaultPath, emitMigrationProgress);
    await vaultService.reloadSettings(vaultPath);
    return result;
  });

  ipcMain.handle(
    'migration:bulk-import',
    async (
      _e,
      sourcePaths: string[],
      destParent: string,
      options?: { migrateConfig?: boolean; includeObsidianConfig?: boolean },
    ) => {
      return migrationService.bulkImport(
        sourcePaths,
        destParent,
        {
          migrateConfig: options?.migrateConfig !== false,
          includeObsidianConfig: options?.includeObsidianConfig !== false,
        },
        emitMigrationProgress,
      );
    },
  );

  ipcMain.handle('migration:pick-sources', async () => {
    const result = await dialog.showOpenDialog(mainWindow!, {
      properties: ['openDirectory', 'multiSelections'],
      title: '选择要导入的 Obsidian 库（可多选）',
    });
    if (result.canceled) return [];
    return result.filePaths;
  });

  ipcMain.handle('migration:pick-dest-parent', async () => {
    const result = await dialog.showOpenDialog(mainWindow!, {
      properties: ['openDirectory', 'createDirectory'],
      title: '选择导入目标父目录',
    });
    if (result.canceled || !result.filePaths[0]) return null;
    return result.filePaths[0];
  });

  ipcMain.handle('plugins:search-catalog', async (_e, query: string, force?: boolean) => {
    const catalog = await pluginRegistry.fetchCatalog(force === true);
    if (query.trim()) {
      return {
        ...catalog,
        plugins: pluginRegistry.search(query),
      };
    }
    return catalog;
  });

  ipcMain.handle('plugins:install', async (_e, pluginId: string) => {
    const state = vaultService.getState();
    if (!state) throw new Error('No vault');
    await pluginRegistry.fetchCatalog();
    const entry = pluginRegistry.getById(pluginId);
    if (!entry) throw new Error(`未找到插件 ${pluginId}`);
    const result = await pluginInstaller.installFromCatalog(state.rootPath, entry);
    await afterVaultOpen(state.rootPath);
    return result;
  });

  ipcMain.handle('plugins:uninstall', async (_e, pluginId: string) => {
    const state = vaultService.getState();
    if (!state) throw new Error('No vault');
    await pluginInstaller.uninstall(state.rootPath, pluginId);
    await afterVaultOpen(state.rootPath);
  });

  ipcMain.handle('plugins:toggle', async (_e, pluginId: string, enabled: boolean) => {
    const state = vaultService.getState();
    if (!state) throw new Error('No vault');
    await pluginInstaller.setEnabled(state.rootPath, pluginId, enabled);
    await afterVaultOpen(state.rootPath);
  });

  ipcMain.handle('plugins:get-styles', () => pluginHost.getPluginStyles());

  ipcMain.handle('plugins:reload', async () => {
    const state = vaultService.getState();
    if (!state) return [];
    const loaded = await pluginHost.loadVaultPlugins(state.rootPath);
    const plugins = await vaultService.listPlugins();
    vaultService.patchM4({
      loadedPlugins: loaded,
      pluginCommands: pluginHost.getCommands(),
      plugins,
      pluginStyles: pluginHost.getPluginStyles(),
    });
    return pluginHost.getCommands();
  });

  ipcMain.handle('plugins:run', (_e, commandId: string) => pluginHost.runCommand(commandId));

  ipcMain.handle('publish:export', async () => {
    const state = vaultService.getState();
    if (!state) throw new Error('No vault');
    const result = await dialog.showOpenDialog(mainWindow!, {
      properties: ['openDirectory', 'createDirectory'],
      title: '选择发布输出目录',
    });
    if (result.canceled || !result.filePaths[0]) return null;
    return publishService.exportSite(state.rootPath, result.filePaths[0], {
      siteName: state.name,
      includeTags: [],
      excludeFolders: ['templates'],
    });
  });

  ipcMain.on('vault:subscribe', (event) => {
    const sender = event.sender;
    const unsubscribe = vaultService.onChange((payload) => {
      if (!sender.isDestroyed()) {
        sender.send('vault:changed', payload);
      }
    });
    event.sender.once('destroyed', unsubscribe);
  });
}

function buildMenu(): void {
  const template: Electron.MenuItemConstructorOptions[] = [
    {
      label: '文件',
      submenu: [
        {
          label: '打开库…',
          accelerator: 'CmdOrCtrl+O',
          click: () => mainWindow?.webContents.send('menu:open-vault'),
        },
        {
          label: '批量导入 Obsidian 库…',
          click: () => mainWindow?.webContents.send('menu:bulk-import'),
        },
        {
          label: '打开今日日记',
          accelerator: 'CmdOrCtrl+Shift+D',
          click: () => mainWindow?.webContents.send('menu:daily-note'),
        },
        { type: 'separator' },
        {
          label: '立即同步',
          accelerator: 'CmdOrCtrl+Shift+S',
          click: () => mainWindow?.webContents.send('menu:sync'),
        },
        {
          label: '发布静态站点…',
          click: () => mainWindow?.webContents.send('menu:publish'),
        },
        { type: 'separator' },
        { role: 'quit', label: '退出' },
      ],
    },
    {
      label: '视图',
      submenu: [
        {
          label: '关系图谱',
          accelerator: 'CmdOrCtrl+G',
          click: () => mainWindow?.webContents.send('menu:graph-view'),
        },
        {
          label: '切换实时预览',
          accelerator: 'CmdOrCtrl+E',
          click: () => mainWindow?.webContents.send('menu:toggle-preview'),
        },
      ],
    },
    {
      label: '编辑',
      submenu: [
        { role: 'undo', label: '撤销' },
        { role: 'redo', label: '重做' },
        { type: 'separator' },
        { role: 'cut', label: '剪切' },
        { role: 'copy', label: '复制' },
        { role: 'paste', label: '粘贴' },
        { role: 'selectAll', label: '全选' },
      ],
    },
    { role: 'windowMenu', label: '窗口' },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

app.whenReady().then(() => {
  if (process.platform === 'win32') {
    app.setAppUserModelId('com.obsidion.desktop');
  }

  registerIpc();
  buildMenu();
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  vaultService.close();
  pluginHost.unloadAll();
  if (process.platform !== 'darwin') app.quit();
});
