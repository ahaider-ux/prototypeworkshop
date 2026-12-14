# Porting Libra into an app

The tokens are CSS custom properties so they work in any stack. Keep the names; they are how the specs, the gallery and the prototype refer to each value.

## 1. Tokens

Import `tokens.css` once, at the root, before any component styles. Dark mode is `data-theme="dark"` on `<html>`. If the app already uses a different attribute or class (`.dark`, `data-mode`), change the selector at the bottom of `tokens.css`; don't duplicate the values.

Fonts: Fakt and Ivar Text are licensed; load them from the company's font files. Geist Mono is open source. The fallbacks in `--font-sans` keep layout close if a font fails, but sign-off happens with the real fonts.

Icons: the Libra icon library (Figma DS file `C19ZkCUlgUR66Nwh5yuzAC`, Icons page). 16px box, 1.4 stroke, `currentColor`. Don't mix in Lucide, Heroicons or emoji. If an icon is missing, draw it in the same style and flag it to Bia.

## 2. Tailwind

Point the theme at the variables so utilities can't drift from the scale. Restrict the scales (replace, don't `extend`) so off-scale values fail.

```js
// tailwind.config.js
const v = (n) => `var(--${n})`;
module.exports = {
  darkMode: ['selector', '[data-theme="dark"]'],
  theme: {
    spacing: { 0: '0', 0.5: '2px', 1: '4px', 1.5: '6px', 2: '8px', 3: '12px', 4: '16px', 6: '24px', 8: '32px', 10: '40px' },
    borderRadius: { none: '0', xs: '4px', sm: '6px', DEFAULT: '8px', md: '8px', lg: '12px', xl: '16px', full: '99px' },
    fontSize: {
      10: ['10px', '1'], 12: ['12px', '1.5'], 14: ['14px', '1.3'], 16: ['16px', '1.45'],
      20: ['20px', '1.2'], 24: ['24px', '1.2'], 36: ['36px', '1.2'],
    },
    fontWeight: { normal: '400', medium: '500', semibold: '600' },
    fontFamily: { sans: v('font-sans'), serif: v('font-serif'), mono: v('font-mono') },
    colors: {
      transparent: 'transparent', current: 'currentColor', white: '#fff',
      ink: { DEFAULT: v('text-primary'), secondary: v('text-secondary'), muted: v('text-muted'), placeholder: v('text-placeholder'), disabled: v('text-disabled'), accent: v('text-accent'), error: v('text-error'), success: v('text-success') },
      surface: { shell: v('bg-shell'), base: v('bg-base'), layer: v('bg-layer'), input: v('bg-input'), hover: v('bg-hover'), 'menu-hover': v('menu-hover'), secondary: v('bg-secondary'), 'secondary-hover': v('bg-secondary-hover'), primary: v('bg-primary'), 'primary-hover': v('bg-primary-hover'), error: v('bg-error'), overlay: v('bg-overlay') },
      line: { subtle: v('border-subtle'), DEFAULT: v('border-default'), raised: v('border-raised') },
    },
    boxShadow: { none: 'none', field: v('sh-field'), sm: v('sh-sm'), md: v('sh-md'), btn: v('sh-btn'), modal: v('sh-modal'), ring: v('ring') },
    transitionTimingFunction: { out: v('ease-out'), smooth: v('ease-smooth'), io: v('ease-io'), exit: v('ease-exit'), DEFAULT: 'ease' },
    transitionDuration: { 80: '80ms', 120: '120ms', 150: '150ms', 160: '160ms', 200: '200ms', 250: '250ms', 300: '300ms', 320: '320ms', 350: '350ms' },
    extend: { height: { control: '32px', sm: '24px', row: '40px', header: '44px' } },
  },
};
```

Then build components as classes in `@layer components` (port from `components.css`) rather than long utility strings repeated across files. One component, one definition.

## 3. React component conventions

- One component per spec section. Props mirror the spec: `variant` (`primary | secondary | ghost | danger`), `size` (`md | sm`), `iconOnly`, `disabledReason` (renders the tooltip, sets `aria-disabled`).
- State lives in ARIA and data attributes (`aria-expanded`, `aria-checked`, `aria-selected`, `aria-current`, `data-state="open"`), and the CSS reads those. No `isHovered` state in JS.
- Use a headless primitive for behaviour (Radix, React Aria, Ark, Headless UI) and style it with these tokens. Keep the primitive's keyboard and focus handling; replace all of its visuals.
- Popovers: use the placement rule in `interaction-and-motion.md` §2 (Floating UI: `placement: 'bottom-end'`, `offset(6)`, `flip({ fallbackPlacements: ['top-end'] })`, `shift({ padding: 8 })`, and set `transform-origin` from the resolved placement).
- Exit animations: keep the element mounted until its exit finishes (Motion's `AnimatePresence`, Radix `forceMount` + `data-state`, or a CSS class with a timeout failsafe).
- Motion library: CSS transitions for hover, press, menus, modals, toasts. A spring library (Motion) only for gestures, layout morphs and interruptible drags. Spring settings with no visible overshoot (`bounce: 0`).
- Toasts: one global queue; `toast({ title, description, action: { label: 'Undo', onClick } })`.

## 4. Mapping to the prototype

| Libra component | Prototype class | Reference class |
|---|---|---|
| Secondary / primary / ghost button | `.dbtn` / `.createbtn` / `.ghbtn` | `.lb-btn`, `--primary`, `--ghost` |
| Destructive | `.dbtn.err` / `.createbtn.err` | `.lb-btn--danger`, `--danger-primary` |
| Split button | `.sksplit` | (see spec) |
| Field, label, input, textarea | `.afg`, `.lr`, `.afld-in`, `.afld-ta` | `.lb-field`, `.lb-label`, `.lb-input`, `.lb-textarea` |
| Search | `.wv-search`, `.tm-search` | `.lb-search` |
| Dropdown trigger | `.expdd`, `.wv-ftrig` | `.lb-select` |
| Menu, divider | `.cnmenu`, `.tdiv` | `.lb-menu`, `.lb-menu-item`, `.lb-menu-divider` |
| Segmented control, counter | `.segds`, `.tpill`, `.tct` | `.lb-seg`, `.lb-seg-pill`, `.lb-count` |
| Switch | `.asw` | `.lb-switch` |
| Checkbox | `.chk` | `.lb-check` |
| Tags | `.itag`, `.tagro` | `.lb-tag` |
| Notice | `.shnote` | `.lb-notice` |
| Table | `.gdblist`, `.tmlist`, `.trow`, `.tc`, `.srt2`, `.rmore` | `.lb-table`, `.lb-tr`, `.lb-td`, `.lb-sort`, `.lb-row-action` |
| List card | `.ig-card` | `.lb-card` (list variant in spec) |
| Modal | `.winov`, `.ugmd`, `.irmd`, `.ughd`, `.ugtt`, `.ugds` | `.lb-scrim`, `.lb-modal`, `--narrow`, header/title/desc |
| Toast | `.toast` | `.lb-toast` |
| Tooltip | `.tip` | `.lb-tooltip` |
| Settings | `.setwrap`, `.set-div`, `.set-rowsw`, `.sa-row` | `.lb-settings`, `.lb-settings-divider`, `.lb-setting-row` |

When the spec and the prototype disagree, the prototype's live render wins; note it and tell Bia.
