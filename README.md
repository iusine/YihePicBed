# YihePicBed

基于 GitHub 仓库的图床管理工具：用 GitHub REST API 把图片存进仓库，再通过 jsDelivr CDN 生成可外链的图片地址。

> 纯前端单页应用（Vue 3 + Element Plus + vue-router 4 + Vite），**没有后端服务**。
> GitHub Token 和所有配置只保存在浏览器 localStorage，图片处理（压缩 / 转 Base64 / 水印）全部在本机完成。

## 功能

左侧固定导航，默认进入「图床管理」（`#/manage`）。

| 页面 | 路由 | 说明 |
| --- | --- | --- |
| 图床配置 | `#/setting` | 填写 GitHub Token 并查询用户；设置图片直链使用的 CDN 站源（默认 `jsd.onmicrosoft.cn`） |
| 图床管理 | `#/manage` | 选择仓库 / 目录浏览图片；拖拽或点击上传；新建目录；多选移动文件（含拖到文件夹 / 面包屑移动）；复制 CDN、Markdown 链接；删除；最近上传排在最前；自动恢复上次的仓库与目录 |
| 使用帮助 | `#/help` | 创建仓库 → 生成 Token → 配置上传的三步图文指引 |
| 工具箱 · 图片压缩 | `#/toolbox/compress` | 本地批量压缩，可输出 WebP / JPEG / PNG，调节质量并批量下载 |
| 工具箱 · 图片转 Base64 | `#/toolbox/base64` | 批量把图片转成 Base64，可复制或下载 `.txt` |
| 工具箱 · 图片水印 | `#/toolbox/watermark` | 文字水印，可调字号 / 颜色 / 透明度 / 位置，导出 PNG 或 JPEG |

侧边栏底部可切换主题：浅色 / 深色 / 自动（跟随系统）。

## 技术栈

- Vue 3（Options API + 单文件组件）
- Element Plus（组件按需引入，暗色主题变量）
- vue-router 4（Hash 模式）
- Vite 8 + `@vitejs/plugin-vue`
- axios（调用 `https://api.github.com`，超时 30s，配合 NProgress 进度条）
- viewer.js / v-viewer（图片预览）、Sass

## 环境要求

- Node.js `>= 20.19.0`（`package.json` 的 `engines` 字段；已在 Node 26 上验证）
- 现代浏览器（Chrome / Edge / Firefox 等）

## 快速开始

```bash
# 安装依赖（postinstall 会预先构建依赖缓存，首次启动更快）
npm install

# 启动开发服务器（默认 http://localhost:9001，会自动打开浏览器）
npm run dev
# 与 dev 等价的别名
npm run serve
```

无需自动打开浏览器时，设置环境变量 `DSH_NO_OPEN=1`。

```bash
# 生产构建，产物输出到 dist/
npm run build

# 本地预览构建产物
npm run preview
```

## 项目结构

```
src/
├─ api/github.js        # GitHub API 封装（内容增删查、Git Data API 批量移动）
├─ components/          # SvgIcon、DropZone 等公共组件
├─ layout/index.vue     # 侧边栏导航、主题切换
├─ router/index.js      # 路由表（页面懒加载）
├─ styles/index.scss    # 全局主题变量与通用样式
├─ utils/               # 请求、复制、图片处理、指令、主题等工具
├─ views/               # 图床配置 / 图床管理 / 帮助 / 404 / 工具箱
├─ icons/               # SVG 图标（由 Vite 插件生成雪碧图）
└─ main.js              # 应用装配入口
```

工程约定：

- `@` 指向 `src/`
- 模板中的 `el-*` 组件由 `unplugin-vue-components` 自动按需引入，样式随组件注入
- `src/icons/svg/*.svg` 由 `vite.config.js` 里的 `svgSpritePlugin` 注入为 `<symbol>` 雪碧图，模板中使用 `<svg-icon icon-class="xxx" />`

## 本地数据

所有配置都存储在当前浏览器，不会上传到第三方服务器：

| localStorage key | 内容 |
| --- | --- |
| `githubToken` / `githubUserInfo` | GitHub Token 与用户信息 |
| `cdnBaseUrl` | 当前 CDN 站源 |
| `phRepo` / `phPath` | 上次选择的仓库与目录 |
| `phUploadTimes` | 本机记录的上传时间（用于排序） |
| `ph-theme` | 主题偏好（light / dark / system） |

清除浏览器站点数据即可重置全部配置。

## 文档

- [网站开发文档](docs/DEVELOPMENT.md)：技术栈、架构、模块实现、工程配置与扩展指南（面向开发者）
- [用户操作手册](docs/USER-MANUAL.md)：建仓库、配 Token、上传图片与工具箱的完整图文指引（面向使用者）

## License

MIT，详见 [LICENSE](LICENSE)。
