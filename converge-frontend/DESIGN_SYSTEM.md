# Converge interface system

Converge uses a Cloudflare-inspired product language: restrained surfaces, precise spacing, readable sans-serif typography, clear system feedback, and a small number of purposeful accents. This is a reference direction, not a copy of Cloudflare's proprietary design system.

## Product principles

- Let campaign data lead. Use a quiet canvas and elevate only the content that needs attention.
- Use the Converge C mark as the logo. Do not typeset a second wordmark beside it.
- Coral is the only brand accent. Use it for primary actions, focus, selected navigation, and key links.
- Reserve green, amber, and red for success, caution, and error states. Keep secondary data series neutral or use accessible tints.
- Prefer sentence case, short labels, and plain language. Avoid condensed display type and decorative all-caps headings in product workflows.
- Use Lucide for interface icons. Keep icon size and stroke consistent; use platform marks only for platform identity.

## Foundations

### Color

Use the semantic `cv-*` Tailwind utilities backed by CSS variables in `src/styles.css`:

| Token | Use |
| --- | --- |
| `cv-canvas` | App background |
| `cv-card`, `cv-card-alt` | Raised content surfaces |
| `cv-control`, `cv-control-hover` | Inputs, menus, and neutral controls |
| `cv-well` | Quiet nested surfaces |
| `cv-ink`, `cv-ink-muted`, `cv-ink-subtle` | Primary text and descending emphasis |
| `cv-border`, `cv-border-soft`, `cv-border-strong` | Structural and control boundaries |
| `cv-accent`, `cv-accent-hover`, `cv-on-accent` | Brand action and focus states |
| `cv-success-*`, `cv-danger-*`, `cv-red-*`, `cv-gold` | Status feedback only |

Light and dark themes share the same semantic roles on every route, including authentication and public reports. Components must not replace the shared palette with page-local light or dark colors.

### Typography

- Use DM Sans throughout the product.
- Page title: 32–48 px, medium or semibold, tight but readable tracking.
- Section title: 18–24 px, semibold.
- Body copy: 13–15 px with a 1.55–1.8 line height.
- Metadata: 11–12 px; keep it readable and muted rather than faint.
- Use sentence case for navigation, actions, and headings.

### Controls and surfaces

- Standard control corner: 6 px. Use 8 px for content surfaces and reserve larger corners for deliberate illustrations or media.
- Standard button height: 36–40 px; text inputs: 40–44 px.
- Primary actions use coral fill and white text. Secondary actions use a quiet surface and a thin border. Tertiary actions are text links.
- Use one-pixel borders to group related content. Avoid stacking a card inside a card without a clear interaction reason.
- Use a visible coral keyboard focus ring, consistent disabled states, and clear loading feedback.

### Icons and motion

- Use Lucide icons at 14–18 px with a 1.6–1.8 stroke for interface actions.
- Icons support labels; they do not replace important action text.
- Keep motion short and functional. Respect `prefers-reduced-motion` and do not use motion to carry essential information.

## Page structure

- **Public landing:** editorial story, differentiated illustrations, direct calls to action, and a single footer.
- **Authentication:** focused single-column form on the dark account surface, with no role choice before sign-in.
- **Workspace and admin:** persistent navigation, consistent page header, shared search and action patterns, then compact data regions.
- **Privacy and terms:** the same header, palette, controls, typography, and footer as the product; prioritize long-form readability.
- **Dialogs:** one standard overlay, surface, heading, content spacing, and action order. Destructive actions are clearly separated from primary actions.

## Review checklist

Before a UI change is complete, inspect the route at desktop and mobile widths in both themes. Confirm the content hierarchy, shared tokens, hover and focus visibility, empty/loading/error states, and reduced-motion behavior. Check that no page introduces a second brand accent, one-off font, duplicate logo wordmark, or unlabelled icon-only action.

## Shared implementation and checks

The shared palette lives in src/styles.css. Interface geometry, action colors,
focus treatment and workspace patterns live in src/converge-design-system.css,
which is loaded after the base styles. Use the semantic variables rather than
introducing page-specific palettes.

- Use DM Sans and the shared type scale. Keep heading tracking modest and
  body text at normal tracking.
- Use canvas for the page, card for raised surfaces, control for fields and
  border for separators. The dark theme supplies corresponding values.
- Reserve the orange accent for primary actions, active navigation and focus.
  Use the solid action tokens for white text and the accent-text token for
  small text on the canvas.
- Use the existing Converge mark and Lucide icons. Pair icon-only controls with
  accessible labels.
- Keep the public hero photography expressive. Its overlay and text colors
  provide contrast over images. Shared navigation and controls retain the
  same geometry and colors as the workspace.
- Workspace home adapts its columns to available content width. Lists and
  detail views use the same heading and action patterns. Prefer informative
  empty states and visible keyboard focus.
- Respect reduced-motion preferences. Verify keyboard navigation and both
  themes when adding a surface.

Run npm run check:design to check key text contrast pairs. The check is a
baseline for these token pairs and does not replace visual or accessibility
testing of individual components.
