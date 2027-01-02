# Lester

**Give your AI agent a cloud computer.**

Lester is an open-source workspace you can host yourself. Give it a task in chat. The agent runs commands and writes files on your Computer, and you can open the result beside the conversation. Each task has its own directory, so you can return to the same work and ask for changes.

[简体中文](README.zh-CN.md) · [Quick start](#quick-start) · [Walkthrough](#watch-the-walkthrough) · [Documentation](docs/README.md) · [Research](research/README.md) · [Issues](https://github.com/biubiuqiu/lester-agent/issues)

## Watch the walkthrough

[![Send seven daily visitor counts, follow the reply, and open the interactive report beside the chat](docs/media/lester-walkthrough.gif)](docs/media/lester-walkthrough.mp4)

Which day was busiest at the bookstore? Watch Lester work from seven sample counts, explain the trend and build an interactive HTML report. The recording uses a live model in a separate demo account. Long waits are cut and some actions are sped up.

[Bookstore report · 1:23](docs/media/lester-walkthrough.mp4) · [Send and stream a reply in real time · 0:19](docs/media/lester-chat.mp4) · [Still preview](docs/media/lester-walkthrough.png) · [Chapters and controls](docs/walkthrough.md#watch-the-walkthrough)

## Features

- **Start a task.** Type a request, or use **+** or `@` to add files, reference earlier conversations and select Skills. Pick a model and permissions before sending.
- **Follow the work.** The composer docks below the conversation. The answer appears in small groups of words. Expand a progress line to inspect tool inputs, or reopen the steps under the elapsed time after the reply.
- **Work beside the chat.** Open files in tabs, resize the workspace and switch between the rendered page and its source. Ask for a revision or publish a static site.
- **Come back later.** Organize conversations by project, queue follow-ups, schedule tasks and trigger them with webhooks. The [personal assistant](docs/personal-assistant.md) in narrow-screen navigation can remember preferences and delegate tasks.
- **Choose where to run.** Use the six-language Web app, iPhone/iPad and Android clients, or [run local tasks on macOS and Windows](docs/desktop.md). Connect model providers and apps in Settings, and choose a custom Agent for each task.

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

Open [http://localhost:13000](http://localhost:13000), enter the workspace, register and configure a model in **Settings → Models**. Send your first goal to start a task.

[Full setup, PowerShell and alternate ports](docs/getting-started.md). Saving checks the configuration locally. **Verify connection** sends a short text request to the provider and may incur a charge.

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
