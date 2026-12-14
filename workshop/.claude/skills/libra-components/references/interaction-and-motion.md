# Libra interaction and motion standards

These are the laws the prototype was built and reviewed against. They apply to every component, in any framework.

## 1. Interaction laws

- **Hover is colour only.** 120ms plain `ease`, the same in and out. No lift, glow or border change on controls (cards are the one exception: `--sh-md` + `scale(1.01)`).
- **Press is scale.** `scale(.97)` 150ms `--ease-out` on buttons, chips, menu rows, segments. Full-width rows and triggers `.985–.99`. Cards `.995`.
- **Focus is a ring.** 2px `--ring-color`, either `outline` with offset 1–2 or `box-shadow` stacked after `--sh-field`. Only on `:focus-visible`. Every interactive element has one.
- **Hover-revealed controls** (row `⋯`, remove ×) also show on `:focus-visible` / `:focus-within` and while their menu is open, and get `pointer-events:none` while hidden. Text truncates before them, never under them.
- **Labels never wrap a control taller.** `white-space:nowrap`, ellipsis, full text in `title`.
- **No layout jumps.** Containers never resize while typing, filtering or switching views: fixed-height modals, reserved error lines, skeletons at real size, fixed-width buttons while busy.
- **One open surface at a time.** Opening a menu closes the others. Never a modal on a modal.
- **Esc** closes the topmost surface; focus returns to whatever opened it. Scrim click closes modals (not alertdialogs with unsaved input).
- **Destructive actions:** act immediately and offer Undo in a toast. A real confirmation only when it can't be undone: small alertdialog, object named, Cancel focused.
- **No double submit:** lock the action after the first click until it resolves.
- **Scope safety:** hide or disable "Delete all" / bulk actions when their scope is ambiguous (a filter or search is active).
- **Rights:** never hide a capability without saying why. View-only shows locked controls and one line, once.
- **Every list** has empty, no-matches, filtered-to-zero, loading, many (scrolls inside its container), and at-limit states.
- **Disabled buttons keep their verb.** The reason goes in the tooltip.
- **Touch:** hover styles behind `@media (hover:hover) and (pointer:fine)`; targets at least 32 (24 only in dense desktop rows).

## 2. Popover placement (from `gdbPlace`)

```js
// trigger rect T, menu size M, container/viewport C; anchor: 'right' (default) | 'left' | 'center'
let left = anchor === 'center' ? T.left + T.width/2 - M.width/2
         : anchor === 'left'   ? T.left
         :                       T.right - M.width;          // right edges align by default
left = Math.max(8, Math.min(left, C.width - M.width - 8));   // 8px clamp
const below = T.bottom + 6, above = T.top - M.height - 6;    // 6px gap
const up = below + M.height > C.height - 8 && above > 8;     // flip ONLY if below clips AND above fits
menu.style.left = left + 'px';
menu.style.top  = (up ? above : below) + 'px';
menu.style.transformOrigin = `${up ? 'bottom' : 'top'} ${anchor === 'center' ? 'center' : anchor}`;
```
Re-place on window resize, container resize (ResizeObserver), scroll of the scroller that holds the trigger, and font load. A tracker that only updates on its own trigger is a bug. If the app scales its frame with `transform`, divide measured rects by the scale before writing them into styles inside it.

Flyouts (submenus): open on 100ms hover intent, 150–300ms grace when the pointer crosses to them, centred on the trigger row with the same collision rules. Internal push navigation inside a menu: ±100% translateX 260ms, container width/height 320ms `--ease-io`.

## 3. Motion tokens

| Token | Value | Use |
|---|---|---|
| `--ease-out` | `cubic-bezier(.23,1,.32,1)` → organic spring where `linear()` is supported | user-initiated enter/exit, press |
| `--ease-smooth` | `cubic-bezier(.22,1,.36,1)` → spring | resizes, pills, settles |
| `--ease-io` | `cubic-bezier(.77,0,.175,1)` | on-screen morphs (an element changes shape in place) |
| `--ease-exit` | `cubic-bezier(.4,0,.7,.2)` | quick, quiet exits |
| `--ease-pop` | `cubic-bezier(.34,1.4,.5,1)` | badges and landings only, rare |
| plain `ease` | | colour, hover, opacity |

| Duration | Use |
|---|---|
| 80ms | tooltip intent delay, micro |
| 120ms | colour and hover |
| 150ms | press, text swap |
| 200ms | modal out, scrim, toast out, card hover in |
| 250ms | tab pill, page slide, switch knob |
| 300ms | menu in, resize, card hover out |
| 320ms | modal in |
| 160ms | menu out |
| 350ms | toast in, checkbox tick draw |

Never ease-in on UI. Nothing over ~400ms unless the distance justifies it. Nothing appears from `scale(0)`; start at .95–.97 with opacity.

## 4. Organic motion (the Libra feel)
Every slide-in, appear and settle has a little mass: soft, unhurried, never mechanical.
- One critically-near spring (ζ≈.86, ~.5% overshoot) for all smooth-out motion, expressed as `linear()` (in `tokens.css`). If you can see the bounce, it is too much.
- **Enter** = opacity + 6px rise + 2px blur settling to 0, 250–400ms on the spring. Blur only on small items; full-page layers and readers stay blur-free.
- **Exit** = ~60% of the enter duration, no spring, no overshoot, less or no travel.
- **Stagger** 30–40ms, total under 300ms.
- In JS animation libraries use a spring with no visible overshoot (Motion: `type:'spring', bounce:0` with duration ≈ the CSS value, or stiffness ~400, damping ~40).

## 5. Choreography laws
- Motivated or gone: each motion shows a state change, keeps spatial continuity, or gives feedback. Things done 100 times a day and keyboard actions don't animate.
- One element moves at a time; one motion per moment. Two elements animating the same edge on different curves reads as a glitch: sync them or animate one.
- Text fades out before its box moves and fades in after it lands. Measure real label widths; no `max-width` guesses.
- Exits are faster and simpler than enters. Never delay a close or a hover-out. Removal as a response is instant.
- Crossfades get a 2px blur bridge. Text swap: 150ms ease-in-out, 4px travel + 2px blur.
- Popovers grow from their trigger (transform-origin at the trigger corner).
- Navigation and overview content does not fade or slide in. Settings sub-pages push ±24px, 260ms. Page side-by-side slide 250ms, 8px.
- Smart-height containers: ResizeObserver + 300ms `--ease-io`, clip only while moving, menus live outside the clipping wrapper.
- Scroll overflow: a 24px top fade appears only once scrolled; the bottom gets a gradient to the surface colour (plus a light progressive blur) only while more is below; pad the list so the last row clears it.

## 6. Gestures
Tracking is 1:1: write `transform` on every pointer move, never smooth it. On release hand off to a spring seeded with the release velocity; it can be caught mid-flight. Grabbing lifts slightly around the grab point. Drags past a threshold commit; short ones snap back.

## 7. Performance
Animate `transform`, `opacity`, `clip-path`, `filter` (small elements). No `transition: all`. No permanent `will-change` (it blurs text and costs memory); set it during the motion only. Keep blur off large surfaces.

## 8. Reduced motion
Ship every animation as two variants. Reduced: keep opacity and colour, drop travel, scale, blur and bounce. Anything cleared on `transitionend` gets a timeout failsafe, because the event may not fire.

## 9. Copy voice
- Sentence case. No all caps anywhere (no `text-transform: uppercase`, no tracked capital labels).
- Concrete and short; say what happens ("Off stops that; your memories stay here.").
- Name things the way users do. Verb-first buttons.
- No hedging, no "Oops", no exclamation marks, no "e.g." in placeholders, no marketing words (Elevate, Unleash, Supercharge, Seamless, Empower, "not just X, it's Y").
- `·` as the meta separator ("Project memory · 12 files").
- One line per idea. If the neighbouring control already says it, cut it.
- Never leak the stack or server state ("processed locally", "in the queue"); never show a raw data field as a label.
