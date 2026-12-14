# Atelier — instructions for agents

This folder is a separate web app that the repository owner added: a canvas for HTML prototypes.
It does not build into FigCraft and touches none of its crates. FigCraft's Rust-only rules in the
root `AGENTS.md` cover the native app; this folder follows the rules below. The root house rules
(check, then claim; keep fixes narrow and tested; report only what ran; no secrets) still apply.

## Two kinds of work happen here

1. **Working on prototypes** (most sessions). The prototypes live in `workspace/envs/<id>/`, or,
   in a connected space, in the project's own folders (`folder` in `list_environments`; edit those
   real files in place, and put visual tweaks in the overrides file the brief names). Use the
   `workshop` MCP server (`.mcp.json` in this folder registers it): `list_environments`,
   `get_selection` (what the designer is pointing at), `read_frame` (one frame as HTML: what that
   screen shows, without reading the whole prototype; a drawn frame is its own file; a `note` in the
   reply means it's the last drawing made, from before a recent change), `list_canvas` (their notes, highlights, arrows
   and hand-drawn marks — read them as feedback; screenshot the screen under a mark to see it), `take_task` / `update_task` (requests typed in Chat),
   `create_branch` / `review_branch` / `merge_branch`, `set_style`, `read_file` / `write_file`,
   `save_version`, `screenshot`, `list_recipes` / `run_recipe` (the team's shared instructions for
   recurring work), `add_frame` (a new empty page to design; a frame whose file still says
   `atelier:empty-frame` is waiting for a design). Several people and agents work here at once:
   read `get_activity` before you start, and `post_update` when you start something big, finish,
   or need the designer. `list_canvas` also lists links (Figma files, running apps) and pictures
   brought in from elsewhere. Read the prototype's brief and recent decisions (`take_task` and
   `get_environment` include them) and keep to them. Work on a branch, not on main. A branch reads its parent's files
   until it changes them; `checkout_branch` (or `take_task`) copies them into its folder. Visual
   tweaks go in `overrides.css`; structure goes in `index.html`. Keep to the prototype's own design
   system (Libra tokens for Libra prototypes).
2. **Working on the Workshop itself** (`src/`, `ui/`, `bin/`, `test/`). Rules for that:

## Rules for the Workshop code

- **No runtime dependencies.** Node 20+ built-ins only, ES modules, no build step. Playwright is
  optional and only used for screenshots when it is already installed.
- **Atelier wears Libra's design system.** It is Libra's studio for prototypes, so the editor is
  set in Libra's tokens and component rules (the block at the top of `ui/app.css`; values measured
  from the Libra app). Surfaces stack shell `--bg-shell` → base `--bg-base` → layer `--bg-layer` →
  input `--bg-input`, and a surface never equals the one right behind it. The shell is grey with
  12px around and between its regions (`--gutter`), and every region is a 12-round card
  (`--r-panel`): Home's sidebar (241 wide, base) and view (layer), the editor's left panel (base),
  canvas (base) and right panel (layer). One header height, 44px, with a 1px `--border-subtle`
  rule under a card's header. Ink is the main action (`.createbtn`); there is no coloured
  primary. The accent is for information and selection; green and red only where they mean
  something. Every control's surface, edge and shadow is set once, in the Skins block at the end
  of `ui/app.css`: secondary buttons and dropdown triggers are the grey fill with a .5px white
  edge and the field ring (`.dbtn`, `.ddtrig`), a ghost is bare until hovered (`.ghbtn`), a
  segmented control is a grey track with a white pill (`.segds`), fields are the input grey with
  the field ring (`.afld-in`), menus, toasts and cards are 12-round with 8-round rows, dialogs 16.
  Shadows are the `--sh-*` tokens and no others. No glass, no blur, no gradients, no glow, and
  nothing blinks or pulses on its own. Radii 4/6/8/12/16 and 99 for things round by nature;
  spacing 2/4/6/8/12/16/24/32; controls 32px tall. Type: `--fakt` for the interface (400 for
  what you read, 500 for what you press; no bold, no negative letter-spacing, no italics),
  `--ivar` for the Home greeting alone (36px), `--mono` 600 at 10px for data labels only (tags,
  counters), never sentences. The ramp is 10 (mono) / 12 / 14 / 16 / 20 / 24 / 36; 14 carries the
  interface and 12 is for captions and the inspector. Hierarchy comes from ink (`--text-primary`,
  `--text-secondary`, `--text-placeholder`, `--text-disabled`) and weight, not size jumps. Font
  files are never committed here and Libra's are not served: each face shows when it is installed
  on the computer, and without Fakt the interface is set in Inter (`src/fonts.js` serves it from a
  craft-fonts checkout), then the system's. Compose new surfaces from the existing classes
  (`.dbtn`, `.createbtn`, `.ghbtn`, `.segds`, `.cnmenu`, `.ddtrig`, `.afld-in`, `.tagro`, `.tct`,
  `.md`, `.toast`, `.isec`/`.irow`). No new hex values outside the token block, sentence case,
  and verb-first buttons. Atelier is light only: there is no dark theme, no theme switch, and
  tokens are defined once (the owner asked for dark mode to go; do not add it back without being
  asked). Motion uses four curves and nothing else (`--ease-out`, `--ease-smooth`, `--ease-io`,
  `--ease-spring`): colour changes 120ms, press `scale(.97)` 150ms, menus 180ms in and 120ms out
  from their trigger, a card lifts to `--sh-md` and `scale(1.01)` under the pointer, nothing
  animates on keyboard or high-frequency actions, exits are faster than enters, and reduced
  motion keeps colour and opacity only. The inspector's controls follow DialKit (number bars with
  the label and value inside, `numField` in `ui/panels.js`). Every inspector field is the same
  bar: 32px tall, an 8px corner, the `--dk-surface` tint (no white boxes, no shadows), text 12px
  in. Type inside is 12px in the interface font: a section title and a value 500 in ink, a label
  or unit 400 in grey; numbers are tabular, not monospace, and a unit sits against its number. A
  section's padding is 12px and its rows and columns are 8px apart; a label over its field is 4px
  above it. A new control takes these; tests in `test/ui.test.js` hold them. Outside references
  (DialKit, transitions.dev, animations.dev) are design references only: no code or assets are
  copied from any of them. A prototype's own tokens stay in the prototype and in the inspector's
  swatches. Anything still loading shows it: words that say so ("Loading…", "Running…",
  "Connecting…") get `.shimmer`, content on its way gets `skeleton()` rows or cards, a button that
  started something slow gets `pendingButton()`, and a progress toast is `loadingToast()` (all in
  `ui/lib.js`).
- **Loading stays smooth.** Prototype pages never load on the editor's main thread when they don't
  have to: home thumbnails and the background pages that draw boards load from the other loopback
  name (`apartUrl` in `ui/lib.js`: 127.0.0.1 ↔ localhost), so Chrome runs them in their own process,
  and a background page draws itself (`ui/snap.js`, imported by the runtime on the editor's request)
  and sends back only the drawing. Only live boards load on the editor's own site: while designing, the frame
  under the pointer and the selected one (so a frame is editable as it stands, as in Figma), and the
  one that's running or presenting; at most `MAX_LIVE`, the rest are pictures. Every frame loads through `loadPage`/`pagesFree`, which hold while the intro plays. Saved
  drawings carry only what's shown: hidden parts emptied, CSS trimmed to what matches, each picture
  once. They decode one at a time when idle. Bump `DRAWING` in `ui/drawkey.js` when what goes into a
  drawing changes. `ui/snap.js` takes no imports: it runs inside any prototype.
  The home canvas (`ui/home.js`) follows the same rules: one transform on one layer for the camera,
  only tiles in view exist, thumbnails come from that pipeline (`thumbJob`, `onBitmap`), and decodes
  wait while someone drags (`setBusy`). What the pointer is over comes from the cell maths, not
  hit-testing. Its pure maths lives in `ui/motion.js`, tested in Node. Nothing made up stands in
  for a prototype, on the home or in the intro: a slot without a real one is a placeholder card
  that does something real (add a prototype, new branch). The intro (`ui/intro.js`) tells the
  studio loop with the sample prototype loaded in small frames (ask box → two branches under
  Main → ready → one ringed → merged), on flat paper: no gradient behind it and no gloss on its
  tiles. Its beats are the constants at the top of the file; when the loop's wording changes in
  the app (a status label, the ask box), change it there too.
- **A studio, not a dashboard.** Inside Libra's system Atelier keeps a little character of its
  own: cards on the home canvas sit a little off square, like papers on a desk, and straighten
  under the pointer; the first level greets you by the time of day with the
  mark as a small character whose eye looks towards the pointer (a few pixels, still under reduced
  motion), a hand-drawn line from Atelier's own pen (`ui/ink.js`) under the words, and one plain
  line saying what's waiting on you (`greeting`, `waitingLine` in `ui/boardfacts.js`). Character
  supports, it doesn't perform: nothing loops, and warmth never costs clarity. After the Microsoft
  Design article on character playing a supporting role: a reference only, nothing copied.
- **Home is an app shell, as neat as a working product** (after the owner's Libra Fourth Age app:
  its shell, with Libra's tokens). The header's row is Home and the prototypes you have
  open, as tabs. The home's sidebar stays (`homeShell`, `renderSide`: a card on the shell, as the
  editor's panels are, so home and editor read as one app): search (opens the command palette, ⌘K), Home, Guides,
  Activity, what you opened last, and every project with Main and its branches one click away, each
  branch with a dot for where it stands. The sidebar's top is the space: its name opens the
  switcher (`wsMenu`), and + is the New menu. A section shows only when it has something in it. A
  bar over the view (`renderHomeTop`) says where you are (a breadcrumb, which is also the way back
  up) and holds a sort, Grid or Canvas, and the one main action for the level (New prototype, a
  menu of Import HTML, Connect a folder and Open the sample: `newMenu`; New branch inside a
  project). It fits at 1024 wide: a project's filter tabs, with their counts, sit under its title
  in the page, over what they filter. Grid is the default (`ui/browse.js`), and it is a file
  browser: a card is a picture, a name and one line of facts (`cardLine` in `ui/boardfacts.js`:
  never a zero, then when), where it stands is a tag on the picture's corner, and everything else
  you can do with it is behind its More button and a right-click (`envMenu`, the menu a branch has
  everywhere). The grid holds the level's own things and nothing else: no tiles that are really
  buttons, no card in another colour (Main is the first card, tagged). Don't add a second place
  for any of these.
- **Home has levels you go into, shown as a grid or a canvas** (`homeLevelOf` in `ui/app.js`
  describes a level for both views; `ui/home.js` is one level's canvas). Atelier is a place to branch off prototypes and for a team to see the attempts,
  comment on them and merge what works, so each level shows real things. The space (`#/`): a block
  for each project and one for Guides, each drawn as a stack because there is a level inside
  (`deep`), plus, on the canvas only, placeholder cards (add a prototype, connect a folder, connect
  your AI tool). Inside
  a project (`#/in/<id>`): Main (the agreed version; the inverse card on the canvas), each open branch with where
  it stands and its changes and comments (`branchStatus`, `branchCounts` in `ui/boardfacts.js`,
  tested in Node) and who started it, and a New branch card. Inside Guides (`#/learn`): the guides.
  Entering Main or a branch opens its frames in the editor. Over a card the pointer says what a
  click does ("Enter", "Open", "Branch", "Learn"); entering a block, it grows towards you and
  dissolves as its canvas arrives; the bar's breadcrumb goes back up, as does
  Esc; coming back up lands on the block you were in. With seven or more projects (or branches) a level repeats
  endlessly as you drag; with fewer it is a block that fits the view. In the editor, the
  inspector on Main offers "Create a branch" where it warns that edits change Main. The header says "Connect your AI tool"
  until a tool is connected, as a raised button, never the filled one: a screen's filled button is
  its level's own action, and two side by side read as two main actions. Product pictures (the guide cards and the Learn dialog) live in
  `ui/visuals.js`, built from Atelier's own classes: each is a short plain headline and one real
  piece of Atelier on a flat dotted canvas (no pastel blooms). On the canvas view the greeting
  lies over the head of the view, and a block of cards that fits is centred under it (`top`,
  `setTop` in `ui/home.js`); follow the `product-visuals` skill
  (`.claude/skills/product-visuals/SKILL.md`) for any new one.
- **Editing a live screen picks layers the way Figma does** (`pickLayer` in `ui/pick.js`, tested in
  Node): a click on a screen's content selects its top-level layer (its title row selects the
  screen), a click then selects at the current level, a double-click
  goes one level in (and on a text leaf, edits its text, zooming in first when the text is too small
  to read: `readableZoom` in `ui/motion.js`), Cmd/Ctrl-click selects the deepest layer, and
  pass-through wrappers and page-sized containers (a third of the screen or more: the shell, the
  content area) are skipped, so one click selects the thing you see. A frame counts as live only
  once its real page has fully loaded (`pageIsIn`); nothing is shown or picked from it before
  then. Text edits go on the undo history like every other edit.
- **The canvas bar is two rows: asking, then the tools** (`#tb` in `ui/index.html`, `setTool` in
  `ui/canvas.js`). It is drawn as Libra's composer (16-round, the composer's ring). The first row
  is the ask box; the second is what you're doing, Edit (Select, Hand, Frame, Bring in) or Mark
  up (Note, Highlight, Arrow, Comment, Draw), and that mode's tools, each with its name. A tool
  carries its mode in `data-g`, and picking a tool by click or key puts the bar in that mode, so
  the two never disagree. Mark up returns to the tool you last marked with. A new tool goes in
  one mode, with a label; do not add a third row, a row of bare icons or a second switch
  elsewhere. Running the prototype is not a mode of the bar, and first steps are not a row of it.
- **Two states: Design and Prototype.** Design is the canvas: every screen side by side, with the
  panels and tools. Prototype is one screen as large as the window allows, running as the app, to
  click through; its bar moves between the page's screens and goes back (`present` / `showIn` /
  `stopPresent` in `ui/app.js`). Prototype is a button, at the head of the right panel beside
  Share (`#interactBtn`), where editors of this kind put it; that button, Run in a frame's title
  and P open Prototype on the selected frame (or the one in the middle of the view); Esc or Back
  to design returns to where you were. The screen's picture stays up until its page has loaded,
  so the window is never blank. There is no separate Present, and no running a frame in place on
  the canvas.
- **What makes Atelier itself: the studio loop.** The design is not made here. The real prototype
  is the original (Main); every idea is a branch beside it; people and agents make the branches;
  the team reviews and merges what works. Other tools are a canvas you design on and then export
  from. Work that makes the loop more visible (a branch seen beside the original, who is working on
  what, what is ready, keeping one) comes before more canvas tools. Two pieces carry it on the
  canvas. **Side by side** (the banner of any page with open branches; `S.studies`, `studyRows` in
  `ui/boardfacts.js`, the read-only rows in `buildGhosts` and their titles in `drawRowTitles`,
  `ui/canvas.js`) hangs each branch's screens in a row under the page's, newest first, each row
  with the branch's name, where it stands, Open and Review and merge; it opens on one screen and the
  newest branch's version of it, and stays on when you come back from a branch; asking for several
  versions brings every one of them into view (`fitStudies({ rows })`). **Versions** (the
  ask box on Main; `versionRequests`) sends one request per version, each on its own
  numbered branch, and shows them side by side instead of leaving for one. Words: the thing is a
  branch, the original is Main, the view is Side by side; do not add a second name for any of them.
- **A selection's targets are areas, not the drawn squares** (`ui/hitareas.js`, tested in
  `test/hitareas.test.js`; the `.rz` elements in `ui/canvas.js`). Drag inside to move; a band along
  the whole of each edge resizes that side; a square at each corner, larger than the band and set a
  little outward, resizes both. No area reaches more than a quarter of the way into the selection,
  so the middle always moves it, and on something small the areas sit outside it instead of being
  hidden. Each area shows its resize cursor on hover. The squares drawn at the corners take no
  clicks. No two areas overlap, a corner is never smaller than an edge is thick, and a corner is
  rounded off on the outside. A frame's title row lies over the outside of its top edge, so only
  the name and Run take the pointer there (`.blabel` is `pointer-events:none`), and the areas sit
  above the titles; otherwise the top edge resizes from the inside only. To check the real thing,
  read the cursor at every point of a grid around a selection and paint it: that map is what found
  the title row swallowing the top edge. Frames, links and pictures resize from all eight (`resizeFrom` keeps the opposite side in
  place). Change sizes in `hitareas.js`, not by making the drawn squares bigger or clickable.
- **One place for each thing.** See the real prototype, edit it like a
  design file, and hand changes to an agent that works on a branch you review and merge. The editor
  is laid out around that: a prototype opens on its first screen at a readable size (`fitOpen`; Fit
  shows them all); the left panel has three tabs that always show their names, one list each
  (`GROUPS` in `ui/panels.js`): Layers (the prototype's branches, then this page's layers, as
  FigCraft's panel is a file's pages then its layers), Agent (the requests) and Activity. A tab's
  other lists (the screens you can add, recipes, notes, versions) open from a small button on its
  list and go back with one; there is no second row of switches, no title block and no counts
  beside section names. The inspector shows what the layer has: Stroke and Effects are a title
  and a + until there is one, then their controls and a −; the right panel is one panel with no
  tabs: the inspector for what's selected, and the page itself when nothing is (its name and
  brief, a branch's changes, theme and variants, flows, open in a new tab, archive and delete:
  `renderPage`, `designPage` in `ui/panels.js`), under a header of Prototype, Share and the zoom;
  branches are listed once, in Layers (the bar over the canvas appears on a
  branch, with Compare and Review and merge, and on a page with open branches, with Side by side;
  Main with no branches has no bar); Run is in every frame's title, and asking an agent is the
  canvas bar's first row. Don't add a second home for something that already has one.
- **A new person reaches working, and the end of the loop.** First steps (`ui/firststeps.js`,
  tested in `test/firststeps.test.js`; `markStep`, `runStep`, `firstStepsCard`, `renderSteps` in
  `ui/app.js`) are the studio loop once, in order: open, branch, connect, ask, merge. They are one
  line, the same on Home (under the greeting) and in the editor (the foot of the left panel,
  `#cprompt`): how far along, what's next and the button that does it, with all five and Hide behind the dots (`stepsMenu`); a
  toast is gone in seconds, and a card of five columns pushed the work down the page. A space with
  nothing in it is its own first step (`emptySpace`): what goes here, one filled button (Open the
  sample) and bringing your own beside it, with no greeting or steps over it. A step is marked where the thing is really done
  (opening a page, creating a branch, sending a request, merging, a tool connecting), and progress
  is the person's (this browser), not the space's: a team's space has branches and merges before a
  newcomer has made one. Every step's button does the thing on their own work; with nothing in the
  space it starts with the sample (`ui/sample.html`: original, synthetic, no images, fonts or
  network). Don't add a tour of tooltips or a second checklist: one path, real actions.
- **One journey, on one canvas.** Open a prototype, point at something, ask, see the answer under
  the original, review it there, merge. Nothing in that path leaves the page you started on. The
  ask box is always in the canvas bar (`#tbAsk`; `renderAsk`, `sendAsk` in `ui/panels.js`): what it
  will change follows the selection, Enter sends. From Main a request always gets its own branch
  (one per version asked for) and you stay on Main with Side by side on, where each branch hangs
  under the original with how it's going and, once it has changes, Review and merge on its row. A
  request never changes Main directly. The Agent tab is the record of requests and has no box of
  its own. With nothing selected the right panel shows the page: its name and brief, a branch's
  changes, its theme and flows. Before adding a surface, check it isn't a step
  off this path: the old flow sent you to a tab to ask and to another page to see the answer.
- **Layers have names, not selectors** (`ui/names.js`, tested in `test/names.test.js`). A layer is
  an HTML element, and what people read is what a designer would call it: what the page calls it
  (an aria-label, alt text, a placeholder; for a box, only when short enough to be a name), a text
  layer's own text, a container's id or class read as words (`hm-card` is Card, `pageHome` is Page
  home, `poOv` is Overlay; prefixes, state and utility classes, generated hashes and unreadable
  abbreviations are dropped), and otherwise what kind of thing it is (Button, Image, Group). A
  control made of several pieces of text is read piece by piece, and a long one takes its first
  piece (`saidBy`). The
  selector stays as small print: under the name in the inspector, and as the tooltip in the layer
  tree and the trail. Requests to agents still carry the selector. Use `nameOf(el)` wherever a
  layer is named to a person; do not show `info.label` (the selector) as a name.
- **Motion marks the moments of the journey, and nothing else.** A branch's row arrives under the
  original (it rises in, its screens fade in), a row made a moment ago is ringed once, an agent at
  work shimmers on its row, and a row turning ready is noticed. Each is one short animation in
  response to something happening, never a loop, and none of it runs under reduced motion
  (`drawRowTitles`, `makeBoard` in `ui/canvas.js`). A waiting row with no agent connected offers
  Connect; a row with changes says how many.
- **How the interface reads** (after a reference the owner pointed to; its structure, never its
  look or assets). Every button has a shape, as Libra draws them: ink for a region's one main
  action (`.createbtn`), the grey fill for the others (`.dbtn`), bare until hovered for quiet ones
  (`.ghbtn`). One main action per region, and one ink button in view on Home: the level's (New
  prototype, New branch, or the empty page's Open the sample). The panels are docked: cards beside
  the canvas, never over it, so nothing is hidden under a panel and the canvas's view is its own
  width (`viewRect` in `ui/canvas.js`). The right panel is one card: a 44px header (`.rtop`), then
  one `.isec` per section with a hairline between; a section's title folds it (`sec()` in
  `ui/panels.js`, remembered by title). Every control is named in a word; a pictogram alone is not
  a label. What to do next is at the foot of the left panel with the button that does it
  (`#cprompt`, `renderSteps`), not in the header, the canvas bar or a toast.
- **Calm.** Less on the page, and what's left is plain. Text is ink. A status is a tag: a mono
  label on the grey tag fill (`.tagro`), on its colour's tint when it means something
  (`.tagro.info`, `.tagro.ok`); sentences are never coloured. Corners are squared: 6px for tags
  and chips, 8px for buttons and controls, 12px for panels, cards and menus, 16px for dialogs and
  the canvas bar; a full round is only for things round by nature (dots, avatars, counts,
  switches, the send button). No helper sentence under a control, no second title above a list,
  no token name or selector as a detail (they are tooltips), no counts beside every row. Before
  adding a line of small text, ask whether the thing is clear without it; if it isn't, fix the
  thing. `test/slop.test.js` holds the colour and corner rules. A switch is `button.sw`: a bare
  `.sw` also named a selection's south-west corner, which then took the switch's fill.
- **The slop gate** (`test/slop.test.js`). The marks of hurried or layered work are counted, and
  each count is zero. Copy: no dash used as a pause, no `...`, no filler or sales words, no
  exclamation marks or emoji, no button that doesn't say what it does, no error that says nothing,
  and one name for each thing (Main, frame, Run, Atelier). Styles: colours only in tokens, every
  token read, font sizes on Libra's ramp (10 for mono only, 12/14/16/20/24, 36 for the greeting
  only), weights 400/500 and 600 for mono, no negative letter-spacing, radii on the scale, no
  class styled that nothing uses. Scripts: no function that does nothing, no unused import, no TODO or
  `console.log`, and no fixed inline style (an inline style is for a computed value; fixed ones are
  the `u-` helper classes at the end of `app.css`, scoped by id so they hold as inline did). The
  agent's icon is `IC.agent`; there is no sparkle. A class name must not be reused for a second
  thing: a guide card once took `.guide`, the canvas's alignment line, and the Guides page piled
  up unclickable. When the gate fails, fix the app, not the list.
- **Held to what products of this kind do.** Before changing how people start, how they work or
  what a page holds, check it against the conventions of file browsers and editors (Figma, Penpot,
  Linear, GitHub, Notion, the AI builders) and Nielsen Norman Group's guidance, from their public
  documentation only: structure, never their look, code or assets. What that pass settled: an empty
  page says what is empty, what goes there and has one action; a first screen has one primary
  action, with setup (connecting a tool) never ahead of value; a checklist is about five real
  actions, ticked by doing them, in a line that can be hidden and found again; an intro can be
  skipped with a button you can see (`.iskip`), not only a key; a file card is a picture, a name
  and one line, with rename, share and delete in a menu on the card; a page's bar fits without
  scrolling; a review shows the two versions side by side (Main left, the branch right: `boardPics`
  in `ui/browse.js`, `.rvcmp`) before it lists changes, and lists them by layer name
  (`changeName` in `ui/names.js`), never by selector; panels are docked beside the canvas; the
  toolbar is two rows; Prototype is a button at the head of the right panel; with nothing
  selected the right panel is about the page. Where Atelier departs on purpose (the ask box lives
  in the canvas bar, because asking is the main thing done here), the reason is in the paragraph
  that describes it; a departure without a reason is a bug.
- **No dead ends.** Every guide step, empty state and dialog ends in something real to do on the
  person's own work (the Learn steps' `try` actions in `ui/app.js`). Connecting an AI tool shows the
  setup for each tool and a live status that turns on as soon as it connects (`openConnect`).
- **The canvas shell scales below 1180px** (`fitShell`). Anything measured with
  `getBoundingClientRect` and written into a style inside `#frame` is divided by `frScale()`
  (`inFrame()` in `ui/lib.js` does it for menus).
- **Everything the canvas does is an API call** in `src/server.js`, and anything a harness needs
  is an MCP tool in `src/mcp.js`, so people and agents act on the same files.
- **Guards say why.** Limits, path checks, the host check and the `x-workshop` header each carry a
  comment saying what they prevent. Read it before changing one.
- **Never crash the page or the server.** Return errors with a message a person can act on
  (`StoreError`), treat prototype HTML and harness input as hostile, cap sizes.
- **Tests.** `npm test` runs `node --test`. A fix comes with a test that fails without it. For UI
  changes, look at the result in a browser (`npm start`, open http://127.0.0.1:4600).
- **Don't commit `workspace/.workshop/`** — it is one computer's local state (versions, trash,
  tasks, share links, the selection, board pictures). Everything else in a space is shared and
  committed: `envs/`, `canvas/`, `recipes/`, `comments/<id>.json` and `activity.jsonl` (which
  merges by union, set in the space's `.gitattributes`).
- **A team shares a space through git, and each person runs Atelier on their own computer**
  (`src/sync.js`, `src/me.js`, `ui/sync.js`, `ui/syncfacts.js`). There is no hosted server and no
  sign-in. Sync commits what Atelier manages, fetches and merges, and pushes; it never forces,
  rebases or resets, and a conflict is undone and reported with the files and who else changed
  them. Atelier's branches are folders under `envs/`, not git branches. In the app it is one
  button in the header (`#syncBtn`, hidden until the server answers, with a count as of the last
  fetch) and one dialog (`openSync`); the space menu's "Open a team's space…" clones one
  (`openClone`). Nothing asks the remote on its own: only Check now, Sync now and clone do. What
  a status means in words is `syncFacts` (tested in Node). A dialog repaints only after its
  pending button is itself again, and says what went wrong whole, in its body. Remote addresses
  go through `checkRemote` and never carry a password or token. People have a name
  (`~/.atelier/me.json`, else git's `user.name`); in the UI a person's own records read "You"
  (`isMe`, `whoName` in `ui/state.js`). What an agent writes through the MCP tools carries
  `agent: true`, which the store accepts only from the server's own code, never from a request
  body; `byAgent` reads it (with a list of tool names for records from before the flag). Don't
  tell a person from an agent by comparing a name with "You".
- **Spaces.** Any folder can be a space (`src/spaces.js`). A connected folder keeps Atelier's data
  in `.atelier/` and links its prototypes (`env.link`): `Store.filesDir(id)` is where their files
  are, `pathFor(id, rel)` the one way to a file's path. `env.json` and `overrides.css` always live
  in Atelier's folder. Never write, move or delete inside a linked folder except through
  `writeFile`, merges and restores, which save a version first.
- **Nothing runs an agent on its own by default.** Recipe triggers start off; switching one on is
  the person's choice, because each run costs them.

## Libra assets

The Libra logo, icons, design tokens and the Fourth Age prototype belong to Libra. Atelier's
editor is set in Libra's token values (the block at the top of `ui/app.css`) because it is a
Libra product. None of this is covered by this repository's open-source licence: don't copy the
tokens, the look or the prototype into other projects or packages. Libra's font files, logo and
icons are not in this folder: don't add them.
