# Obsidion — Desktop MVP

本地优先的 Obsidian 风格知识库桌面端 **Obsidion**（Electron + React + CodeMirror 6）。

## 功能（M1 MVP）

- 打开本地文件夹作为 Vault
- 文件树浏览、搜索过滤
- Markdown 编辑（行号、历史、Ctrl+S 保存）
- 多标签页
- `[[Wiki Links]]` 出链解析与跳转
- 大纲（当前笔记标题）
- 命令面板（Ctrl+P）：新建/保存/打开笔记
- 文件监视（chokidar）自动刷新树
- 暗色 Obsidian 风格 UI

## 功能（M2）

- 全库索引：反链、未链接提及、标签
- 关系图谱：全局 / 局部（`Ctrl+G`）
- 今日日记：`Ctrl+Shift+D`，配置 `.obsidion/settings.json`
- 模板插入：`templates/` + `{{date}}` 变量
- 文件恢复：保存前自动快照

## 项目结构

```
obsidion/
├── apps/desktop/     # Electron 主进程 + 渲染进程
├── packages/core/    # Vault 树、Wiki 链接、Frontmatter 解析
└── sample-vault/     # 示例库（可选）
```

## 环境要求

- Node.js >= 18（当前已在 **22.12.0** 验证通过；Node 16 无法构建）
- Windows / macOS / Linux

## 快速开始

```bash
cd obsidion
npm install
npm run dev
```

构建生产包：

```bash
npm run build
```

## 快捷键

| 快捷键 | 功能 |
|--------|------|
| Ctrl+O | 打开库（菜单） |
| Ctrl+P | 命令面板 |
| Ctrl+S | 保存当前笔记 |
| Ctrl+G | 关系图谱 |
| Ctrl+Shift+D | 今日日记 |
| Ctrl+E | 切换编辑模式 |
| Ctrl+Shift+S | 立即同步 |
| 文件 → Import Obsidian vaults | 批量导入库 |

## 功能（M3）

- **Live Preview**：源码 / 分屏 / 预览（`Ctrl+E` 或标签栏按钮）
- **`.obsidian` 兼容**：读取 `appearance.json`、`core-plugins.json`
- **社区插件扫描**：列出 `.obsidian/plugins` 的 manifest（不执行代码）
- **性能**：增量内存索引、保存时不全库扫描、图谱仅在可见时动画

## 功能（M4）

- **增强预览**：`> [!note]` callout、`![[嵌入]]`（最多 3 层嵌套）
- **文件夹同步**：本地目录双向镜像（`.obsidion/sync.json`，`Ctrl+Shift+S`）
- **插件运行时**：VM 加载 `.obsidian/plugins/*/main.js`，`api.registerCommand`
- **静态发布**：导出 HTML 站点（设置面板或命令面板）
- **示例**：`sample-vault/.obsidian/plugins/hello-world/`

## 功能（M5 — Obsidian 迁移与插件生态）

- **批量迁移**：多选 Obsidian 库 → 复制到目标目录（含 `.obsidian`、附件）
- **就地迁移**：打开库时自动将日记/模板配置写入 `.obsidion/settings.json`
- **社区插件目录**：同步官方 `community-plugins.json`（缓存 6 小时）
- **一键安装**：从 GitHub Release 下载 zip 安装到 `.obsidian/plugins/`
- **插件 API 兼容层**：`require('obsidian')` 提供 `Plugin`、`Notice`、`Setting` 等 stub
- **styles.css**：已启用插件样式注入预览

> 复杂插件（编辑器扩展、Canvas、需要完整 `app.workspace` 的插件）仍可能无法运行，属渐进兼容。

## 路线图

- M6+：云端 Sync E2EE、完整 Plugin API、Canvas / Bases

## 许可

仅供学习与内部使用；非 Obsidian 官方产品。
