# 快速开始

[文档目录](README.md) · [项目首页](../../README.zh-CN.md) · [English](../getting-started.md)

安装 Lester 并开始第一个任务。

## 本章目录

- [快速启动](#快速启动)

## 快速启动

### 环境要求

- Docker
- Docker Compose v2

### 1. 准备配置

```bash
cp deploy/.env.example deploy/.env
```

`deploy/.env.example` 不再内置任何密码或密钥。复制后必须填写 `POSTGRES_PASSWORD`、`MASTER_KEY_BASE64`、`SANDBOX_SERVICE_TOKEN` 和 `MINIO_ROOT_PASSWORD`，可以分别生成：

```bash
openssl rand -hex 24       # POSTGRES_PASSWORD
openssl rand -base64 32    # MASTER_KEY_BASE64
openssl rand -hex 32       # SANDBOX_SERVICE_TOKEN
openssl rand -hex 24       # MINIO_ROOT_PASSWORD
```

### 2. 启动 Lester

```bash
docker compose --env-file deploy/.env \
  -f deploy/docker-compose.yaml \
  up --build
```

### 3. 开始使用

1. 打开 <http://localhost:13000>，点击 **开始使用** 进入 `/app`。
2. 注册账号并登录。
3. 点击首页的 **配置第一个模型**，或在账户菜单中选择 **设置 → 模型**。先保存服务商连接，再填写模型 ID。连接名称和显示名称可以留空。高级设置支持自定义地址和 JSON 参数。首个模型默认勾选为个人默认模型，也可以取消。
4. 输入目标，或从 **试试一个任务** 中选择示例。点击 **＋** 或输入 `@` 可以上传文件、引用会话或选择 Skill。确认模型和权限后，点击发送开始任务。
5. 回复会逐步显示。展开进度行，再点具体的工具调用，就能查看输入参数。点击回复下方的文件即可预览，也可以点击顶栏的 **打开工作区面板** 图标浏览文件。

配置模型期间，原项目会保留消息草稿。保存模型只检查本地配置。点击 **验证连接** 会向服务商发送一次短文本请求，可能产生费用。

---

[使用指南 →](usage.md)
