# Recording the Lester walkthrough

The January 2, 2027 Web recording uses the Chinese production frontend at [05906ed](https://github.com/biubiuqiu/lester-agent/commit/05906ed7f437daae654cd1000f1a9ff23d9ad338), an isolated local deployment, a live DeepSeek Flash model and a Docker Computer. The later [alignment fix](https://github.com/biubiuqiu/lester-agent/commit/69a2df2e49befe6714556459d61725077025562e) affects the short wait between sending and opening the conversation. The separate desktop example uses sample data.

## Web recording

1. Use a disposable local Compose project with its own database, volumes, demo account and a model you are authorized to use. Bind its gateway to loopback. Set the deployment's context budget to match the provider. Long HTML tool inputs and validation steps can exceed the default budget. Model calls can incur charges.
2. Build the production Web bundle and use a clean Chrome profile with notifications disabled. Complete onboarding before capture. Keep signup, credentials, your own workspace and developer tools out of the recording.
3. Capture only the application, including the pointer, at 1280 × 800 and 20 fps. Start a new task, open the **+** menu, dismiss it and type the following example. Send it once.

```text
请给海岸书店做一份客流周报。周一到周日分别有 42、56、48、68、81、126、105 人到店。用简洁的蓝色柱状图标出高峰，点击可看详情。只交付一页适合窄屏的 HTML，最后用三句话解读数据。
```

4. Let the actual tool activity and reply play out. Verify the task succeeded. Open the steps under the elapsed time, then open the HTML file, drag the divider, try the chart and inspect the source. The seven daily counts add up to 526. The busiest day is Saturday with 126 visits. The model's output and timing will vary.
5. Trim idle periods and keep actions in order. Review all frames for sensitive information. Use FFmpeg with libx264 and libwebp to package the edited silent recording. Set the poster to a frame with the reply and the working chart visible together.

```bash
python3 docs/media/encode-walkthrough.py /tmp/edited.mkv --poster 74.2 --output /tmp/lester-media
```

The encoder writes the MP4, looping GIF, PNG poster and lossless WebP preview. Stage and review all four before replacing them. Update both README files and both walkthrough chapters, including timestamps. Keep the optional browser fixtures in `frontend/demo` separate from the live recording.

## Real-time chat clip

[The 19-second clip](lester-chat.mp4) uses [e0615fa](https://github.com/biubiuqiu/lester-agent/commit/e0615fa1a73c29d480c30c08a4633ca3e7345cd2). This version includes the composer alignment fix and lets fast replies keep pace with large incoming blocks of text. Keep the original timing from typing through completion. Record a new conversation with the same settings and the sidebar collapsed.

```text
海岸书店周六有 126 人到店，周日 105 人，工作日平均 59 人。请直接用 100 字给店长一份周末排班建议，不用工具。
```

```bash
ffmpeg -i /tmp/chat.mkv -map 0:v:0 -an -map_metadata -1 -c:v libx264 -preset veryfast -crf 18 -pix_fmt yuv420p -movflags +faststart /tmp/lester-media/lester-chat.mp4
```

## Mobile captures

Open the same conversation in a 390 × 844 browser viewport. Close the file panel. Tap the elapsed time and a tool to reveal its inputs for `mobile-tool-call.webp`. Open the personal assistant from the Lester icon for `personal-assistant.webp`. Export each screenshot as lossless WebP.

## Desktop capture

The separate 1366 × 864 example uses the production Electron renderer in Chromium with the Windows profile and the local bridge from `desktop/tests/renderer-system.mjs`. Its sample project, conversation and HTML preview use the bookstore scenario. It illustrates a local task. The Web model did not generate this example.

Follow [Development and CI](../development.md) to install desktop dependencies. Run the renderer check to reproduce the layout with the standard test fixture.

```bash
cd desktop
LESTER_DESKTOP_ARTIFACTS=/tmp/lester-readme-desktop npm run test:ui
```

For the bookstore variant, use the seven example counts above, open the first local conversation and select `index.html` under **Workspace → Files**. Verify the sandboxed preview shows 526 visits, then export the Windows-profile screenshot as `desktop-workspace.webp`. Keep original recordings, browser profiles and traces out of Git.
