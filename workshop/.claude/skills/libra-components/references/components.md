# Libra components: specs

One section per component: what it is for, anatomy and measurements, states, keyboard and screen-reader behaviour, copy, and what not to do. The CSS is in `components.css`; the tokens are in `tokens.css`. The prototype class is named so the original can be looked up in `index-fourth-age.html`.

Every component below needs all of these unless a line says otherwise: rest, hover, focus-visible, pressed, disabled (with the reason in a tooltip), dark mode, reduced motion.

---

## Button (`.dbtn`, `.createbtn`, `.ghbtn`)

| Variant | Use | Fill | Hover |
|---|---|---|---|
| Primary | The one main action of a view or modal | ink `--bg-primary`, white text | `--bg-primary-hover` |
| Secondary | Every other action | `--bg-secondary` | `--bg-secondary-hover` |
| Ghost | Toolbar and inline actions, icon buttons in headers | transparent | `--menu-hover` |
| Danger (secondary) | Delete, remove, leave | `--bg-secondary`, `--text-error` label | error at 8% |
| Danger (primary) | The confirm button inside a delete alertdialog only | `--bg-error` | `--bg-error-hover` |

- Height 32 (24 for `sm`, in dense rows and cards). Padding 0 12 (0 8 for `sm`). Radius 8 (6 for `sm`). Gap 4 icon to label (6 on primary).
- Label 14/500, line-height 1, never wraps. Icon 16, stroke 1.4–1.6, `currentColor`.
- .5px white top edge (`--border-raised`) on every filled button.
- Icon-only: square (32×32 or 24×24) with `aria-label` and a tooltip with the same words.
- Press: `scale(.97)` 150ms `--ease-out`. Hover: colour only, 120ms `ease`, same in both directions.
- Disabled: opacity .5, no pointer events. The label keeps its verb ("Import", never "Select items to import"); the reason goes in the tooltip.
- Busy: keep the label, lock after the first click (no double submit), swap to a spinner only if the wait passes ~400ms. The width never changes.
- There is no coloured primary. One primary per view. Primary sits rightmost in a footer.
- Copy: sentence case, verb first ("Add memory", "Send request"). No "Submit", no "OK", no exclamation marks.

## Split button (`.sksplit`)
Primary ink, 32 high. Left part runs the default action, right part (12px chevron) opens a menu of alternatives. Separate hover per half. Use only when there is a clear default and 2–5 alternatives.

## Field (`.afg`, `.lr`, `.afld-in`, `.afld-ta`)

- Stack: label row, 8 gap, control, then an error line reserved below so the layout never jumps.
- Label 14/500, height 16. Optional right-aligned 12/400 secondary text ("Optional", "12 / 100"). No helper text under the field that restates the label.
- Input: 32 high, padding 0 12, radius 8, `--bg-input`, .5px white edge, `--sh-field`. Leading icon 16 at -4 margin.
- Hover `--bg-hover`. Focus `--sh-field` + 2px ring. Invalid: 1px `--text-error` ring and a 12px error line that says how to fix it ("Enter a work email"). Read-only: secondary text, no hover. Disabled: disabled ink.
- Textarea: same surface, padding 8 12, min-height 80, vertical resize only.
- Validate on blur and on submit; on submit flag every missing field at once and focus the first.
- Placeholder is an example of the real value, never an instruction and never "e.g.".

## Search (`.wv-search`, `.tm-search`)
32 high, search glyph 16 left, padding 0 8 0 12. 260 wide on the right of a toolbar when it shares a row with filters; full width only on its own row. Esc clears, then blurs. A clear (×) appears only when there is text. No results: one line in the list area, "No matches for "{query}"" with a ghost Clear search.

## Dropdown trigger (`.expdd`, `.wv-ftrig`)
32 high, padding 0 8 0 12, gap 8, label then a 16 chevron (secondary ink). `--bg-secondary`. Value truncates with ellipsis and `title`. Form selects are full width with weight 400; toolbar filters are inline with weight 500 and may prefix the facet in 400 ("Type · All"). Press `scale(.985)`. `aria-haspopup="listbox"` or `"menu"`, `aria-expanded` mirrors the menu.

## Menu (`.cnmenu`, `.tdiv`)
- Container: `--bg-layer`, .5px `--border-subtle`, radius 12, padding 4, gap 2, `--sh-md`, min-width 200 (match the trigger when it is a form select).
- Rows: 32 high, radius 8 (12 − 4), padding 0 8, gap 8, 16 icon slot (keep the slot when only some rows have icons), 14px label, optional 12px secondary shortcut or count at the right. Selected row: check glyph at the right.
- Destructive rows go last, after a 1px divider, in `--text-error`.
- Placement: see `interaction-and-motion.md` (6px gap, right edges aligned by default, 8px viewport clamp, flip up only when it clips below and fits above, transform-origin at the trigger corner).
- Motion: enter 300ms `--ease-out` from `scale(.95) translateY(-4px)`, opacity 140ms; exit 160ms, opacity 120ms. One menu open at a time.
- Keyboard: Enter/Space/↓ opens and focuses the first item; ↑↓ move, Home/End, type-ahead; Enter selects and closes; Esc closes and returns focus to the trigger; Tab closes. `role="menu"`/`menuitem` (or `listbox`/`option` for selects).
- Long menus: max-height to the viewport, scroll inside, 4px pill scrollbar, a search row on top past ~10 items.

## Segmented control (`.segds`)
32 high track, 2 padding, `--bg-secondary`, radius 8, `--sh-btn`. Segments 28 high, radius 6, 14/500, secondary ink; the selected one gets a white sliding pill (`--sh-pill`) and primary ink. The pill slides 250ms `--ease-smooth`, measured from the real button rects. Mono counters (two digits, "04") only on filters, never on tabs that switch views. `role="tablist"` + `tab` (views) or `radiogroup` + `radio` (filters); ←→ move.

## Switch (`.asw`)
36×20, padding 2, knob 16, travel 15px. Off `--switch-off`, on ink. Knob slides on the organic spring 250ms; track colour 150ms. Clicking the row's label toggles it too. `role="switch"`, `aria-checked`. The change applies immediately; no Save button for a page of switches.

## Checkbox (`.chk`)
16 box (14 visual, inset 1), radius 4. Off: 1px `--border-default` on layer. On / mixed: `--check-on` fill; tick draws by stroke-dashoffset (350ms in, 150ms out), minus fades. Parent rows cascade and show mixed. Press `scale(.97)`. `role="checkbox"`, `aria-checked="true|false|mixed"`, Space toggles. In tables the checkbox column is 40 wide and shows on row hover or when any row is selected.

## Tag (`.itag`, `.tagro`) and counter (`.tct`)
Mono 10/600, ls .1px, `ss04`. Tag 20 high (24 `lg`), padding 0 4 (0 6), radius 6. Grey default; info (accent), success, warning, error only when the state means that. Counter 16 high, min-width 16, radius 4. Tags show real, exceptional state ("Failed", "3 left", "Draft"); never always-on "Active", "Live", "Synced", "New".

## Chip
32 attachment chip / 24 row chip, `--bg-secondary`, radius 8 (6), icon left, label truncates (max ~240). Removable chips swap their icon to a close glyph on hover. Accent chip (`--accent-subtle`) only for an enabled feature in the composer.

## Notice (`.shnote`)
`--bg-secondary`, radius 8, padding 12, 16 info glyph, 14/500 title, 14 secondary body. The error variant re-tints only the glyph and title. Use for limits, view-only, feature off. Never repeat what an adjacent control already says.

## Table (`.gdblist`, `.tmlist`)
- Rows 40 min, cells padding 8, gap 8, 1px `--border-subtle` bottom hairline. Row radius 12 with `--menu-hover` on hover; the hovered row's hairline disappears.
- Header 40, mono labels; sortable headers are buttons with stacked 10px arrows (45% opacity, full on the active sort) and `aria-sort`.
- Columns: checkbox 40, title flexes and truncates with `title`, fixed columns 160, actions 40.
- Row actions (`⋯`, 24 button) appear on hover, focus-within and while their menu is open; hidden ones get `pointer-events:none`.
- One control type per column. Status in a mono tag.
- States: empty (what to do next + the primary action), loading (skeleton rows at the real height), no matches, filtered to zero (with Clear filters), many (the list scrolls inside its container; the header stays).
- "Delete all" never shows while a filter or search is active.
- Controls above the table start on the same left edge as the rows. Measure it.

## Card
- Top-level card: `--bg-base`, .5px `--border-subtle`, radius 12, padding 16, gap 24, title 14/500, description 2-line clamp in secondary ink.
- Hover (one hover everywhere): `--sh-md` + `scale(1.01)`, 200ms in, 300ms out. Press `scale(.995)`.
- Grid: `repeat(auto-fill, minmax(320px, 1fr))`, gap 24.
- List card (integration row): radius 12, padding 4 16 4 4, hover `--menu-hover`, a chevron that nudges 2px on hover.
- No card inside a card, no divider inside a card, no bordered box inside a bordered box.

## Modal (`.winov` + `.ugmd` / `.irmd`)
- Large 824 / narrow 480 (to 560). Radius 16, 1px border, `--sh-modal`, on a `--bg-overlay` scrim.
- Header padding 24, hairline below, title 24/400 (20 in narrow), description 16/1.45 secondary (14 in narrow).
- Body padding 24, gap 24 (16 in forms), scrolls inside. Footer padding 16 24, hairline above, buttons right at gap 8, destructive far left.
- Any modal holding a list, table, tabs or a search gets a fixed height so filtering or switching never resizes it.
- Motion: scrim opacity 200ms; panel enters from `scale(.96) translateY(14px)` 320ms `--ease-out`, leaves 200ms.
- Esc and scrim click close it; focus is trapped inside and returns to the trigger; `role="dialog"`, `aria-modal`, labelled by the title.
- Never a modal on a modal: swap views inside the same container with the push motion.
- Confirmations: a small `role="alertdialog"` (narrow chrome), short title ("Delete Contract review?"), the object named in the description, Cancel focused, danger primary on the right. Prefer immediate action + Undo toast over a confirmation.

## Toast (`.toast`)
Top-right, 320 wide, `--bg-base`, radius 12, `--sh-md`, padding 12. 16 status glyph, 14/500 title, 12 secondary description, at most one inline action (Undo). Enters 350ms `--ease-smooth` from `translateY(-16px) scale(.97)` with a 2px blur; exits 200ms. Auto-dismiss ~5s, paused on hover and focus; `role="status"` (`alert` for errors). Undo is the preferred safety net for destructive actions.

## Tooltip (`.tip`)
`#2f2b24` fill, white 14/1.3, padding 6 8, radius 6, 12×8 arrow. Shows after 80ms hover intent, 150ms in; hides in 50ms, never delayed. Also on keyboard focus. Text says what the control does or why it is disabled; keyboard shortcut at the end in secondary. No tooltip that repeats a visible label.

## Settings
Column max 1153, centred, 32 between blocks, 1px dividers between blocks only. Row = label 14/500 + description 14 secondary ("Allow Libra to…"), trailing control: switch, or a 218px dropdown. Danger zone at the bottom: divider + danger button with a trash icon ("Delete all chats"), never a lone `⋯`.

## Shell and page
Shell `--bg-shell`, padding 12, gap 12. Sidebar 241, `--bg-base`, radius 12, `--sh-sm`; nav rows 32, radius 8, hover `--menu-hover`, current `--bg-hover`. Content card white, radius 12. Header bar 44 with a 1px bottom hairline, padding 0 32; breadcrumb crumbs are 24px boxes, long trails collapse to root / … / parent / current. Page padding 40 / 32 / 48. One 24px h1 per view.

## Empty, loading, error
- Empty: one line that says what this is and what to do, plus the primary action. No illustration unless the product has one for it; no "Nothing here yet!".
- Loading: skeletons at the real row/card size with a soft shimmer; no spinner for lists. Spinners only inside buttons and for waits under ~2s with no layout.
- Error: inline, where it happened, saying what to do next ("Couldn't load files. Try again."), with a retry. No error codes as the headline.
- Permission: locked controls stay visible with one clear line ("View only. Members with edit access can change this."), said once.
