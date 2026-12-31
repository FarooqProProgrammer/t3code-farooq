# Visual identity: Graphite + Indigo

Status: awaiting approval.

## Intent

First step of a UI redesign: give the whole web app a new look at once, before
reworking the sidebar, chat screen and other pages. The user picked look A
("Graphite + Indigo") from three mockups.

## Goals

| Token                   | Today                    | New             |
| ----------------------- | ------------------------ | --------------- |
| Accent (light and dark) | blue, hue 264            | `#5e61e6`       |
| Dark background         | `#000000`                | `#161619`       |
| Dark sidebar            | black / near black       | `#1c1c20`       |
| Dark raised surfaces    | about `#111`             | `#26262c`       |
| Font                    | system first, then Inter | Inter first     |
| Corner radius           | 8px                      | 8px (no change) |

- Spacing: align sidebar rows, page header, chat column and composer to one 4px
  step scale, using the shared spacing variables where they exist.

## Non-goals

- Layout, component structure, features and shortcuts stay as they are.
- The named themes (T3 Chat, Grove, Ocean, Ember, Iris) and custom themes keep
  their own colors.
- The light background stays; light mode only gets the new accent.
- Name, logo and icons are a separate task.

## Constraints

- Text in the accent color and text on an accent fill reach 4.5:1 contrast. If
  `#5e61e6` as text on the dark surfaces falls short, use a lighter shade for text.
- The scrollbar thumb stays at 3:1 on the new dark surfaces.
- A font chosen in Settings still overrides the default.
- No new dependency (Inter is already bundled) and no new animation.
- The first paint matches the app, with no black flash before it loads.

## Approaches

1. **Change the default theme's values (chosen).** Everyone sees it at once, and
   existing theme selection keeps working.
2. Add "Graphite" as a new selectable theme. Safer, but the app looks unchanged
   until someone selects it.
3. Restyle components one by one. Much larger, and it belongs to later steps.

## Where the values live

- `apps/web/src/index.css`: root and `[data-app-sidebar]` tokens, font stack.
- `apps/web/src/themePalette.ts`: `STANDARD_WEB_PAINTED_COLORS`.
- `apps/web/index.html`: theme-color, boot splash and boot error backgrounds, font stack.
- `apps/web/public/manifest.webmanifest`: background and theme color.
- `apps/web/src/appearanceFonts.ts`: mirrored font stack.

## Verification

Run the theme and font tests, `vp run check` on the changed files, and look at
the running app in light and dark: sidebar, chat, composer, Settings and one
named theme.
