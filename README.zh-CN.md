# Lester

**Lester 给你一台云电脑。**

Lester 是一个可以自己部署的开源 AI 工作区。在聊天里交代任务，智能体会在云电脑上执行命令、写入文件。你可以在对话旁边打开结果，边看边提修改意见。每个任务有独立目录，下次回来还能接着做。

[English](README.md) · [快速启动](#快速启动) · [操作演示](#操作演示) · [文档目录](docs/zh-CN/README.md) · [研究目录](research/README.md) · [问题反馈](https://github.com/biubiuqiu/lester-agent/issues)

## 操作演示

[![从七天的到店人数开始，跟随回复打开书店的交互周报](docs/media/lester-walkthrough.gif)](docs/media/lester-walkthrough.mp4)

书店哪天最忙？把七天的示例数据发给 Lester，看它分析客流，再打开生成的交互式 HTML 周报。录屏使用独立演示账号和真实模型，剪短了等待时间，部分操作经过变速。

[书店周报 · 1 分 23 秒](docs/media/lester-walkthrough.mp4) · [发送与渐进回复 · 19 秒原速](docs/media/lester-chat.mp4) · [静态预览](docs/media/lester-walkthrough.png) · [视频章节与操作说明](docs/zh-CN/walkthrough.md#操作演示)

## Lester 能做什么

- **发起任务**　输入目标，点 **＋** 或输入 `@` 添加文件、引用旧会话或选择 Skill。发送前可以切换模型和权限。
- **跟上进度**　发送后输入框移到对话底部，回复按字组逐步显示。点开进度能查看工具的输入参数，结束后再点思考耗时就能回看步骤。
- **边看边改**　在工作区打开多个文件，拖动分隔线调整宽度，在网页预览和源码之间切换。可以继续要求修改，也可以发布静态站点。
- **继续之前的工作**　按项目整理会话，排队追加消息，安排定时任务或用 Webhook 触发任务。窄屏导航中的[个人助理](docs/zh-CN/personal-assistant.md)可以记住偏好、安排任务。
- **选择运行环境**　使用支持六种语言的网页、iPhone/iPad 和 Android 客户端，或在 [macOS 和 Windows 上运行本地任务](docs/zh-CN/desktop.md)。在设置里管理模型和应用连接，为不同任务选择自定义智能体。

## 快速启动

需要 Docker、Docker Compose v2 和模型服务商凭证。以下命令从仓库根目录运行。

**仅限全新安装：**

```bash
cp deploy/.env.example deploy/.env
```

在 `deploy/.env` 中填写 `POSTGRES_PASSWORD`、`MASTER_KEY_BASE64`、`SANDBOX_SERVICE_TOKEN` 和 `MINIO_ROOT_PASSWORD`，分别生成独立的值：

```bash
openssl rand -hex 24       # POSTGRES_PASSWORD
openssl rand -base64 32    # MASTER_KEY_BASE64
openssl rand -hex 32       # SANDBOX_SERVICE_TOKEN
openssl rand -hex 24       # MINIO_ROOT_PASSWORD
```

```bash
docker compose --env-file deploy/.env -f deploy/docker-compose.yaml up -d --build
```

打开 [http://localhost:13000](http://localhost:13000)，进入工作区、注册账号，在“设置 → 模型”保存模型配置，然后发送第一个目标。

[完整安装、PowerShell 与端口调整](docs/zh-CN/getting-started.md)。保存时只检查配置。点击「验证连接」会向服务商发送一次短文本请求，可能产生费用。

**已有部署：** 保留 `.env`、加密密钥和数据卷，备份后按编号执行尚未应用的全部迁移至 **039**，再启动匹配版本的服务。请先看[升级检查](docs/zh-CN/deployment.md#已有部署升级检查)，不要覆盖配置或删除数据卷。

连接 GitHub、Gmail、X、飞书和 Slack，让任务[按需搜索和读取资料](docs/zh-CN/app-connections.md)。

授权仓库后，可在 [GitHub 代码任务](docs/zh-CN/github-code-tasks.md)中编辑、测试并确认发布分支或 PR。

管理员可配置 OpenAI、Groq、Together AI、ElevenLabs、Deepgram、Mistral 或兼容转写接口，开启[语音输入](docs/zh-CN/speech-input.md)，识别文字确认后再发送。

## 文档目录

从[中文文档总目录](docs/zh-CN/README.md)开始，也可以直接阅读章节：

| 章节 | 内容 |
| --- | --- |
| [快速开始](docs/zh-CN/getting-started.md) | 安装、配置与第一个任务 |
| [使用指南](docs/zh-CN/usage.md) | 个人助理、权限、队列、定时任务与会话回顾 |
| [项目与文件](docs/zh-CN/projects-and-files.md) | 成果、文件预览、阅读状态与站点发布 |
| [Agent 与上下文](docs/zh-CN/agents-and-context.md) | Agent、@ 引用、Skill 与附件 |
| [系统架构](docs/zh-CN/architecture.md) | 服务、Computer、持久化与上下文管理 |
| [部署与升级](docs/zh-CN/deployment.md) | 网关、Docker/ACS、Kubernetes/Helm 与升级 |
| [账号与安全](docs/zh-CN/accounts-and-security.md) | 单点登录、双令牌、头像、管理与安全配置 |
| [开发与 CI](docs/zh-CN/development.md) | 仓库结构、本地检查与 GitHub Actions |
| [设计规范](docs/zh-CN/design-system.md) | Astryx 组件、主题、Token 与离线 HTML 规范页 |
| [桌面与本地任务](docs/zh-CN/desktop.md) | macOS、Windows/WSL2、设备模型与本地数据 |
| [移动客户端](docs/zh-CN/mobile.md) | iPhone、iPad 与 Android 的构建和安装入口 |

## 系统结构

Web 经网关访问 Go API；API 负责认证、任务执行、个人记忆与委派，Sandbox Service 管理每用户的 Computer。PostgreSQL 保存持久状态，Redis 投递实时事件，S3 兼容存储保存资源包与发布文件，独立 Artifact Host 提供公开快照。

详见[架构与隔离边界](docs/zh-CN/architecture.md)和[后端扩展说明](backend/ARCHITECTURE.md)。

## 部署

Docker Compose 提供本地部署；Kubernetes/Helm 可使用外部 PostgreSQL、Redis、S3 兼容存储，以及 Docker 或 ACS Computer。公开部署需要 HTTPS 和独立的成果域名。

[OpenTelemetry](docs/zh-CN/observability.md) 可向自有 Collector 导出后端追踪与指标，并关联 JSON 日志。

上线前阅读[部署与升级](docs/zh-CN/deployment.md)、[安全配置](docs/zh-CN/accounts-and-security.md#安全提示)与 [Helm 参考](deploy/helm/lester/README.md)。
