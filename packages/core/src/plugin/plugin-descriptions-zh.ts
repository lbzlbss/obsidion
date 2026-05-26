/** 常见社区插件中文简介（id → 描述） */
const PLUGIN_DESCRIPTIONS_ZH: Record<string, string> = {
  'calendar': '在库中查看日历，管理日程与日记。',
  'dataview': '把笔记当作数据库，用查询语法生成表格与列表。',
  'templater-obsidian': '高级模板引擎，支持脚本与动态变量。',
  'obsidian-tasks-plugin': '在笔记中管理任务、截止日期与重复规则。',
  'kanban': '用看板视图组织笔记与任务。',
  'excalidraw': '在库内手绘图表、流程图与白板。',
  'advanced-tables': '增强 Markdown 表格编辑体验。',
  'table-editor-obsidian': '可视化编辑 Markdown 表格。',
  'outliner': '大纲式列表编辑，便于缩进与移动条目。',
  'periodic-notes': '按日/周/月/年创建周期性笔记。',
  'daily-notes': '快速打开或创建今日日记。',
  'homepage': '自定义启动页与快捷入口。',
  'quickadd': '快速捕获想法、模板与宏命令。',
  'metaedit': '批量编辑笔记元数据（YAML 属性）。',
  'tag-wrangler': '重命名、合并与管理标签。',
  'folder-note-plugin': '为文件夹创建说明页（文件夹笔记）。',
  'recent-files-obsidian': '最近打开文件列表。',
  'workspaces-plus': '增强工作区切换与布局管理。',
  'obsidian-git': '用 Git 版本控制备份与同步笔记库。',
  'remotely-save': '将库同步到 S3、WebDAV 等远程存储。',
  'copilot': '在库内与 AI 对话、总结与改写笔记。',
  'smart-connections': '基于语义的笔记关联与搜索。',
  'omnisearch': '全文与 PDF 等内容的增强搜索。',
  'various-complements': '编辑时自动补全链接、别名与词汇。',
  'obsidian-style-settings': '为支持的主题与插件提供可视化样式设置。',
  'customjs': '在库中运行自定义 JavaScript 脚本。',
  'buttons': '在笔记中插入可点击按钮触发操作。',
  'slides-extended': '用 Markdown 制作演示幻灯片。',
  'pdf-plus': '增强 PDF 批注、高亮与反向链接。',
  'zotero-integration': '导入 Zotero 文献与高亮到笔记。',
  'citation-plugin': '管理参考文献与引用格式。',
  'obsidian-languagetool-plugin': '语法与拼写检查（LanguageTool）。',
  'nldates-obsidian': '自然语言解析日期与时间。',
  'calendarium': '在笔记中展示历法、节日等信息。',
  'heatmap-calendar': '用热力图展示日记或习惯记录。',
  'obsidian-mind-map': '将笔记以思维导图形式展示。',
  'juggl': '图形化探索笔记之间的链接关系。',
  'breadcrumbs': '自定义层级与结构化导航。',
  'supercharged-links-obsidian': '根据元数据自定义内部链接样式。',
  'obsidian-icon-folder': '为文件夹与文件设置图标。',
  'obsidian-projects': '以项目视图管理多笔记工作流。',
  'obsidian-kanban': '看板视图（官方 Kanban 插件）。',
  'longform': '长篇写作：分章节组织与统计进度。',
  'obsidian-excalidraw-plugin': 'Excalidraw 白板集成。',
  'hello-world': '示例插件：注册一条测试命令。',
};

const PHRASE_MAP: Array<[RegExp, string]> = [
  [/calendar/i, '日历与日程相关'],
  [/template/i, '模板与内容复用'],
  [/task/i, '任务管理'],
  [/graph|view/i, '视图与可视化'],
  [/sync|backup/i, '同步或备份'],
  [/search/i, '搜索与检索'],
  [/table/i, '表格编辑'],
  [/tag/i, '标签管理'],
  [/pdf/i, 'PDF 相关'],
  [/git/i, 'Git 版本控制'],
  [/ai|gpt|copilot/i, 'AI 辅助'],
  [/kanban|board/i, '看板布局'],
  [/outline/i, '大纲编辑'],
  [/daily\s*note/i, '日记'],
  [/plugin/i, 'Obsidian 插件'],
];

export function isMostlyChinese(text: string): boolean {
  const cjk = (text.match(/[\u4e00-\u9fff]/g) ?? []).length;
  return cjk > 0 && cjk / Math.max(text.length, 1) > 0.2;
}

/**
 * 将社区插件英文描述转为中文展示文案。
 */
export function localizePluginDescription(
  id: string,
  name: string,
  descriptionEn?: string,
): string {
  const en = descriptionEn?.trim() ?? '';
  if (PLUGIN_DESCRIPTIONS_ZH[id]) return PLUGIN_DESCRIPTIONS_ZH[id];
  if (en && isMostlyChinese(en)) return en;

  if (en) {
    const hints: string[] = [];
    for (const [re, zh] of PHRASE_MAP) {
      if (re.test(en) && !hints.includes(zh)) hints.push(zh);
    }
    if (hints.length > 0) {
      return `「${name}」：${hints.slice(0, 3).join('、')}。`;
    }
  }

  return `「${name}」：Obsidian 社区插件，安装后可在命令面板中尝试使用（兼容性因插件而异）。`;
}

export function localizeCatalogSource(source: 'remote' | 'cache' | 'offline'): string {
  switch (source) {
    case 'remote':
      return '网络';
    case 'cache':
      return '本地缓存';
    case 'offline':
      return '离线缓存';
    default:
      return source;
  }
}
