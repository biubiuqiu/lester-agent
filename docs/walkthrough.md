# Walkthrough

[Documentation](README.md) · [Project home](../README.md) · [简体中文](zh-CN/walkthrough.md)

## Watch the walkthrough

[![From seven daily counts to a working HTML report](media/lester-walkthrough.gif)](media/lester-walkthrough.mp4)

[Watch or download the 62-second MP4](media/lester-walkthrough.mp4) · [Still preview](media/lester-walkthrough.png)

Recorded on December 19, 2026 in the Chinese Web interface. A demo account supplied seven example visitor counts. DeepSeek Flash called tools in a Docker Computer and produced a single HTML file. The task took 6 minutes and 9 seconds. The silent recording trims waiting time and speeds up some actions.

| Time | What to look for |
| --- | --- |
| 00:00 | Enter the seven daily counts and request an interactive chart. |
| 00:10 | Follow the tool descriptions as Lester writes and checks the file. |
| 00:22 | Read the reply and open the attached HTML report. |
| 00:29 | Resize the workspace and collapse the sidebar. |
| 00:39 | Select Thursday and Saturday to compare 68 and 126 visitors. |
| 00:50 | Inspect the source, then return to the chart. |

## Current interface

### Preview a task result

Select the file below a reply. Switch between **Preview** and **Source** in the file toolbar. On desktop, drag the divider to resize the preview or double-click to reset it.

![The original prompt and reply alongside the interactive chart](media/workspace-preview.webp)

### Inspect a tool call on a phone

Open the elapsed time above the answer, then tap a tool to inspect its inputs. The recorded run includes a failed check that the agent retried. The answer and file remain available after the run.

### Open the personal assistant

On a phone, tap the Lester mark in the toolbar to open the separate assistant. Use the minus button to return to the task.

| Tool input | Personal assistant |
| --- | --- |
| <img src="media/mobile-tool-call.webp" width="340" alt="The first command expanded to show its inputs"> | <img src="media/personal-assistant.webp" width="340" alt="Phone assistant with memory, settings and recent work"> |

### Preview a local result in Electron

Open **Workspace**, then select an HTML file from **Files**. This separate example uses sample data and the Windows renderer profile in Chromium with a test bridge.

![Electron task conversation beside its local file list and HTML preview](media/desktop-workspace.webp)

[Getting started](getting-started.md) · [Recording and screenshot instructions](media/README.md)

---

[← Mobile clients](mobile.md)
