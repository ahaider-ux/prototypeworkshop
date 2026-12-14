---
name: libra-components
description: Carries the Libra design system into any app: tokens (light and dark), the full component set with exact measurements and states (buttons, fields, search, dropdowns, menus, segmented control, switch, checkbox, tags, notices, tables, cards, modals, toasts, tooltips, settings rows, shell), the interaction laws, the organic motion system, copy voice, the per-component state audit and the slop gate. Use whenever building, porting, reviewing or polishing UI in an app that should look and behave like Libra, in any framework (React, Vue, Svelte, plain HTML, Tailwind). Triggers: Libra components, Libra design system, Libra style, carry over Libra, build a component, new screen, port a component, design tokens, interaction standards, motion standards, polish, states, slop check.
---

# Libra components

The Libra prototype's design language, packaged so another app can be built to the same standard. Every value here was measured from the live prototype (`index-fourth-age.html`, Dec 2026) and the 2026 Libra UI Design System in Figma (file `C19ZkCUlgUR66Nwh5yuzAC`). It is a spec, not a suggestion: values outside these scales are bugs.

Design contact: **Bia Soares** (Lead UI Designer). Open design questions and gaps go to Bia; Bia's walk-through is the visual sign-off.

## Files

| File | What it holds | Read it when |
|---|---|---|
| `references/tokens.css` | Every token, light and dark, plus the motion tokens and the organic spring | Setting up the app; before writing any value |
| `references/components.css` | Reference implementation of every component (`lb-*` classes) | Building or porting a component |
| `references/components.md` | Per-component spec: anatomy, sizes, states, keyboard, copy, don'ts | Before building or reviewing any component |
| `references/interaction-and-motion.md` | Interaction laws, popover placement, motion tokens, choreography, gestures, reduced motion, copy voice | Anything interactive or animated |
| `references/porting.md` | How to bring it into React, Tailwind, CSS modules or a component library | First setup in a new codebase |
| `assets/gallery.html` | Live gallery of every component and state, light and dark | To see the target, and to compare your build side by side |

## How to work

1. **Set up once.** Bring `tokens.css` into the app as its token layer (see `porting.md`). Map the app's existing theme onto these names rather than keeping two systems. Load the fonts (Fakt, Geist Mono, Ivar Text; fallbacks are in the tokens) and get icons from the Libra DS icon library, never a generic set.
2. **Before building anything, look for it.** Search the app for an existing component first, then `components.md`. A new surface is a recomposition of existing components. Never invent chrome, cards or patterns; references from other products give layout and motion only, never their look.
3. **Build from the spec.** Take sizes, radii, colours, shadows and durations from the tokens only. Port the CSS block for the component from `components.css`, keep its values, and rename to the app's conventions.
4. **Fill the state matrix** (below) for every component you touch.
5. **Prove it in a render.** Open it in a browser, hover, focus, press and tab through each control, try long text, empty, narrow width, dark mode and reduced motion. Compare against `assets/gallery.html` side by side.
6. **Run the slop gate** before hand-off and state plainly what was verified in a render and what was not.

## In Atelier (prototypeworkshop/workshop)

Atelier wears this system (switched 2026-12-14). What differs from a fresh app:
- **Classes are the prototype's names,** not `lb-*`: `.dbtn` `.createbtn` `.ghbtn` `.ddtrig` `.segds` `.cnmenu` `.afld-in` `.afld-ta` `.tagro` `.tct` `.md` `.toast` `.shnote` `.isec`/`.irow`. The `lb-*` CSS here is the reference for values only; never add `lb-*` classes to Atelier.
- **Tokens use Atelier's names** with Libra's values (`--bg-canvas` is the shell grey, `--raise-ink` is ink, `--glass-*` are solid cards). Colours live only in the token block at the top of `ui/app.css`; every control's surface, edge and shadow is set once in its Skins block.
- **Light only.** Ignore the dark half of `tokens.css`; the owner removed dark mode.
- **Panels keep a tool's density:** the layer tree and inspector are 12px text, 28px rows and DialKit-style fields (held by `test/ui.test.js`). Menus, palette, dialogs and the home follow Libra's 14px and 32px.
- **Fonts load only from the computer** (`local("Fakt Normal")` etc.), never from files in the repository; the fallback is Inter.
- **Proof:** `npm test` (the slop and UI tests hold the Libra look: type ramp, radii, colours in tokens, no outlined ghost, mono status tags), then walk it at http://127.0.0.1:4600.

## Foundations at a glance

- **Type:** Fakt for UI. 14px carries everything. 500 = interactive and labels, 400 = reading text, no bold. Ramp 10 (mono) · 12 · 14 · 16 · 20 · 24 · 36. Line heights 1 controls, 1.3 body-14, 1.45 body-16, 1.5 captions, 1.2 headings. Geist Mono 600 10/1 ls .1px `ss04` only for real data (table headers, counters, dates, IDs). Ivar Text only for moments of voice. No negative letter-spacing, no italics, no all caps.
- **Spacing:** 2/4/6/8/12/16/24/32/40. 2–4 inside a control, 6–8 between controls in a row, 12–16 inside a card, 24 between cards and in modal bodies, 32 between page sections.
- **Sizes:** 32 is the interactive height (buttons, inputs, menu rows, nav rows). 16 icons, 20 tags, 24 small buttons, 28 segment pills, 40 table rows, 44 header bar.
- **Radii:** 8 controls · 6 small controls and tags · 12 cards, menus, panels · 16 modals · 4 tiny · 99 pills. Inner radius = outer − padding.
- **Surfaces stack:** shell `#f4f4f4` → base `#fafafa` → layer `#fff` → input `#f4f4f4`. A surface never matches the one behind it.
- **Colour roles:** the primary action is ink `#161a1b` (no coloured primary). Accent `#5266ba` sparingly for information and selection. Error and success only where they mean it. Every surface has a dark pair.
- **Elevation:** shadows are tokens only: `--sh-field` every field and secondary control, `--sh-sm` resting cards, `--sh-md` menus, popovers, toasts, hovered cards, `--sh-modal`. A .5px white top edge on every filled control. Focus is a 2px ring.

## Components (spec in `components.md`)

Button (primary, secondary, ghost, danger, split) · Field (input, textarea, label, error) · Search · Dropdown trigger · Menu (rows, divider, destructive last, check) · Segmented control (+ counter) · Switch · Checkbox (tick, mixed, cascade) · Tag and counter · Chip · Notice · Table (header, sort, hover row, row actions, checkbox column) · Card and card grid · Modal and alertdialog · Toast with Undo · Tooltip · Settings rows · Shell, sidebar, header, page · Empty, loading, error, permission states.

## Interaction and motion in one breath (full laws in `interaction-and-motion.md`)

Hover is colour only, 120ms `ease`, symmetric. Press `scale(.97)` 150ms. Focus-visible ring on everything. Menus 300ms in from `scale(.95) translateY(-4px)`, 160ms out, origin at the trigger, flip up only when below clips and above fits. Modals 320ms in from `scale(.96) translateY(14px)`, 200ms out. Enters ride the organic spring with a 6px rise and 2px blur; exits are ~60% as long with no spring. One motion per moment, text out before its box moves, never delay a close, overview content never animates in. Reduced motion keeps opacity and colour, drops travel, scale and blur. Destructive actions act immediately with Undo. Nothing resizes while typing, filtering or switching.

## State matrix: every new or touched component

| Group | States to check |
|---|---|
| Interaction | rest · hover · focus-visible (keyboard) · pressed · selected/open · disabled (reason in a tooltip) |
| Data | empty (says what to do next) · loading/skeleton · one · many (scrolls inside its container) · long text (truncates + `title`) · no matches · filtered to zero |
| Lifecycle | success (toast, Undo when destructive) · error inline at the field · near limit · at limit |
| Permission | owner · editor · view-only (locked and explained once) · feature off |
| Layout | nothing resizes or jumps while typing, filtering or switching · narrow widths · dark mode |
| Resize | window resize, sidebar resize and container changes keep anchored surfaces (menus, popovers, pills, trackers) on their target |
| Safety | no double submit · ambiguous-scope destructive actions hidden · Esc and scrim behave · focus returns to the trigger |

Then benchmark the pattern against the product spec and the strongest comparable product (Claude, Linear, Notion, Harvey). Note where it matches, where it differs on purpose and why, and fix the gaps.

## Slop gate: all 16 true before hand-off

1. **Tokens only.** No new hex, no 5/7/10/13/15px one-offs, no raw shadows.
2. **No decoration.** No decorative or "New" badges, gradients, glows, emoji, section numbers, meaningless icons, dividers inside cards, nested bordered boxes, stray `⋯` or counters that carry no decision.
3. **No AI-template look.** No centred hero on a work surface, three equal feature cards, pastel panels, italic serif accents, negative letter-spacing, sparkle "AI" marks. Over-correcting (cream paper, editorial serif with mono, terracotta or sage, `//` headings) is the next template. Libra's system decides the look.
4. **Hierarchy by weight and ink,** at most one 24px heading per view.
5. **Alignment measured** with `getBoundingClientRect` (left edges from header to toolbar to rows; right edges on one line; deltas ≤ 0.5px).
6. **No grey on the same grey.**
7. **Consistent controls:** 32 high, radius 8, white edge + `--sh-field`, labels never wrap.
8. **Every state in the matrix exists and was checked,** and the pattern was benchmarked.
9. **Motion passes the laws,** reduced motion handled.
10. **Reuse beat invention.**
11. **Copy is plain:** sentence case, verb-first, no filler or marketing, no hint that restates its button, disabled buttons keep their verb.
12. **Proof:** a render was checked, no console errors, other pages still work.
13. **Survives resize and scale:** anchored and tracking surfaces follow window, container and font changes.
14. **Every flourish is motivated:** each animation, border, badge, gradient or blur points at a state change or the next action.
15. **No context leakage:** strings speak to the person's task, never the stack, the prompt or server state; no raw data field as a label.
16. **No fake telemetry:** badges and dots only for exceptional states; a pulse only while something is in flight; mono only for real data, never as an eyebrow.

## Hand-off

Report in short plain sentences: what changed, by screen; the state matrix for each touched component; the benchmark note; what was verified in a render and what was not. List Bia Soares as the reviewer on UI changes, and write "Ask Bia" for open design questions and DS gaps.

Known DS gaps (flag, don't solve silently): solid switch-track-off token, accent-subtle hover, lock/star/grid/list icons, the dark shell colour (`#161615` is derived), and a few dark shadows marked as derived in `tokens.css`.
