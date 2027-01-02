# Walkthrough

[Documentation](README.md) · [Project home](../README.md) · [简体中文](zh-CN/walkthrough.md)

## Watch the walkthrough

[![Send a week of visitor counts, follow the task and open the bookstore report](media/lester-walkthrough.gif)](media/lester-walkthrough.mp4)

[Watch or download the MP4](media/lester-walkthrough.mp4) · [Still preview](media/lester-walkthrough.png)

Recorded on January 2, 2027 in the Chinese Web app using an isolated demo account. DeepSeek Flash created the HTML report on a Docker Computer from seven sample counts. The task ran for 9 minutes and 22 seconds. The silent recording trims idle time and adjusts playback speed for some steps.

| Time | Action |
| --- | --- |
| 00:00 | Open the **+** menu and type the weekly counts and chart request. |
| 00:10 | Send the task. The composer moves down as the first words and progress appear. |
| 00:20 | Follow the design explanation and the file write. |
| 00:34 | Watch the agent check interactions, recover from a failed edit and rerun its checks. |
| 00:44 | See the registered file and the final reply. |
| 00:53 | Expand the elapsed time to inspect intermediate replies and tool calls. |
| 00:57 | Open the HTML, collapse the sidebar and drag the divider. |
| 01:08 | Select Thursday and Saturday to compare 68 and 126 visits. |
| 01:15 | Inspect the source and switch back to the preview. |

For a closer look at sending a message, [watch this 19-second clip in real time](media/lester-chat.mp4). The composer settles at the bottom as Lester starts a new conversation and streams a staffing suggestion for the bookstore.

## Try it yourself

> Make a weekly foot traffic report for Coast Bookshop. We had 42, 56, 48, 68, 81, 126 and 105 visitors from Monday through Sunday. Highlight the busiest day with a simple blue bar chart. Show details when I click a bar. Deliver a single HTML page that fits a narrow screen and finish with three sentences explaining the data.

1. **Send the request.** Start a new conversation and enter the prompt above. If your data is already in a spreadsheet, select **+** or type `@` to attach it. The composer moves to the bottom. If conversation creation fails, your draft stays available.
2. **Read the reply.** New text appears a few words at a time. Enable reduced motion in your system settings to show each incoming chunk immediately. Expand the progress line and select a tool call to see its inputs. After the reply finishes, select the elapsed time to reopen the steps.
3. **Check the chart.** Open the HTML file below the reply and compare Thursday with Saturday. The seven counts total 526, with 126 visits on Saturday, the busiest day. Drag the divider for a wider preview or double-click to reset it. Switch between **Preview** and **Source** in the toolbar.
4. **Ask for a revision.** Try “Show Saturday’s share of the weekly total above its bar” in the same conversation. You can switch workspace tabs and come back to the file.

![Coast Bookshop's interactive visitor report beside the conversation](media/workspace-preview.webp)

## On a phone

Tap the elapsed time to inspect individual tool calls. Tap the Lester mark in the toolbar to open the separate personal assistant, then the minus button to return to the task. Both images use the same demo account in a 390 × 844 browser viewport.

| Tool inputs | Personal assistant |
| --- | --- |
| <img src="media/mobile-tool-call.webp" width="340" alt="Tool inputs expanded on a phone"> | <img src="media/personal-assistant.webp" width="340" alt="Personal assistant and recent tasks on a phone"> |

## Preview a local file on desktop

Open **Workspace** and select the HTML file under **Files**. This separate example uses the same sample counts in the Electron renderer, with a Windows profile in Chromium and a test bridge.

![Desktop conversation beside its local file list and report preview](media/desktop-workspace.webp)

[Getting started](getting-started.md) · [Recording and screenshot instructions](media/README.md)

---

[← Mobile clients](mobile.md)
