# 演示视频与章节

[文档目录](README.md) · [项目首页](../../README.zh-CN.md) · [English](../walkthrough.md)

当前界面截图与早期操作视频。截图和视频均使用受控示例数据。

## 本章目录

- [当前界面](#当前界面)
- [操作演示](#操作演示)

## 当前界面

### 预览任务成果

打开成果的文件标签查看页面效果，切换到「源码」可以阅读原文件。预览保持打开时，可以在对话中继续写追问。

![网页任务会话和输入框旁边的 HTML 成果预览](../media/workspace-preview.webp)

### 在手机上查看工具调用

点开会话中的工具调用可查看输入和已有输出。实时输出更新时，输入框保留你的草稿。

<img src="../media/mobile-tool-call.webp" width="360" alt="手机任务会话中展开的运行中命令，显示输入与输出">

### 在任务旁打开个人助理

点击 **Lester** 查看回复和管理记忆。宽屏下可把助理留在任务工作区旁边。

![任务工作区旁边打开的个人助理面板](../media/personal-assistant.webp)

### 在 Electron 中预览本地成果

打开「工作区」，在「文件」里选中 HTML 即可预览本地成果。截图使用 Chromium 中的 Windows 渲染配置与测试桥接。

![Electron 本地任务会话旁边的文件列表和 HTML 预览](../media/desktop-workspace.webp)

截图来源和复现命令见[媒体维护说明](../media/README.md#current-screenshots)。

## 操作演示

[![Lester 操作演示：成果预览、云端任务与用量](../media/lester-walkthrough.gif)](../media/lester-walkthrough.mp4)

[观看完整视频 · 97 秒](../media/lester-walkthrough.mp4) · [静态预览](../media/lester-walkthrough.png)：加号添加材料、右侧模型选择、Agent 主动进入 Plan 后审阅批准、运行中排队与补充要求、多标签 HTML 预览与源码、文件修改审阅、会话回顾与上下文概览、跨会话云端任务与待处理筛选、后台命令状态、耗时与 Token 用量，以及关闭标签页后的草稿恢复。

演示录制自当时的生产前端，采用受控 REST/SSE 示例数据，中文界面、英文字幕、无配音。视频持续标明示例任务，不代表真实模型生成速度；Agent 进入 Plan 的判断也由示例脚本模拟；排队和补充要求在示例中保持待处理状态。云端任务状态、后台命令计数、耗时与用量同样为示例记录，已报告值、估算值和缺失输出分开展示，不代表实时测量或费用。GIF 摘录成果预览、云端任务和用量详情，点击观看完整视频。[录制脚本与更新方法](../media/README.md)。

录像早于当前组件主题和独立个人助理面板。现在可通过「最近会话 → 任务状态」查看跨会话任务。

---

[← 移动客户端](mobile.md)
