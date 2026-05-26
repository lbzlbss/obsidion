import { useAppStore } from '../store/app-store';

export async function loadFileContent(path: string): Promise<void> {
  const content = await window.vaultApi.readFile(path);
  useAppStore.getState().setEditorContent(content, false);
  useAppStore.setState({ isDirty: false });
}

export async function saveActiveFile(): Promise<void> {
  const { activeFilePath, editorContent, isDirty } = useAppStore.getState();
  if (!activeFilePath || !isDirty) return;
  useAppStore.getState().setSaving(true);
  try {
    await window.vaultApi.writeFile(activeFilePath, editorContent);
    useAppStore.setState({ isDirty: false });
  } finally {
    useAppStore.getState().setSaving(false);
  }
}

export async function createAndOpenNote(folderPath?: string): Promise<void> {
  const rel = await window.vaultApi.createNote(folderPath);
  useAppStore.getState().openFile(rel);
}

export async function openDailyNote(): Promise<void> {
  const rel = await window.vaultApi.createDailyNote();
  useAppStore.getState().openFile(rel);
}

export async function insertTemplate(templateName: string): Promise<void> {
  const content = await window.vaultApi.readTemplate(templateName);
  const { editorContent, activeFilePath } = useAppStore.getState();
  if (!activeFilePath) {
    await createAndOpenNote();
  }
  const merged = editorContent.trim() ? `${editorContent}\n\n${content}` : content;
  useAppStore.getState().setEditorContent(merged);
}

export async function restoreSnapshot(snapshotId: string): Promise<void> {
  const path = useAppStore.getState().activeFilePath;
  if (!path) return;
  await window.vaultApi.restoreRecovery(path, snapshotId);
  await loadFileContent(path);
}
