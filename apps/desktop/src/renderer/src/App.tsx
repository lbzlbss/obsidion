import { useCallback, useEffect } from 'react';
import { useAppStore, vaultFromApi } from './store/app-store';
import { MigrationWizard } from './components/MigrationWizard';
import { AppShell } from './components/AppShell';
import { CommandPalette } from './components/CommandPalette';
import { loadFileContent, saveActiveFile, openDailyNote } from './lib/vault-client';

export default function App(): React.ReactElement {
  const vault = useAppStore((s) => s.vault);
  const activeFilePath = useAppStore((s) => s.activeFilePath);
  const commandPaletteOpen = useAppStore((s) => s.commandPaletteOpen);
  const setVault = useAppStore((s) => s.setVault);
  const setCommandPaletteOpen = useAppStore((s) => s.setCommandPaletteOpen);
  const setCenterView = useAppStore((s) => s.setCenterView);
  const setLeftPanel = useAppStore((s) => s.setLeftPanel);

  useEffect(() => {
    const theme = vault?.obsidianConfig.appearance.theme ?? 'obsidian';
    const isLight = theme === 'moon' || theme.includes('light');
    document.documentElement.classList.toggle('theme-light', isLight);
  }, [vault?.obsidianConfig.appearance.theme]);

  useEffect(() => {
    let el = document.getElementById('plugin-styles');
    if (!vault?.pluginStyles) {
      el?.remove();
      return;
    }
    if (!el) {
      el = document.createElement('style');
      el.id = 'plugin-styles';
      document.head.appendChild(el);
    }
    el.textContent = vault.pluginStyles;
  }, [vault?.pluginStyles]);

  const handleOpenVault = useCallback(async () => {
    const state = await window.vaultApi.openVaultDialog();
    if (state) setVault(vaultFromApi(state));
  }, [setVault]);

  const handleOpenVaultPath = useCallback(
    async (rootPath: string) => {
      const state = await window.vaultApi.openVaultPath(rootPath);
      if (state) setVault(vaultFromApi(state));
    },
    [setVault],
  );

  useEffect(() => {
    void window.vaultApi.getVaultState().then((state) => {
      if (state) setVault(vaultFromApi(state));
    });
    return window.vaultApi.onVaultChanged((state) => {
      setVault(state ? vaultFromApi(state) : null);
    });
  }, [setVault]);

  useEffect(() => {
    return window.vaultApi.onMenuOpenVault(() => {
      void handleOpenVault();
    });
  }, [handleOpenVault]);

  useEffect(() => {
    return window.vaultApi.onMenuDailyNote(() => {
      void openDailyNote();
    });
  }, []);

  useEffect(() => {
    return window.vaultApi.onMenuGraphView(() => {
      setLeftPanel('graph');
      setCenterView('graph');
    });
  }, [setLeftPanel, setCenterView]);

  useEffect(() => {
    return window.vaultApi.onMenuTogglePreview(() => {
      useAppStore.getState().cycleEditorMode();
    });
  }, []);

  useEffect(() => {
    return window.vaultApi.onMenuSync(() => {
      void window.vaultApi.runSync().catch((e) => {
        window.alert(e instanceof Error ? e.message : String(e));
      });
    });
  }, []);

  useEffect(() => {
    return window.vaultApi.onMenuPublish(() => {
      void window.vaultApi.exportPublish();
    });
  }, []);

  useEffect(() => {
    return window.vaultApi.onMenuBulkImport(() => {
      void (async () => {
        const sources = await window.vaultApi.pickMigrationSources();
        if (!sources.length) return;
        const dest = await window.vaultApi.pickMigrationDestParent();
        if (!dest) return;
        await window.vaultApi.bulkImportVaults(sources, dest, { migrateConfig: true });
      })();
    });
  }, []);

  useEffect(() => {
    if (!activeFilePath) return;
    void loadFileContent(activeFilePath);
  }, [activeFilePath]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'p') {
        e.preventDefault();
        setCommandPaletteOpen(true);
      }
      if ((e.metaKey || e.ctrlKey) && e.key === 's') {
        e.preventDefault();
        void saveActiveFile();
      }
      if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        void openDailyNote();
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'g') {
        e.preventDefault();
        setLeftPanel('graph');
        setCenterView('graph');
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'e') {
        e.preventDefault();
        useAppStore.getState().cycleEditorMode();
      }
      if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === 's') {
        e.preventDefault();
        void window.vaultApi.runSync().catch((err) => {
          window.alert(err instanceof Error ? err.message : String(err));
        });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [setCommandPaletteOpen, setCenterView, setLeftPanel]);

  if (!vault) {
    return (
      <>
        <MigrationWizard
          onOpenVault={handleOpenVault}
          onImported={(path) => void handleOpenVaultPath(path)}
        />
        {commandPaletteOpen && <CommandPalette onClose={() => setCommandPaletteOpen(false)} />}
      </>
    );
  }

  return (
    <>
      <AppShell onOpenVault={handleOpenVault} />
      {commandPaletteOpen && <CommandPalette onClose={() => setCommandPaletteOpen(false)} />}
    </>
  );
}
