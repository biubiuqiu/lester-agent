# 演示视频与章节

[文档目录](README.md) · [项目首页](../../README.zh-CN.md) · [English](../walkthrough.md)

## 操作演示

[![输入七天客流，生成并打开交互式 HTML 周报](../media/lester-walkthrough.gif)](../media/lester-walkthrough.mp4)

[观看或下载 62 秒视频（MP4）](../media/lester-walkthrough.mp4) · [静态预览](../media/lester-walkthrough.png)

2026 年 12 月 19 日使用中文版网页实录。演示账号提供了七天的示例客流，DeepSeek Flash 在 Docker 云电脑里调用工具，生成了一个可独立打开的 HTML 文件。任务实际耗时 6 分 9 秒。视频无声，剪短了等待时间，部分操作加速播放。

| 时间 | 操作 |
| --- | --- |
| 00:00 | 输入七天的到店人数，请 Lester 制作交互图表。 |
| 00:10 | 查看工具进度，了解 Lester 正在写入和检查什么。 |
| 00:22 | 阅读回复，点击下方的 HTML 文件打开周报。 |
| 00:29 | 拖动分隔线调整预览宽度，收起左侧会话栏。 |
| 00:39 | 点击周四和周六的柱子，对比 68 人和 126 人的详情。 |
| 00:50 | 切到源码查看 HTML，再回到图表预览。 |

## 当前界面

### 预览任务成果

点击回复下方的文件，在工具栏切换「预览」和「源码」。桌面浏览器中可以拖动分隔线调整宽度，双击恢复默认宽度。

![左侧为任务和回复，右侧为周六到店人数的交互图表](../media/workspace-preview.webp)

### 在手机上查看工具调用

点击回复上方的思考耗时，展开单条工具调用即可看到输入参数。这次任务里有几次检查失败，智能体调整后重新执行，最终交付了周报。

### 打开个人助理

在手机上点击顶栏的 Lester 图标打开独立的个人助理。点击右上角的减号即可回到任务。

| 工具调用输入 | 个人助理 |
| --- | --- |
| <img src="../media/mobile-tool-call.webp" width="340" alt="展开第一条命令，查看输入参数"> | <img src="../media/personal-assistant.webp" width="340" alt="手机上的个人助理，包含记忆、设置和最近工作"> |

### 在 Electron 中预览本地成果

打开「工作区」，在「文件」中选择 HTML 文件。这张独立的桌面端示例截图使用测试数据、Chromium 的 Windows 渲染配置和测试桥接。

![Electron 本地任务会话旁边的文件列表和 HTML 预览](../media/desktop-workspace.webp)

[快速开始](getting-started.md) · [录屏与截图方法](../media/README.md)

---

[← 移动客户端](mobile.md)
