export interface VaultEntry {
  path: string;
  name: string;
  isDirectory: boolean;
  children?: VaultEntry[];
}

export interface VaultTreeNode {
  path: string;
  name: string;
  isDirectory: boolean;
  children: VaultTreeNode[];
}
