# Converge design workflow

## Installed sources

- Designer Skills Pack, commit `42241ae6e1f74a536a731923b4ea3ec24a3a6a43`, MIT. Its 111 skills are installed in `.agents/skills/`. The original commands, index and license are in `.agents/skill-sources/designer-skills/`.
- Pro 3D Animator, commit `9f3a91fe651c4a61d78084cfc260f48a118913bf`, MIT. The complete skill, references, examples and templates are in `.agents/skills/pro-3d-animator/`. Its scripts and examples are reference material and are not run by the application.

These are project-scoped agent instructions. They do not run in the customer’s browser. The GitHub `skill-library` topic is a directory of independent projects and is not an installable package.

## Product decisions

- Use the existing Converge mark, DM Sans, semantic surface tokens and orange accent. Keep interface text comfortably spaced and use Lucide icons with accessible labels.
- Use illustrations to explain real workflows. The landing scene connects public posts to a sample campaign report. Its background is transparent and it has a static SVG fallback.
- Load the 3D renderer only when the illustration approaches the viewport. Pause it when offscreen or the tab is hidden, respect reduced-motion preferences, and expose a pause control.
- Use shared empty states with an actionable next step when the user has permission. Preserve existing authorization checks on every action.
- Use the shared motion durations and easing in `src/styles.css`. Test light and dark modes, keyboard focus, narrow screens and reduced motion when changing a surface.
- Keep data and controls in the normal interface. Decorative scenes must never be the only way to obtain information or perform an action.

## Review checklist

1. Identify the user’s task and the next action before designing a screen.
2. Check hierarchy, contrast, spacing, mobile layout, loading and empty states.
3. Verify keyboard operation, focus visibility and reduced motion.
4. Run the frontend build and review bundle sizes. Check the static fallback with WebGL unavailable.
5. Review real user feedback before claiming usability improvements.
