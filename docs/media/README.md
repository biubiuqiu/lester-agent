# Screenshot and walkthrough production

## Current screenshots

The Web task preview is a frame from the live recording described below. Capture supplemental examples in the Electron renderer with fixed test data. Keep personal data and credentials out of every capture. Both walkthrough chapters use the same images and explain the steps in the reader’s language. The desktop image uses the Windows renderer profile and a fixture bridge.

For the two phone screenshots, open the recorded conversation in a 390 × 844 browser viewport. Expand the elapsed time and the first command to capture `mobile-tool-call.webp`. Then open the assistant using the Lester icon and capture `personal-assistant.webp`. Export both as lossless WebP.

To reproduce the separate desktop example, install the desktop dependencies as described in [Development and CI](../development.md). Run the renderer test from the repository root.

```bash
cd desktop
LESTER_DESKTOP_ARTIFACTS=/tmp/lester-readme-desktop npm run test:ui
```

For `desktop-workspace.webp`, use the Windows profile output at `/tmp/lester-readme-desktop/win32/desktop-conversation.png`. Export it as lossless WebP. Keep browser traces and private capture directories out of Git.

## Live Web recording

Use a fresh local Compose installation with a separate database and a disposable demo account. Use a real enabled model with a working Computer. Model calls can incur provider charges. Keep the app on loopback. Use a clean browser profile, disable notifications and dismiss onboarding before recording. Do not include account setup, authentication, private projects or development tools.

1. Build the production Web bundle from the revision being documented. Start a new task in the Chinese UI. Record just the application at 1280 × 800, 20 fps, including the pointer.
2. Enter the prompt below and send it once. The seven counts are example data. Let the model generate the file. Confirm the run completed and the HTML opens. Model output and timings will vary.
3. Open the file from the reply, adjust the divider and try the chart. Inspect its source, then switch back to the preview. Keep the actual tool activity and output in order. Trim idle waiting from the capture and review the entire edited recording for sensitive information.
4. Use the encoder with FFmpeg, including libx264 and libwebp. Set the poster time to a frame that shows both the response and the rendered chart. Review all four staged assets before copying them here. Check both localized walkthrough chapters and README links.

```text
给海岸书店做一页客流周报。周一至周日到店人数为 42、56、48、68、81、126、105。用蓝色交互柱状图突出最高的一天，交付单个 HTML 文件。用一句话总结趋势。
```

```bash
python3 docs/media/encode-walkthrough.py /tmp/edited.mkv --poster 61 --output /tmp/lester-media
```

The optional browser tests under `frontend/demo` use fixtures. Keep those separate from the published live recording.
