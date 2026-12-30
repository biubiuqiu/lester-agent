# 设计规范与 Token

[文档目录](README.md) · [项目首页](../../README.zh-CN.md) · [English](../design-system.md)

Lester 将品牌、语义颜色、字体、间距、圆角、动效、图标和共享控件状态集中到一份可浏览的 HTML 中。调整风格时，先在规范页评审，再验证实际界面。

默认方向是 **Graphite 暖石墨**：用户于 2026-11-04 选定首轮配色中的第 4 张，以暖白表面（`#FAF9F6`）、石墨色操作（`#373735`）、暖石色／象牙色折叠 L 和香槟金折叠面与终端箭头（当前箭头 `#E9B85B`）组成。规范页中的 Jade、Indigo 保留为本地比较方案，不会新增产品主题偏好，也不会更改用户的任务、草稿、权限或模型配置。

## 打开规范页

- 在运行中的部署访问 `/design-system.html`，例如 [http://localhost:13000/design-system.html](http://localhost:13000/design-system.html)。
- 离线评审时，下载或用浏览器打开 [`frontend/public/design-system.html`](../../frontend/public/design-system.html)。SVG、样式和 Token 数据均已内嵌，不依赖 CDN 或应用 API。
- 页面包含 Token 角色与值、局部配色预览、Logo 和图标尺寸、图标搜索、共享组件状态、对比度信息、复制与导出、参考来源及本轮迁移范围。示例控件只执行本地设计评审操作。

这是开发设计参考，与 `/docs` 下的六语言产品帮助分开维护。

## 源文件与生成物

| 层级 | 维护位置 | 用途 |
| --- | --- | --- |
| Token 单源 | [`frontend/src/design/tokens.json`](../../frontend/src/design/tokens.json) | 共享取值及其设计角色；统一改风格时先修改这里。 |
| Token 核心 | [`frontend/scripts/design-token-core.mjs`](../../frontend/scripts/design-token-core.mjs) | 解析数据并提供共用的生成能力。 |
| 构建脚本 | [`frontend/scripts/build-design-system.mjs`](../../frontend/scripts/build-design-system.mjs) | 生成 CSS 与独立规范页。 |
| 生成的 CSS | [`frontend/src/app/design-tokens.css`](../../frontend/src/app/design-tokens.css) | 供前端使用的 CSS 自定义属性。 |
| 生成的规范页 | [`frontend/public/design-system.html`](../../frontend/public/design-system.html) | 可离线打开、方便评审的单文件 HTML。 |
| 产品图形 | [`frontend/src/components/product-glyph.tsx`](../../frontend/src/components/product-glyph.tsx) | 类别、Agent 与 Skill 的 SVG 家族。 |
| 操作图标 | [`frontend/src/components/action-icons/`](../../frontend/src/components/action-icons/) | 各页面共用的控件图形。`theme.tsx` 将 Astryx 组件内置图标映射到同一套图形。 |
| 品牌源图 | [`frontend/src/components/brand-mark-art.tsx`](../../frontend/src/components/brand-mark-art.tsx) | 产品、规范页与 favicon 共用的几何与颜色角色。 |
| 生成的 Logo | [`frontend/src/app/icon.svg`](../../frontend/src/app/icon.svg) | 由同一套品牌取值生成，供浏览器直接加载的 favicon；应用使用同源内嵌 SVG。 |

原始色板先映射到表面、文字、边框、强调色、状态色等语义角色，再由组件使用这些角色。这样换配色时能追踪来源，不需要在各页替换看起来相近的色值。规范页展示项目实际使用的 Token 名称，示例中不要另写一套独立数值。

不要直接手改生成的 CSS、HTML 或 Logo 颜色。应修改源数据或生成逻辑，再统一构建。

## 修改与验证

从仓库根目录运行：

```bash
cd frontend
pnpm design:build
pnpm design:check
pnpm lint
pnpm build
```

`design:build` 更新生成物；`design:check` 检查提交的生成物是否与当前输入一致。修改 Token、图形或规范页生成逻辑后，都要执行检查。

调整设计时：

1. 先明确要改的语义角色。品牌强调色、危险操作和错误状态各有自己的用途。
2. 修改源数据或对应 SVG 几何，然后执行上述命令。
3. 检查实际文字与背景组合、默认／悬停／按下／禁用／聚焦状态，以及 Logo 在浅底和深底上的表现。对比度应按真实取值计算。
4. 同时查看 16、20、24px 和大尺寸图标，并验证桌面页面与窄屏手机；大图标墙不能代替小尺寸检查。
5. 用已有浏览器 fixture 验证受影响控件、键盘焦点和草稿返回路径。规范页中的示例不代表真实模型或应用连接已经验证。

## 图标与品牌规则

- 类别图形采用 24 单位网格和分层填充形体；操作图标保留 1.7 单位基准描边，统一圆端点和转角。16/20px 简化次级细节，避免把复杂插画一直等比缩小。
- 个人项目、普通项目、会话和成果分别使用共享 SVG；个人项目以文件夹内的人物轮廓识别，普通目录仍使用文件类型图标。菜单、引用和项目页使用相同的图形来源，官网演示复用正式 Logo。
- 类别颜色用于识别对象，不代表任务结果：普通文档、模型图标不表示任务已经验收。安装、审批等提示仍独立显示，并来自真实状态。
- 类别标识按 P0 质量要求处理：使用清楚的填充轮廓、克制的渐变和各自的对象配色，例如暖金项目、蓝色会话／文档、紫色成果／Skill、青绿分析／网页、珊瑚色记忆／个人资料。类别配色独立于暖石墨界面主题；操作和状态控件保持清晰，第三方提供商标记与用户身份内容保留自身含义。
- Logo 保留折叠 **L** 与终端箭头，深石墨色底配象牙色竖面和更鲜明的香槟金折叠面／箭头。颜色来自统一品牌 Token；状态色继续保留独立含义。
- 图标旁保留真实文字标签；装饰性 SVG 不进入可访问名称，也不引入远程素材请求、任务执行或权限。

## Astryx 组件

组件选择与验收进度见[组件迁移清单](component-migration.md)。

官网工作区入口、登录表单、工作区操作和设置页面使用 Astryx Core 0.7.17 与 Neutral 主题。按组件子路径导入。网页中参与表单提交或焦点恢复的操作使用 `ActionButton`，标签沿用现有语言词典。品牌配色、页面布局和产品图标由 Lester 定义。

网页任务会话、个人助理、Agent 创建助手和桌面本地会话共用 Astryx 的 ChatComposer、ChatMessageList、ChatMessage 和 ChatMessageBubble。输入区支持原生文本选区、输入法和草稿处理。任务附件和引用显示在输入框的抽屉中。工具调用直接出现在时间线上，使用 ChatToolCalls 展示单次调用或调用组，用 CodeBlock 展开展示输入和已返回的输出。工具中断或结果待确认时使用 Collapsible 和 Badge 保留准确的状态。审批、计划和成果使用 Card，操作按钮和表单字段使用 Button 与 Field。

桌面端在启动、打包和渲染测试前将控件编译为本地资源，表单与 IPC 负责提交操作。独立规范页展示 Lester 设计变量和图标。实际组件可以在 `/login`、`/app/new` 和桌面设置中查看。[Astryx 项目](https://github.com/meta/astryx)

### 阅读流式回复

输出中的回答、保存后的回答与输入框共用同一列宽。分栏变窄时，代码和表格在消息内滚动。用户短消息按实际内容收窄。工具运行时，最新描述在原位提示进度，正文开始后停止动效。展开可查看输入参数。结束后自动收起，有可用时长时显示耗时。

新文字由 Astryx Markdown 渐显，动效仅用于正在输出的回答。不叠加打字计时器，不重播前文。用户上滑阅读时保留当前位置。系统开启减少动态效果后，直接显示收到的文字，进度描述保持静止。

## 本轮覆盖范围

本轮抽取的是基础样式、共享控件样式和 SVG 表达。规范页会说明哪些值已连接产品，不能将它描述为全部历史 CSS 色值都已迁完。

会话和侧栏尺寸、各领域布局、终端与代码高亮配色、第三方标识、用户文档，以及隔离的 HTML 预览仍有自己的边界。继续迁移某个表面时，应先映射语义角色，再验证该表面，不做全局色值机械替换。

部署中的规范页用于设计评审，不新增工作区路由或全局主题开关。此类视觉更新需要重建 Web，不增加数据库迁移或后端配置。

## 调研依据

参考已核实的 Lucide、Phosphor、Fluent System Icons、Radix Colors 和 IBM Carbon 官方资料。固定版本、可观察规则、旧版 Lester 的问题及证据边界见[研究记录](../../research/lester-design-system/README.md)。记录明确区分来源事实与本项目设计决定，不将参考资料描述为已完整采用这些设计系统。

彩色图形维护于 `frontend/src/components/glyph-art/`，全部取色来自同一 JSON 的 `glyph-*` Token。小尺寸会删减次级细节；渐变 ID 按实例唯一生成，导出 SVG 时固化颜色并保留文件内部渐变引用。
