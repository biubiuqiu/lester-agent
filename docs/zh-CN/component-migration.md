# Lester 组件迁移清单

优先使用 Astryx 的官方组件和视觉。组件库缺少对应能力时，核对官方 shadcn 或 AI Elements 的组件。勾选表示已核对页面实际入口、组件实现和交互验证。

## 1. 会话与执行过程

- [x] Web 普通任务及 Agent 设计会话共用的工具时间线。调用使用 ChatToolCalls、CodeBlock、Collapsible 和 Badge。已验证单次与成组调用、实时输出、刷新后的记录、错误及结果待确认、展开和键盘操作。
- [x] Electron 本地任务的工具时间线。通过运行 ID 和调用 ID 关联参数和结果。已验证历史、事件更新、错误、待确认和键盘焦点。云端任务沿用 Web 实现。
- [x] 任务活动状态、上下文整理、后台命令日志和恢复入口。使用 ChatSystemMessage、Spinner、Card、Collapsible、CodeBlock 和 Button。已验证后台日志分页、上下文状态、停止后的恢复入口及草稿。
- [x] 新任务、任务会话、Agent 编辑预览、个人助理和 Electron 本地会话使用 ChatLayout、ChatMessageList 和 ChatMessageBubble。任务会话的时间和操作使用 ChatMessageMetadata。Markdown 和代码使用 Astryx Markdown 与 CodeBlock。已验证复制、引用链接、流式转存只显示一份正文、重开历史保持阅读位置及未读确认。
- [x] 模型开始、流式输出、工具阶段和完成状态由 ChatSystemMessage、Spinner、ChatToolCalls 和 Badge 呈现。模型事件提供用户可见正文和执行状态，执行详情随相应事件显示。覆盖 transcript-density、app-tool-activity 和 Electron 本地流式用例。
- [x] 个人助理的设置弹层、任务回执、近况、记忆引用和回复状态。采用 Popover、Card、Collapsible 和 ChatSystemMessage。已验证窄屏、设置回退、原任务和助理草稿隔离、恢复回执及记忆引用。
- [x] 任务附件的待发送卡片、图片缩略图和已发送文件卡片。采用 Card、Thumbnail 和 Dialog。已验证预览后的焦点、重复和超大文件处理、草稿及短屏。
- [x] 写入区域。覆盖输入法、发送和停止、语音、上传、粘贴、附件预览和引用选择。通过桌面和窄屏的 ChatComposer、ChatComposerDrawer、文件选择、语音追加和引用交互测试。引用选择使用 Popover、SegmentedControl、Item 和 Badge。用例验证输入法确认、光标后缀、草稿、鼠标命中及列表文字边界。
- [x] 会话协作使用 Card、Collapsible、TabList、RadioList、CheckboxInput、TextArea 和 Button。审批、问答、计划、定时任务确认、消息队列、历史回执和执行详情均保留显式提交。approval-simplicity、permission-reviews、question-simplicity、plan-simplicity、queue-simplicity 和 run-interactions 验证权限范围、焦点、短屏、续填与拒绝重复提交。

## 2. 工作区与导航

- [x] 网页项目和会话侧栏使用 Astryx 搜索输入、操作按钮和 Popover，项目详情使用 TabList。recent-conversations、project-workbench、conversation-options 验证搜索、项目过滤和返回、菜单焦点及列表状态。
- [x] 工作区混合标签和加号菜单使用 Astryx Button 和 Popover。目录树使用 useTreeFocus 与文件行按钮，文件变化使用 Popover 和 Badge。桌面和窄屏已验证添加、关闭、键盘循环、焦点恢复、后台文件更新和输入草稿。
- [x] 文件预览、源码、差异、部署和成果使用 TabList、CodeBlock、Card、Badge、Popover 和 Dialog。workspace-tabs、file-review、runtime-files、interaction-details 和 project-workbench 验证隔离预览、下载、手动发布、结果刷新与阅读位置恢复。
- [x] 记忆管理和新手引导使用 Astryx Dialog。记忆历史使用 Collapsible 按需读取，引导进度使用 ProgressBar。已验证设置页与弹窗间的草稿、延迟返回的历史、引导流程与原生壳里的工作区。
- [x] 两个持久面板在宽屏为非模态，在窄屏进入浏览器模态层。personal-assistant、workspace-layout 和 workspace-tabs 验证切换尺寸、保留草稿、嵌套弹层、关闭后的焦点及终端连接。
- [x] Electron 本地项目组使用 Collapsible，工作区标签使用 TabList，文件和终端控制使用 Button、Selector 和 CodeBlock，设置窗口采用 Dialog。Windows 与 macOS 配置的渲染测试覆盖搜索中的临时展开、六语切换、模型编辑、键盘标签、隔离预览和 760 × 540 窗口内审批。

## 3. 业务表单与公共界面

- [x] 登录、账户、模型、语音、自动化、应用连接、Agent、Skill、上下文和个人记忆表单采用 TextInput、TextArea、NumberInput、Selector、CheckboxInput、RadioList、日期时间和 FileInput。模型设置流程使用 Stepper。需要原生表单值和选择器的 Web 字段采用 shadcn Native Select。已验证头像选择的方向键、裁剪确认、保存后继续编辑，以及六语切换保留草稿。
- [x] 账户和语言菜单、自动任务操作使用 DropdownMenu。任务用量、应用授权范围、记忆来源和文档目录使用 Collapsible。已验证菜单键盘操作、按需读取、六语自动任务、取消和返回草稿。
- [x] 业务页面使用 Button、Collapsible、Card、Banner、Spinner、EmptyState 和 Dialog。admin-experience、automations、app-connections、speech-admin 和 ui-journeys 验证保存失败、读取失败重试、成功反馈、进度和空列表。
- [x] 官网及帮助页面的示例结果切换、代码块、移动导航和文档展开使用 TabList、RadioList、CodeBlock 和 Collapsible。home-interactions、docs-navigation 和 i18n 覆盖键盘、禁用脚本、旧书签及六语页面。外链使用浏览器导航语义。
- [x] 通用图标采用 Astryx、Lucide 和 Phosphor。Lester 标志、功能插画和第三方标志继续使用对应品牌资产。会话的气泡、工具、代码和动效使用 Astryx Neutral 基础样式。保留窄屏尺寸、应用排布及品牌主题令牌。通过 i18n、language-menu、design-system 和 Electron 六语测试。
- [x] 已核对系统菜单、登录、系统权限、PTY 与隔离预览的边界，详见下节。Electron 使用两种平台配置验证，移动端使用 Android 和 iOS WebView 桥接配置验证。

## 组件与平台边界

- 每个工作区文件标签都有独立的关闭按钮。Astryx Tab 的末尾内容位于标签按钮内部，因此工作区用两个并列的 Astryx 按钮，并维护 tablist 的选择、方向键和 Delete 行为。普通页签采用 TabList 和 Tab。
- 文件目录树通过 useTreeFocus 管理焦点。Lester 在展开时请求目录并保存展开路径，继续由工作区管理受控展开状态。Astryx Core 0.7.17 的 TreeList 接受初始展开状态。
- 工作区和个人助理面板各自保留一棵持久 DOM。宽屏下打开非模态面板，窄屏下使用浏览器的模态顶层。它们在切换宽度或最小化时保留编辑器、终端连接与预览。普通表单窗口、记忆窗口和引导均使用 Astryx Dialog。
- Electron 的系统菜单和目录选择由主进程提供。iOS 的 WKWebView 和 Android 的 WebView 承载同一套聊天组件，系统负责登录回调与麦克风授权。终端由 xterm 接收键盘，文件预览使用隔离的 iframe。原生壳回归使用浏览器桥接测试数据。
- Electron 设置侧栏使用 Astryx Button 和纵向页签语义，保留上下方向键。当前 Astryx TabList 的页签模式按横向管理键盘。工作区横向页签使用 TabList。
- `/design-system.html` 是 build-design-system 打包的离线设计规范。主题演示和控件样本面向单文件、无外部请求和无脚本的阅读场景，线上产品和公开演示的交互通过 React 组件提供。
- 官网、Web 工作区和 Electron 内容区加载 Neutral 随包提供的 Figtree 字体，并采用主题的正文、标题和代码字体。中文、日文和韩文由系统字形回退覆盖。macOS 窗口壳沿用系统字体。

## 验收

- [x] 已采集并复核工具调用、引用列表、审批、计划、任务用量、成果菜单、工作区标签、模型设置和移动壳截图。Electron 渲染截图分别使用 Windows 和 macOS 配置，覆盖模型保存失败后输入保留与错误反馈。截图使用测试数据。
- [x] Web 生产构建、Lint、107 项单元测试和六语文案检查通过。桌面和移动 Chromium 共 592 个场景，全量回归 572 项通过，其余 20 项在修复后基于最新生产构建复测通过。另复测了模型设置、自动化、首次任务及移动端的自动成果预览。
- [x] Electron 组件构建、静态检查和 66 项单元测试通过。Windows 与 macOS 配置分别在三个窗口尺寸下运行 Chromium 渲染层测试。iOS 与 Android 验收使用 WebView 桥接测试数据。
- [x] Neutral 字体和样式更新后，40 项 Web 专项回归及 Windows、macOS 渲染检查通过。浏览器验证了官网标题和桌面编辑器的字体设置，以及 Figtree 字体文件实际加载。

本次工具调用检查使用 Astryx Core 0.7.17 的 ChatToolCalls。AI Elements 的 Tool 采用审批、运行、成功、拒绝和错误状态。对已有工具调用未确认和中断结果，使用 Astryx 的 Collapsible 和 Badge 展示真实状态。

[Astryx Chat](https://github.com/meta/astryx/tree/main/packages/core/src/Chat) · [AI Elements Tool](https://github.com/vercel/ai-elements/blob/main/packages/elements/src/tool.tsx)
