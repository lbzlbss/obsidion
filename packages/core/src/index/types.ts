export interface LinkEdge {
  source: string;
  target: string;
  /** Unresolved wiki target string */
  rawTarget?: string;
}

export interface NoteIndexEntry {
  path: string;
  title: string;
  tags: string[];
  outgoing: string[];
  unresolved: string[];
}

export interface VaultIndex {
  notes: Record<string, NoteIndexEntry>;
  backlinks: Record<string, string[]>;
  /** Mentioned by basename but not linked with [[]] */
  unlinkedMentions: Record<string, string[]>;
  edges: LinkEdge[];
  tagIndex: Record<string, string[]>;
}
