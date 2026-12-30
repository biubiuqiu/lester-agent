# Design system and tokens

[Documentation index](README.md) · [Project home](../README.md) · [简体中文](zh-CN/design-system.md)

Lester's design reference collects its brand, semantic colors, typography, spacing, radii, motion, icon family and shared control states in one browsable HTML file. Use it to review a style change before changing individual screens.

The default direction is **Graphite**, selected on November 4, 2026 from the first round's fourth color study: warm-white surfaces (`#FAF9F6`), graphite actions (`#373735`), a warm stone/ivory folded L and a small champagne terminal arrow (now `#E9B85B`). Jade and Indigo remain local comparison palettes in the reference page. They do not add application theme preferences or change a user's task, draft, permissions or model configuration.

## Open the reference

- On a running deployment, open `/design-system.html`, for example [http://localhost:13000/design-system.html](http://localhost:13000/design-system.html).
- For offline review, download or open [`frontend/public/design-system.html`](../frontend/public/design-system.html) in a browser. SVG, styles and token data are embedded; the page does not need a CDN or application API.
- The page includes token roles and values, local palette previews, Logo and icon sizes, icon search, shared component states, contrast information, copy/export controls, reference sources and the current migration scope. Preview controls perform local design-review actions only.

This is a developer reference, separate from the six-language product help under `/docs`.

## Source and generated files

| Layer | Owner | Purpose |
| --- | --- | --- |
| Token source | [`frontend/src/design/tokens.json`](../frontend/src/design/tokens.json) | Shared values and their design roles; change the source to change the system. |
| Token core | [`frontend/scripts/design-token-core.mjs`](../frontend/scripts/design-token-core.mjs) | Resolves token data and provides the shared generation functions. |
| Builder | [`frontend/scripts/build-design-system.mjs`](../frontend/scripts/build-design-system.mjs) | Produces the CSS and self-contained reference. |
| Generated CSS | [`frontend/src/app/design-tokens.css`](../frontend/src/app/design-tokens.css) | CSS custom properties consumed by the frontend. |
| Generated reference | [`frontend/public/design-system.html`](../frontend/public/design-system.html) | Reviewable, offline-capable HTML. |
| Product artwork | [`frontend/src/components/product-glyph.tsx`](../frontend/src/components/product-glyph.tsx) | The category, Agent and Skill SVG family. |
| Action icons | [`frontend/src/components/action-icons/`](../frontend/src/components/action-icons/) | Shared control drawings. `theme.tsx` maps Astryx slots to the same shapes. |
| Brand source | [`frontend/src/components/brand-mark-art.tsx`](../frontend/src/components/brand-mark-art.tsx) | Shared geometry and paint roles for the app, reference and favicon. |
| Generated favicon | [`frontend/src/app/icon.svg`](../frontend/src/app/icon.svg) | Browser favicon generated from the brand source and default palette; the app renders the same source inline. |

Keep raw palette values distinct from semantic roles such as surface, text, border, accent and status, then let components consume those roles. This makes a palette change traceable instead of requiring unrelated replacements of similar hex values. The reference exposes the actual project token names; do not invent a second set of values in its examples.

Do not hand-edit generated CSS, HTML or Logo colors. Update their source or builder, then regenerate them together.

## Change and validate

From the repository root:

```bash
cd frontend
pnpm design:build
pnpm design:check
pnpm lint
pnpm build
```

`design:build` updates generated artifacts. `design:check` verifies that the committed artifacts match the current inputs; run it after changing tokens, artwork or reference generation.

For a design change:

1. Choose the semantic role being changed. Brand accents, destructive actions and errors are independent roles.
2. Update the source data or relevant SVG geometry, then run the commands above.
3. Review text and background pairs, default/hover/pressed/disabled/focus states, and the Logo on light and dark backgrounds. Use actual values when checking contrast.
4. Check icons at 16, 20 and 24px as well as larger previews. Check a real desktop page and a narrow phone layout; a large icon grid alone is insufficient.
5. Exercise the affected control, keyboard focus and draft return path using the existing browser fixtures. A reference-page demonstration does not validate a live model or app connector.

## Icon and brand rules

- Category artwork uses a 24-unit grid and layered filled shapes; action icons retain a 1.7-unit reference stroke with rounded caps and joins. Simplify secondary detail at 16/20px instead of scaling a detailed illustration indefinitely.
- Personal projects, ordinary projects, conversations and results use shared SVGs. A person outline inside the folder identifies the actual default project; filesystem directories retain their file-type symbols. Menus, references and project pages reuse the same geometry, and the public demo uses the real brand mark.
- Category colors identify objects; they do not encode task results: a document or model icon does not imply that a task passed validation. Installation and approval indicators remain separate, driven by real state.
- Treat category identity as P0: use filled silhouettes, deliberate analogous gradients and individual object palettes (amber projects, blue conversation/documents, violet results/Skills, teal analysis/web, coral memory/profile). Keep these object palettes independent of the Graphite application theme. Keep ordinary action and status controls legible; preserve the established third-party provider marks and user-authored identity.
- Preserve the folded **L** and terminal arrow in the Logo. Use an ivory stem and richer champagne fold/arrow on the deep graphite tile. Its colors come from the same brand tokens as the interface; status colors retain their independent meanings.
- Decorative icons remain hidden from assistive technologies beside their real text labels. Icons must not introduce remote asset requests, task actions or permissions.

## Astryx components

The public workspace links, login form, workspace actions and settings panels use Astryx Core 0.7.17 and its Neutral theme. Import individual components from their package subpaths. Use `ActionButton` for web actions that participate in Lester's form submission and focus restoration. Keep labels in the existing locale dictionaries. Lester tokens and product glyphs supply brand colors, layout and artwork.

Web task chat, the personal assistant, the Agent builder and desktop local conversations share Astryx ChatComposer, ChatMessageList, ChatMessage and ChatMessageBubble. The editor slot keeps native text selection, IME and draft handling. Task attachments and references use the composer drawer. Single and grouped tool calls appear inline in the transcript. Expanding a call shows its input and observed output in CodeBlock. Interrupted and unconfirmed calls use Collapsible and Badge. Approval, plan and result cards use Card. Action controls and labeled fields use Button and Field.

Desktop builds its React controls into local renderer assets during start, packaging and renderer tests. The native forms and IPC handlers handle submission. The standalone gallery documents Lester tokens and glyphs. To review the integrated components, open `/login`, `/app/new` or desktop Settings. [Astryx](https://github.com/meta/astryx)

### Reading a streamed reply

Use the same text width for the live answer, the saved answer and the composer. On a narrow split pane, code and tables scroll within the message. Keep short user messages sized to their content. The latest tool description carries the activity cue until the answer starts. Expand the row to inspect inputs. After completion the row folds and shows elapsed time when available.

Astryx Markdown controls the reveal of new text. Keep its fade local to the current answer. Avoid a second typing timer, replaying the previous paragraphs or forcing the viewport down while the reader scrolls up. With reduced motion enabled, display received text immediately and keep the activity label static.

## Current coverage

This extraction covers the foundation, shared control styling and SVG presentation. The reference states which values are connected to the product. It does **not** claim that every historical CSS color has been migrated.

Conversation/sidebar dimensions, domain-specific layouts, terminal and source-highlighting palettes, provider branding, rendered user documents and isolated HTML previews retain their own boundaries. Migrate an additional surface through its semantic roles and verify that surface, rather than replacing every matching literal globally.

The deployment URL is a design reference, not a new workspace route or a product-wide theme switch. These visual changes require an updated Web build; they introduce no database migration or backend configuration.

## Research

The design rules draw on verified official sources from Lucide, Phosphor, Fluent System Icons, Radix Colors and IBM Carbon. Fixed revisions, observed rules, the previous Lester baseline and evidence limits are recorded in [the research notes](../research/lester-design-system/README.md). The notes distinguish a source's documented behavior from Lester's own design decisions; external libraries are references, not a claim that their complete systems have been adopted.

The colored artwork is maintained under `frontend/src/components/glyph-art/`; all paints resolve to `glyph-*` tokens in the same source JSON. Compact geometry removes secondary detail rather than relying on a scaled-down line drawing. SVG gradient IDs remain unique per instance; copying resolves paint tokens and keeps gradient references local to the exported SVG.
