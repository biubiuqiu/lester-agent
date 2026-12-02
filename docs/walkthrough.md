# Walkthrough

[Documentation](README.md) · [Project home](../README.md) · [简体中文](zh-CN/walkthrough.md)

Current interface screenshots and an earlier video walkthrough. The examples use controlled sample data.

## In this chapter

- [Current interface](#current-interface)
- [Watch the walkthrough](#watch-the-walkthrough)

## Current interface

### Preview a task result

Select the result below the reply to preview a single file. With several files, select **Conversation results** to see the list. Switch to **Source** to read the file, or keep the preview open while drafting a follow-up.

Open **Execution details** above the chat to see command, permission and change history. It starts collapsed.

![Web task conversation and composer beside an HTML preview](media/workspace-preview.webp)

### Inspect a tool call on a phone

Tap a tool call in the conversation to inspect its input and available output. The composer keeps your draft while new output arrives.

<img src="media/mobile-tool-call.webp" width="360" alt="Phone task conversation with a running command expanded to show its input and output">

### Keep the personal assistant open

Open **Lester** to review prior replies and manage memory. On wide screens the assistant can stay open beside the task workspace.

![Personal assistant panel beside the task workspace](media/personal-assistant.webp)

### Preview a local result in Electron

Open **Workspace**, then select an HTML file from **Files** to preview the local result. This screenshot uses the Windows renderer profile in Chromium with a test bridge.

![Electron task conversation beside its local file list and HTML preview](media/desktop-workspace.webp)

For the commands and screenshot sources, see [media reproduction](media/README.md#current-screenshots).

## Watch the walkthrough

[![Lester walkthrough: materials, planning, results, cloud tasks and usage](media/lester-walkthrough.gif)](media/lester-walkthrough.mp4)

**[Watch or download the full MP4 — 97 seconds](media/lester-walkthrough.mp4)** · [Still preview](media/lester-walkthrough.png)

Recorded in an earlier production frontend with Chinese UI and English instructional captions, without voiceover. It uses controlled REST/SSE fixtures to demonstrate interface actions. The Agent’s decision to enter Plan is scripted, and queued tasks and clarifications remain pending. Cloud task states, background command counts, elapsed time and token usage are sample records. This recording predates the current component theme and the personal assistant panel. The current task list entry is **Recent conversations → Task status**.

| Time | Operation |
| --- | --- |
| 00:00 | Add materials with +; choose the model on the right |
| 00:13 | Agent-selected read-only Plan, followed by explicit plan approval |
| 00:25 | Press Enter while running to queue the next task |
| 00:31 | Explicitly add a clarification to the current task |
| 00:39 | Inspect the HTML result in automatically opened file tabs |
| 00:46 | Switch between rendered preview and source |
| 00:53 | Review a retained before-and-after file change |
| 00:59 | Open /recap and inspect accepted context materials |
| 01:09 | Open cross-conversation cloud tasks and inspect background command status |
| 01:13 | Filter to tasks waiting for review without changing the draft |
| 01:18 | Inspect elapsed time and separately reported, estimated and missing usage |
| 01:25 | Leave a draft and close the tab |
| 01:30 | Reopen the conversation; the draft is restored without sending |

The recording starts in a signed-in sample workspace. Follow the [getting-started guide](getting-started.md) for a fresh installation. [Recording source and reproduction instructions](media/README.md) keep the walkthrough up to date with future releases.

---

[← Mobile clients](mobile.md)
