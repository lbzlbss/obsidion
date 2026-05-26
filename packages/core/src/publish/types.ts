export interface PublishConfig {
  siteName: string;
  includeTags: string[];
  excludeFolders: string[];
}

export const DEFAULT_PUBLISH_CONFIG: PublishConfig = {
  siteName: 'My Vault',
  includeTags: [],
  excludeFolders: ['.trash', 'templates'],
};

export interface PublishResult {
  outputPath: string;
  pageCount: number;
  publishedAt: string;
}
