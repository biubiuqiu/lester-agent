# Screenshot and walkthrough production

## Current screenshots

Capture the production Web build and the Electron renderer with fixed test data. The captures contain no live account or provider data. Both walkthrough chapters use the same screenshots, with Chinese UI and captions in the reader's language. The desktop image uses the Windows renderer profile and a fixture bridge.

From the repository root, install frontend and desktop dependencies as described in [Development and CI](../development.md), and install Chromium for Playwright. Then run:

```bash
cd frontend
pnpm build
RUNNER_TEMP=/tmp/lester-readme-hero pnpm exec playwright test --config playwright.walkthrough.config.ts capture-workspace.spec.ts
RUNNER_TEMP=/tmp/lester-readme-screens pnpm exec playwright test app-tool-activity.spec.ts personal-assistant.spec.ts --grep 'a live tool expands|persistent assistant remembers'
cd ../desktop
LESTER_DESKTOP_ARTIFACTS=/tmp/lester-readme-desktop npm run test:ui
```

| Published WebP | Capture to use |
| --- | --- |
| `workspace-preview.webp` | `workspace-preview.png` under `lester-readme-hero/lester-walkthrough` |
| `mobile-tool-call.webp` | The mobile `tool-running-inline.png` under `lester-readme-screens/lester-browser-tests` |
| `personal-assistant.webp` | The desktop `personal-dialogue.png` from the same browser test output |
| `desktop-workspace.webp` | `lester-readme-desktop/win32/desktop-conversation.png` |

These directories are under `/tmp` in the commands above. Export the selected PNGs as lossless WebP at their original dimensions. Review the UI at reading size and check the corresponding alt text and operation captions before committing. Keep fixture credentials, traces and local capture directories out of Git.

## Earlier video

The 97-second video was recorded from the production frontend at revision `8027409` with controlled REST and native HTTP SSE fixtures. A persistent caption identifies the task as **sample data, no live model**. Pending adjustment and queued task receipts remain pending. The retained file-review record also uses sample data.

The story starts with the consolidated **+** menu, an explicit @ context reference and the model selector on the right. Auto approval is selected for ordinary sample file operations, independently of Plan. A scripted platform event then illustrates the Agent entering read-only Plan; it is not evidence of a live model judging task complexity. The story covers exact plan approval, default Enter-to-queue, explicit current-task clarification, automatic file tabs, HTML preview/source, retained change review, local `/recap`, accepted-context inspection, and closing/reopening a tab with an unfinished draft. It also opens Cloud tasks across sample conversations, filters a task waiting for plan review, shows background command status, and expands elapsed time/model usage. Reported token counts, estimates and missing output remain distinct; these fixture counters are not live measurements or billing. Opening, filtering and inspecting tasks must preserve the draft without sending or approving anything. The illustrative page uses the current “Lester. Make it happen.” direction. The Chinese UI has English instructional captions and no audio. The fourteen-second GIF samples the result preview, cloud task list and usage details; the MP4 contains the whole story.

Use revision `8027409` to reproduce the earlier video. The recording requires Node/pnpm, Chromium, Python 3 and system ffmpeg with libx264/libvpx-vp9:

```bash
cd frontend
pnpm install --frozen-lockfile
pnpm build
pnpm exec playwright install chromium ffmpeg
pnpm exec playwright test --config playwright.walkthrough.config.ts
cd ..
python3 docs/media/encode-walkthrough.py /tmp/lester-walkthrough/walkthrough-record-the-current-workspace-story
```

Set `RUNNER_TEMP` to choose another output root and `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` to use an existing Chromium. The default recording output uses the system temporary directory. Do not run another build or browser server on port 13020 while recording. Recording is opt-in and excluded from the normal `e2e` test directory. An 84px recording-only footer reserves space for subtitles, keeping model, queue and Send/Stop controls visible; it does not change the shipped product. Fixed delays are caption reading time; assertions wait for actual UI state. Two ordered video clips capture closing the original tab and restoring its draft in a new tab using the same browser storage.

The encoder replaces the three tracked media files and normalizes full-range browser captures to limited-range H.264 for consistent browser playback. Check the output duration, `chapters.json`, captions and screenshots before updating the [walkthrough timing table](../walkthrough.md#watch-the-walkthrough). Never describe this fixture recording as a live model run or real generation-time measurement. Keep application credentials, output directories and browser traces out of Git.
