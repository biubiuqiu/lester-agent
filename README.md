# Lester

**Make it happen.**

An open-source, self-hostable AI agent workspace. Talk to one enduring Lester: it remembers preferences and project decisions, finds earlier work, and delegates concrete work to isolated task conversations. Task Agents use your personal Computer to work with files and commands; preview the results and keep refining them.

[简体中文](README.zh-CN.md) · [Documentation](docs/README.md) · [Research](research/README.md) · [Quick start](#quick-start) · [Walkthrough](#watch-the-walkthrough) · [GitHub](https://github.com/biubiuqiu/lester-agent) · [Issues](https://github.com/biubiuqiu/lester-agent/issues)

## Features

- **A personal assistant:** a persistent dialogue with [editable private memory](docs/personal-assistant.md), task delegation and unread replies across your projects. Add memories directly without a model, or remember them in conversation.
- **Work in projects:** recent conversations, project context, task queues, questions and explicit permissions.
- **See the results:** file tabs, HTML/Markdown previews, source inspection and static-site publishing.
- **Inspect what ran:** expand progress in the conversation to see tool names, inputs and status.
- **Choose your tools:** multiple model providers, custom Agents, @ references, Skills and attachments.
- **Work beyond one visit:** scheduled tasks, inbound webhooks and persistent task records.
- **Use your own deployment:** Web in six languages, iPhone/iPad and Android clients, and [desktop local tasks](docs/desktop.md) for macOS/Windows.

Lester focuses on conversation-driven work. It does not provide a Workflow/DAG editor or a multi-Agent orchestration UI. See the [user guide](docs/usage.md) for behavior and support boundaries.

## Watch the walkthrough

[![Lester turns seven daily visitor counts into an interactive HTML report](docs/media/lester-walkthrough.gif)](docs/media/lester-walkthrough.mp4)

Watch Lester turn a week of sample foot traffic into a web page, then explore the preview and source. Recorded with a live model in a separate demo account. Waiting time is shortened.

[Full video (MP4)](docs/media/lester-walkthrough.mp4) · [Still preview](docs/media/lester-walkthrough.png) · [Walkthrough](docs/walkthrough.md#watch-the-walkthrough)

## Quick start

You need Docker, Docker Compose v2 and model-provider credentials. Run commands from the repository root.

**For a fresh installation:**

```bash
cp deploy/.env.example deploy/.env
```

Set `POSTGRES_PASSWORD`, `MASTER_KEY_BASE64`, `SANDBOX_SERVICE_TOKEN` and `MINIO_ROOT_PASSWORD` in `deploy/.env`. Generate independent values:

```bash
openssl rand -hex 24       # POSTGRES_PASSWORD
openssl rand -base64 32    # MASTER_KEY_BASE64
openssl rand -hex 32       # SANDBOX_SERVICE_TOKEN
openssl rand -hex 24       # MINIO_ROOT_PASSWORD
```

```bash
docker compose --env-file deploy/.env -f deploy/docker-compose.yaml up -d --build
```

Open [http://localhost:13000](http://localhost:13000), enter the workspace, register and configure a model in **Settings → Models**. Send your first goal to start a task. The fixed **Lester** entry opens your separate personal assistant.

[Full setup, PowerShell and alternate ports](docs/getting-started.md). Saving model configuration does not verify provider access; the first task confirms the actual call.

**Existing installations:** preserve `.env`, encryption keys and volumes. Back up and apply every missing migration through **039** before running the matching services. Follow the [upgrade checklist](docs/deployment.md#upgrading-an-existing-installation); do not overwrite an existing configuration or delete volumes.

Connect GitHub, Gmail, X, Feishu and Slack for [read-only task research](docs/app-connections.md).

Authorize a repository for [GitHub code tasks](docs/github-code-tasks.md): edit, test and review a branch/PR from the Computer.

Administrators can enable [voice input](docs/speech-input.md) with OpenAI, Groq, Together AI, ElevenLabs, Deepgram, Mistral or a compatible transcription endpoint; recognized text stays editable before sending.

## Documentation

Start with the [documentation index](docs/README.md), or open a chapter:

| Chapter | Covers |
| --- | --- |
| [Getting started](docs/getting-started.md) | Installation, configuration and the first task |
| [User guide](docs/usage.md) | Personal assistant, permissions, queues, schedules and recaps |
| [Projects and files](docs/projects-and-files.md) | Deliverables, previews, file state and published sites |
| [Agents and context](docs/agents-and-context.md) | Custom Agents, @ references, Skills and attachments |
| [Architecture](docs/architecture.md) | Services, Computers, storage and context management |
| [Deployment](docs/deployment.md) | Upgrades, gateway, Docker/ACS and Kubernetes/Helm |
| [Accounts and security](docs/accounts-and-security.md) | OAuth, rotating tokens, avatars and administration |
| [Development and CI](docs/development.md) | Repository layout, local checks and GitHub Actions |
| [Design system](docs/design-system.md) | Astryx components, theme, tokens and the offline HTML reference |
| [Desktop and local tasks](docs/desktop.md) | macOS, Windows/WSL2, device models and local data |
| [Mobile clients](docs/mobile.md) | iPhone, iPad and Android build/install guides |

## Architecture

Web connects through the gateway to the Go API, which owns authentication, task execution, personal memory and delegation. Sandbox Service manages per-user Computers; PostgreSQL stores durable state, Redis delivers live events, and S3-compatible storage holds packages and published files. A separate Artifact Host serves public snapshots.

See the [service diagrams and execution/storage boundaries](docs/architecture.md) and [backend extension guide](backend/ARCHITECTURE.md).

## Deployment

Docker Compose provides a local deployment. Kubernetes/Helm supports external PostgreSQL, Redis and S3-compatible storage, with Docker or ACS Computers. Public deployments require HTTPS and an independent artifact hostname.

[OpenTelemetry](docs/observability.md) exports backend traces and metrics to your collector, with trace-correlated JSON logs.

Read [Deployment and upgrades](docs/deployment.md), [security configuration](docs/accounts-and-security.md#security-notes) and the [Helm reference](deploy/helm/lester/README.md) before operating a public service.
