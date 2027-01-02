# Getting started

[Documentation](README.md) · [Project home](../README.md) · [简体中文](zh-CN/getting-started.md)

Install Lester and run your first task.

## In this chapter

- [Quick start](#quick-start)

## Quick start

### Prerequisites

- Docker and Docker Compose v2
- Credentials for a supported model provider

### 1. Configure a fresh installation

```bash
cp deploy/.env.example deploy/.env
```

Fill in `POSTGRES_PASSWORD`, `MASTER_KEY_BASE64`, `SANDBOX_SERVICE_TOKEN`, and `MINIO_ROOT_PASSWORD`. The example intentionally contains no usable passwords or keys. Generate independent values with:

```bash
openssl rand -hex 24       # POSTGRES_PASSWORD
openssl rand -base64 32    # MASTER_KEY_BASE64
openssl rand -hex 32       # SANDBOX_SERVICE_TOKEN
openssl rand -hex 24       # MINIO_ROOT_PASSWORD
```

For an existing installation, preserve your current `.env`, encryption key, and persistent volumes. Do not overwrite them with the example.

### 2. Start Lester

Run from the repository root:

```bash
docker compose --env-file deploy/.env \
  -f deploy/docker-compose.yaml \
  up -d --build
```

PowerShell equivalent:

```powershell
docker compose --env-file deploy/.env -f deploy/docker-compose.yaml up -d --build
```

To restart an existing installation without rebuilding, omit `--build`.

### 3. Start your first conversation

1. Open [http://localhost:13000](http://localhost:13000) and select **Get started** to enter `/app`.
2. Register and sign in. Lester creates your Personal Workspace automatically.
3. Select **Configure your first model** on the home screen or choose **Settings → Models** from the account menu. Save a provider connection, then add a Model ID. Connection and display names are optional. Advanced settings include a custom endpoint and JSON parameters. The first model is selected as your personal default unless you uncheck that option.
4. Type a goal or choose an example under **Try a task**. Use **+** or type `@` to add a file, conversation or Skill. Check the model and permissions, then send your message to start the task.
5. Follow the reply as it appears. Expand the progress line, then a tool call, to see its inputs. Select a file below the reply to preview it, or use **Open workspace panel** in the top bar to browse files.

Your draft stays in the original project during setup. Saving a model checks its configuration locally. **Verify connection** sends a short text request to the provider and may incur a charge.

If the default port is occupied or reserved by Windows, choose an available port and update **both** settings in `deploy/.env`:

```dotenv
GATEWAY_PORT=13180
WEB_ORIGIN=http://localhost:13180
```

Restart Compose and open [http://localhost:13180/app](http://localhost:13180/app). The repository default remains port `13000`.

Check service status with:

```bash
docker compose --env-file deploy/.env -f deploy/docker-compose.yaml ps
```

---

[User guide →](usage.md)
