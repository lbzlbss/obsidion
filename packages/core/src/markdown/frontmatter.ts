export interface FrontmatterResult {
  attributes: Record<string, unknown>;
  body: string;
}

export function extractFrontmatter(content: string): FrontmatterResult {
  if (!content.startsWith('---\n')) {
    return { attributes: {}, body: content };
  }

  const end = content.indexOf('\n---\n', 4);
  if (end === -1) {
    return { attributes: {}, body: content };
  }

  const yamlBlock = content.slice(4, end);
  const body = content.slice(end + 5);
  const attributes: Record<string, unknown> = {};

  for (const line of yamlBlock.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const colon = trimmed.indexOf(':');
    if (colon === -1) continue;
    const key = trimmed.slice(0, colon).trim();
    let value: unknown = trimmed.slice(colon + 1).trim();
    if (typeof value === 'string' && value.startsWith('"') && value.endsWith('"')) {
      value = value.slice(1, -1);
    } else if (value === 'true') value = true;
    else if (value === 'false') value = false;
    else if (/^\d+$/.test(String(value))) value = Number(value);
    attributes[key] = value;
  }

  return { attributes, body };
}
