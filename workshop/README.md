# Atelier

Atelier is Libra's studio for HTML prototypes: one place for a team to keep several prototypes,
branch off them, and work on them with each other and with coding agents. The design is not made here: your real prototype is the
original (**Main**), every idea is a **branch** beside it, people and coding agents make the
branches, and the team **reviews and merges** what works.

It is laid out like a design tool: **Home** lists your prototypes, each opens in a **tab**, and
inside a prototype every **branch is a page**, with Main as the first one. A page shows the
prototype's screens as frames, each the real page of the app. Try an idea on a branch, mark it up
with notes, highlights, arrows and comments, see it **side by side** with Main and the other
branches, then review and merge it. Coding agents (Claude Code or your own harness) work on the same
files, read your annotations, and do their work on branches you merge. Ask for two or three
**versions** of a change and each agent works on its own branch, hung in a row under Main.

A team shares a space through git: everyone runs Atelier on their own computer, and **Sync** in the
header saves your changes, picks up the team's and sends yours (see "Share a space with git").

Bring your own projects: **connect any folder** on your computer as a **space** and Atelier finds
the prototypes in it and works on them where they are. The repository's own workspace, with
**Libra — Fourth Age** and two example branches, is just the first space.

## Start

Needs Node 20 or later. Nothing to install.

The first time you open it, Home welcomes you with five **first steps** that go through the whole
loop once: open a prototype, try an idea on a branch, connect your AI tool, ask an agent for a
change, review and merge. Each is a button that takes you to where it happens. In a space with
nothing in it the first step is **Start with the sample**, a small reading-list app with three
screens, so you don't need a file of your own to begin. Away from Home, the first line of the canvas bar shows
how far along you are and what's next, with the button that does it. Progress is yours (kept in this browser), not the space's;
**Hide** puts the steps away and **Show first steps** in the Atelier menu brings them back.

```bash
cd workshop
```

```bash
npm start
```

Open http://127.0.0.1:4600. The server only listens on this computer.

**Home.** A sidebar that stays put (Home, Prototypes, Learn, Activity, your recent prototypes and
whether an agent is connected), and a main area that changes with it. **Home** has a welcome banner
with a tour, your recent prototypes, and short "Get started" guides; each guide opens a step-by-step
dialog. **Prototypes** is every prototype as a card on a canvas you can
drag around, with momentum, or scroll with a trackpad or wheel: its picture, its name and when it
was last edited. The most recent is in the middle and the rest spiral out from it; with seven or
more the canvas wraps around forever, and with fewer they sit in a small centred block. Cards are
only ever real prototypes: in a small space the spare places hold empty-state cards for what you can
do next (Import HTML, Connect a folder, Connect an agent), each opening the real thing. Opening one
clears the canvas around it and glides it to the middle; when you come back, it's still there.
**Activity** is what people and agents did across the space. Pictures are saved drawings, not live
pages, so it stays smooth however many there are.

**Look.** Airy and light: white surfaces lifted off one flat, cool canvas, an ink with a little blue
in it, hairlines and soft shadows, squared corners, and one blue for selection, focus and sending a
request. A status is a word in ink with a small coloured dot. Atelier is light only.

**Type.** Inter throughout: Bold for the wordmark (the logo and the intro), SemiBold for headings,
Regular for everything you read and press; sticky notes are in Shantell Sans, a marker
handwriting. Both are OFL-1.1. Font files don't live in this repository: Atelier serves them from a
[craft-fonts](https://github.com/storytold/craft-fonts) checkout, found at `CRAFT_FONTS_DIR` or in
`craft-fonts` next to this repository (the faces are in its Latin catalog). Without one it uses
the same fonts if they're installed on the computer, and otherwise system fonts, so nothing is
required to run it.

The first time a browser opens Atelier, a seven-second intro plays, product-led and restrained: one
tile cuts through the app's tools in black and white, then a single story in Atelier's own
interface, large and calm: the studio loop. "Go darker" is typed into the ask box for two
versions; each arrives as a branch under Main while an agent works and comes back ready to
review; a hand rings the one that works, it flies up into Main, and a toast says it merged. The
screens are the sample prototype itself, loaded for real (the intro never fakes a design).
Hand-drawn ink moves like
stop-motion, eight frames a second, drawn on and then gently "boiling". Everything cuts away, the
tile flashes through the palette, the name types on, the mark (a comment pin with an eye) drops
onto the "i" with a squash, and a hand underlines it. Then the pin fades as the word flies into the
header, and the header's own pin appears once the word is in place. Flat colour, no gradients. Click or
press Esc to go straight in; replay it from the Atelier menu (**Play the intro**) or by opening
`/?intro`. With reduced motion, only the final lockup shows.

## Spaces: work in your own project folders

Open the **Atelier** menu (top left) and choose **Connect a folder…**, or click **Connect a
folder** on Home. Paste a path or pick one in the folder browser, then connect. From the command
line, `node bin/workshop.js connect ~/Projects/app` does the same.

- **What counts as a prototype:** the folder's own `index.html`, any folder up to two levels down
  with an `index.html`, and loose `.html` pages at the top. **Look for new prototypes** (same menu)
  picks up ones you add later. `node_modules` and dot folders are skipped.
- **In place.** Prototypes stay where they are and show *In place* in the Page panel. Edits to the
  files (from your editor, an agent or a merge) show up live, and merging a branch writes the real
  files. Atelier saves a version before every agent run, merge and restore.
- **Atelier's own data** (branches, versions, notes, comments, design overrides, recipes) goes in
  a hidden `.atelier` folder inside the connected folder. Commit it to share branches, notes and
  comments with your team (see **Share a space with git**; its own `.gitignore` keeps this
  computer's versions and tasks out), or add it to your `.gitignore` to keep it to yourself.
  Design overrides stay in `.atelier`, never in your files, until you merge them into the code
  yourself.
- **Switching.** Your spaces are listed at the top of the Atelier menu; pick one to open it. The
  list is kept in `~/.atelier/spaces.json` (or `$ATELIER_HOME`). `workshop serve`, `workshop mcp`
  and the other commands open the space you last used unless you pass `--workspace`, and a
  connected agent follows you when you switch.
- **Limits.** A connected prototype is versioned whole, so a folder over 3,000 files or 200 MB is
  skipped with a note: connect the folder that holds just the prototype. **Remove from Atelier**
  forgets a prototype and leaves its folder alone. Restoring a version puts back every file it had
  and leaves files you added since.

## The workspace on disk

```
workspace/
  workshop.json              name and the agent command
  envs/<id>/index.html       a prototype — edit it in anything
  envs/<id>/env.json         name, theme, variants, text edits, the brief and decision log, and for a
                             branch: its parent and base
  envs/<id>/overrides.css    design tweaks from the inspector and agents; loads after the page's styles
  canvas/<id>.json           what's on the canvas: boards (a prototype at a screen), and the notes,
                             highlights, arrows and drawings made on each page
  recipes/<id>.json          shared recipes: versioned instructions agents run on a branch
  comments/<id>.json         comments pinned on screens, and their replies: one file each
  activity.jsonl             what people and agents did, one line each
  .gitignore                 keeps .workshop/ out of git
  .gitattributes             activity.jsonl merge=union: when two people's logs meet, git keeps
                             both sides' lines
  .workshop/                 this computer's own state (never committed): versions, trash, tasks,
                             share links, the current selection, agent heartbeats, board pictures
```

Everything outside `.workshop/` is the shared part: it is what a team commits and syncs. A
workspace from before comments and the activity log were shared has them moved out of `.workshop/`
the first time it opens.

A branch folder starts with just `env.json` and `overrides.css`: files it hasn't changed are read
from its parent, so branching a 6 MB prototype takes no time and no space. Any change to these
files — from the canvas, an editor or an agent — reaches every open canvas.

## Share a space with git

A team runs Atelier on their own computers and shares a space through git. Git carries the whole
space as it is on disk. Atelier's branches stay what they are, folders under `envs/`: they are not
git branches, and a sync works on whichever git branch the folder is on.

In the app, **Sync** in the header says where the space stands (a count of what there is to send
or pick up, as of the last check) and opens one dialog: your name, what's on this computer, what's
new from the team (**Check now** asks the remote), the repository's address, and **Sync now**. A
space that isn't shared yet offers **Start sharing**. The space menu's **Open a team's space…**
clones a repository and opens it. Nothing reaches the network on its own. The same from a terminal:

```bash
node bin/workshop.js sync                      # commit, pick up the team's work, send yours
node bin/workshop.js clone <url> [folder]      # join: clone the team's repository and open it
```

- **Sync** does four things in order. It stages what Atelier manages and nothing else: the shared
  part of the space, and each linked prototype's folder without its dot files and `node_modules`.
  Anything else in the repository, staged or not, is left exactly as it is. It commits that as
  you, the person git knows, with a plain message that names the prototypes and branches that
  changed (`Atelier: update Libra — Fourth Age`). It fetches and merges the team's work. It
  pushes; the first push goes to `origin` and remembers the branch.
- **Nothing is forced, rebased or reset.** When you and someone else changed the same file, the
  merge is undone and the reply names the files and who else changed them. Your work is still
  committed on your computer and theirs is still on the remote. Settle those files in git
  (`git pull` shows both versions), then sync again. Comments, canvas items and recipes are one
  file each, so two people adding them never collide, and the activity log keeps both sides.
- **Starting.** A space whose folder isn't in a repository yet becomes one (`git init`), with
  `origin` set to the address you give. Addresses are `https://…`, `ssh://…`, `git@host:path` or a
  folder's full path, without a password or token in them: sign in to git on your computer
  instead (a credential helper or an SSH key). Git is never asked to prompt, so a remote that
  wants a password fails at once and says so.
- **Joining.** Clone goes into a new or empty folder, then opens the space it finds there: the
  folder itself, or an Atelier workspace a few levels down in a bigger repository.
- **Your name.** What you write that the team sees (comments, notes, the activity log, who
  started a branch) carries your name: the one you set in Atelier (kept in `~/.atelier/me.json`),
  else git's `user.name`, else "You". It goes nowhere else.

The API is `GET /api/sync` (where things stand), `POST /api/sync`, `/api/sync/init`,
`/api/sync/remote`, `/api/sync/fetch` and `/api/spaces/clone`, and `GET`/`POST /api/me` for the
name. Agents have `sync_status` and `sync_space`, and sync only when you ask them to.

## Finding your way

| | |
|---|---|
| **Home** | Your prototypes, with their open branches and a live preview. Click one to open it in a tab; **Import HTML** adds another. The top bar shows whether an agent is connected. |
| **Branches** (Layers tab, left) | Main and every branch of the open prototype, like pages, with how many changes each has. Click one to go to its page; **+** creates a branch of the page you're on. |
| **Layers** (Layers tab, left) | This page's frames — one per screen — and its notes, highlights and arrows. Open a frame to reach the live page's landmarks: sidebar, content, panels. |
| **Add a screen** (the + beside Layers) | Every screen, state and flow the prototype offers. Click to place it on this page or drag it onto the canvas; **Place all** fills a row. Fourth Age lists its screens through its own prototype tools. |
| **Agent** (left) | The record of what was asked and how each request went. Recipes open from the button at its top. Asking itself is the box under the canvas. |
| **Notes** (from the Activity tab) | Every note, highlight and comment on this page, or on all of the prototype's pages. |
| **Versions** (from the Activity tab) | Versions of this page (restore one, or copy it as a new prototype) and the branches merged so far. |
| **Page banner** | Across the top of the canvas: which page this is. On a page with open branches (Main, usually): how they stand, and **Side by side** (each branch's screens in a row under the page's, with the branch's name, where it stands, Open, and Review and merge). On a branch: how many changes and conflicts, **Compare with main** (main's screens above the branch's, both live), **Update from main** and **Review and merge**. |
| **Right panel** | One panel, no tabs. Its header has **Prototype**, **Share** and the zoom. Under it: the inspector for whatever is selected (a frame, an element, an annotation), and the page itself when nothing is: its name and brief, a branch's changes, theme and variants, its flows, open in a new tab, archive and delete. |
| **Sync** (header) | Where the space stands against the team's repository, and the dialog that syncs it. |
| **Review and merge** | Every change — settings, design overrides, files — with main's value and the branch's. Where main changed the same thing since the branch was made, pick which side wins. Merging saves main as a version first and archives the branch. |

The panels are docked beside the canvas, never over it. The canvas bar has two rows: the ask box,
then what you're doing and that mode's tools, each with its name.
**Edit**: **V** select, **H** hand, **F** frame, **L** bring in a link or picture. **Mark up**:
**N** note, **B** highlight (drag a box), **A** arrow (drag from a note, box or board to what it's
about), **C** comment on a board, **D** draw. Pressing a tool's key switches to its mode. **Prototype**, the
button at the head of the right panel (**P**), runs the selected screen as the app, as large as the
window allows.

## Asking for a change

The box in the bar under the canvas is where you ask. Select a frame or a layer first and it says
what it will change; type what you want and press Enter. From Main the request gets its own branch
and you stay where you are: the branch appears in a row under Main's screens with how it's going
(waiting for an agent, agent working, ready to review) and, once it has changes, **Review and
merge** on the row. On a branch, the request is for that branch. The Agent tab keeps the record.

## Side by side, and several versions at once

**Side by side** (the page banner, on any page with open branches) hangs each branch's screens in a
row under the page's own, newest first. Each row has the branch's name, where it stands (agent
working, waiting for an agent, ready to review, conflicts), **Open** and, once it has changes,
**Review and merge**. It opens on one screen with the newest branch's version under it, at a size you
can compare; the rest is a pan away. Double-click a branch's screen to open the branch; come back
and the rows are still there.

From Main, the ask box has **Versions** (1, 2, 3). With more than one, the request goes to
that many agents, each on its own branch named after the request and its number, and the branches
show side by side at once. Each agent is told it is one of several and to take a different
direction; they see each other's updates in Activity.

## Working on the canvas

These follow FigCraft's canvas commands and the shortcuts you know from design tools (**?** lists
them all):

- **Select**: click; **Shift**-click adds or removes; drag on an empty spot to select everything
  the box touches; **⌘A** selects everything on the page. Pan with **Space**-drag, the hand (**H**),
  or by scrolling.
- **Move**: drag (several at once move together), or nudge with the arrow keys (**Shift** 8 px).
  Smart guides line things up with the rest of the page as you drag; hold **⌥** to move freely.
- **Align and distribute** several boards and annotations: in the Design panel, the right-click
  menu, or **⌥A / ⌥H / ⌥D** (left, centre, right), **⌥W / ⌥V / ⌥S** (top, middle, bottom) and
  **⌥⇧H / ⌥⇧V** (distribute).
- **Copy, cut, paste, duplicate** boards and annotations (**⌘C / ⌘X / ⌘V / ⌘D**), on the same page
  or onto another branch: a pasted board shows that page's version of the prototype.
- **Resize a frame, link or picture** from any edge or corner: the whole length of an edge
  resizes that side, a corner resizes both, and the opposite side stays where it was. Drag inside
  to move it.
- **Undo and redo** everything — moves, resizes, adding and removing, alignment and every element
  edit — with **⌘Z** and **⌘⇧Z**.
- **Right-click** anything for what you can do with it.
- **View**: **⌘Y** outlines every element on the live boards, **⇧R** shows or hides the rulers.
- **Draw** (**D**): give notes by hand, the way an atelier marks up a fitting — circle the problem,
  underline what works, cross out what goes. A tray above the toolbar holds the marker, pen,
  pencil and highlighter (**1–4**), the eraser (**E**, takes away whole marks), eight inks and three
  weights (**[ ]**). Hold **⇧** for a straight line. A mark drawn over a screen moves with it; marks
  can be selected, moved, recoloured, undone and removed like anything else, and agents see them in
  `list_canvas` (as drawings, with the screen each one is on). The pens' behaviour follows Benji
  Taylor's [Drawesome](https://github.com/benjitaylor/drawesome) (MIT): Atelier has its own
  implementation of its approach in `ui/ink.js`.

### How it stays fast

The canvas draws boards as pictures on a graphics layer, so a page of dozens of screens pans and
zooms smoothly. Frames stay pictures until you **play** one: hover a frame and press **Play** (or
select it and press **P**) and its prototype runs on the canvas, starting on that frame's screen;
**Stop** (or **P** again, or Esc) puts it back. The only other time a page runs is while you edit
one of its elements: clicking into a frame starts it. The real pages behind the pictures load in
the background, a few at a time. Any change to a prototype's files or settings redraws its
pictures.

Pictures are saved on this computer (`.workshop/snapshots`, the newest 600) and named by what the
board shows: a hash of the prototype's files, overrides and look settings, plus the screen, state
and size. Opening a page again draws from them without loading the prototype, and a branch nobody
has changed yet (an agent's new branch, say) shares its parent's pictures. When a picture is made,
hidden parts of the page are left out and the wait ends as soon as the page has reached its
screen. What's saved is the drawing (an SVG of the page, gzipped), because browsers don't let a
page read back the pixels of such a drawing.

## Comments

Press **C** and click a screen to comment on that spot; the comment remembers the element under
it. The composer grows as you type: **Enter** posts, **Shift+Enter** starts a new line, **Esc**
cancels. Turn on **Agent fixes this** (or type `@agent`) to also send the comment to an agent as a
request, pinned to that element (from Main it works on a new branch).

- Pins show who started the thread, how many messages it has, and a blue dot when there's a reply
  you haven't read. Hover a pin for a peek; drag it to move it.
- A thread shows "2 of 7": step through the page's comments with the arrows (or ← →), resolve with
  the tick (the next comment opens), and use … to send the thread to an agent, copy it, show the
  element or delete it. Replies can be deleted one by one.
- Unread threads are marked in the Notes tab, and comments, replies and resolves show in Activity.
- Comments are part of the shared space (`comments/`, one file each), so a teammate sees them
  after a sync, signed with your name.

## Bring in work from anywhere

Put the rest of your work next to your screens: a **Figma file**, a **running app** (a localhost
dev server, a Lovable, v0, Vercel or Bolt preview), any web page, or a **picture** (a screenshot,
an export, a moodboard). Press **L** (the link button in the toolbar), paste a link or screenshot
onto the canvas with **⌘V**, or drag one in.

- A link runs live on the canvas, like a board. Figma links show through Figma's own embed
  (you're asked to sign in to Figma if the file needs it), and a site that refuses to be embedded
  shows its address with a way to open it. Turn on Interact (**P**) to click around in a link.
- Pictures are stored with the canvas (`workspace/canvas/assets/`, PNG, JPEG, WebP or GIF up to
  20 MB) and keep their proportions when you resize them from the corner.
- Select one and choose **Build it as a frame**. Atelier draws a frame beside it and asks an
  agent to build it in the prototype's own design system. For a Figma link, the agent is told to
  use Figma's MCP server when it has one.
- Agents see links and pictures in `list_canvas` (a picture comes with its file, so an agent can
  look at it).

## Activity: everyone keeps each other informed

The **Activity** tab shows what people and agents did on a prototype and its branches: requests,
recipes, agents starting and finishing work (with their replies), branches, merges (with the
reason), frames, notes, links and pictures. Post a message there for everyone, for example
"Agents: leave the sidebar alone today". Agents read the recent activity before they start (it's
in their brief and in `get_activity`) and post their own updates with `post_update`, so several
Claude sessions on one prototype know what the others are doing. The log is part of the shared
space (`activity.jsonl`), so after a sync you see what your teammates and their agents did too,
in order of time. What an agent wrote (an activity line, a comment or reply, a note or frame) is
saved with `agent: true`, so a teammate and an agent with similar names are never mixed up. Only
Atelier sets it, for what arrives through the agent tools; a page can't mark a person's words.

## Frames

Press **F** (or the frame button in the toolbar) and drag on the canvas to draw a frame, or pick
a size in the tray: Phone, Tablet, Laptop, Desktop or Wide. A frame is a new, empty page of the
prototype (`frames/<name>.html`) shown as its own board, at exactly that size. Name it in the
Design panel, and choose **Design with an agent** to have an agent build it in the prototype's own
style, reading the notes and drawings you put on it. You can also edit the file yourself.

On a branch, a frame's page belongs to the branch, so merging brings it into main. Agents can draw
frames too (`add_frame`), for example to propose a new screen or the same screen at phone size,
and `list_canvas` lists the frames on each page.

## Editing elements

Layers are named the way you'd name them: a text layer by its text, a container after its id or
class read as words (`div.hm-card` is **Card**), otherwise by what it is (Button, Image, Group).
The selector is the small print under the name in the inspector, and the tooltip in the layer tree.

Elements inside a board are edited like frames in a design tool, and every edit is saved as CSS in
the page's `overrides.css`, so the prototype shows it everywhere it runs: on every board, in
Prototype, in a new tab and in share links. On a branch it is one of the changes you review and merge.

- **Select**: click inside a board to select the element under the pointer; **Esc** selects its
  parent, **Enter** on a frame its first child. Layers shows where it sits.
- **Move**: drag it. Inside an auto layout (a flex or grid parent) dragging **reorders** it among
  its siblings, with a line showing where it will land (saved with `order`); anywhere else it moves
  freely (saved with `translate`). Arrow keys reorder or nudge it, **Shift** for 8 px.
- **Resize**: drag any edge or corner (the whole edge works, not only the square in its middle;
  a small layer's edges and corners are grabbed from just outside it, so its middle still moves it) (saved as `width` and `height`; in an auto layout it
  stops growing or shrinking along that axis).
- **Remove**: **Delete** hides it with `display: none`, so it can come back.
- **Design panel**, in the same order as FigCraft's: Position (X, Y, rotation), Layout (add or
  remove auto layout, direction, alignment, gap, width and height as Fixed, Hug or Fill, padding,
  clip content), Appearance (opacity, corner radius, visible), Typography (size, weight, line
  height, alignment, colour, the text itself), Fill, Stroke and Effects. Colours, spacing, radii and
  type sizes come from the Libra tokens, and anything off the system is flagged. Number fields
  step with the arrow keys or scrub by dragging their label.
- **This element or all like it**: an edit applies to the selected element, or to every element
  like it, as a component would. Moves always apply to the one you moved.
- **Structure**: **Enter** selects the first child, **⇧Enter** the parent, **Tab / ⇧Tab** the next or
  previous sibling. **]** / **[** bring to front or send to back, **⌘]** / **⌘[** forward or backward
  (saved as `z-index`). Right-click → **Copy CSS** copies its styles.
- **Undo**: **⌘Z** and **⌘⇧Z**, one edit at a time. **Changes on this element** lists what the page
  changed on it, with **Reset**.

Drag a frame by its title, or select the frame first (**Esc** from an element) and drag it. Live
pages keep the keyboard only in Interact mode or while you edit text in them.

Other keys: **Space** drag to pan, **⇧1** fit, **⇧2** zoom to the selection, **⌘D** duplicate,
**⌘K** search, **⌘\** hide the panels, **?** all shortcuts.

## Brief, decisions and recipes

Agents do better work with the context a team already has. Atelier keeps three kinds of it with the
prototype, in files that are committed and shared:

- **The brief.** One per prototype, in the Design panel when nothing is selected. Say what the
  prototype is for, its design rules and what to keep. Every agent request starts with it, and its
  branches read it too.
- **The decision log.** Every merge records what changed, who merged it and, if you write one in
  the merge dialog, why. History lists them. Agents read the ten most recent, so they don't undo
  what was decided.
- **Recipes.** The **Recipes** tab holds instructions for jobs you ask for often. A new workspace
  starts with *Apply my notes*, *Polish pass* and *State audit*. Running one from Main makes a new
  branch first, so its result is a draft you review and merge, never a change to Main. On a branch,
  it runs there.
  - **Versions.** Changing a recipe's instructions saves a new version as *testing*. Production
    keeps running until you promote the new one. Use **Try** to run a testing version on a branch
    first.
  - **Results.** Each recipe shows its runs and what became of their branches: merged, still open,
    or not kept. Run history lives in `.workshop/`, so each computer counts its own runs.
  - **Run when notes are added.** This switch (off by default, because each run uses your agent)
    queues the recipe on a branch 15 seconds after you stop adding notes, highlights, arrows or
    drawings there. A recipe already waiting on that branch isn't queued twice, and merging or
    archiving a branch calls off the runs still waiting on it.

## Connect a coding agent

### Claude Code over MCP

From this folder, Claude Code picks up `.mcp.json` automatically. From anywhere else:

```bash
claude mcp add workshop -- node /path/to/workshop/bin/workshop.js mcp --workspace /path/to/workshop/workspace
```

Then ask it things like "take the next Workshop task", "read the notes on the canvas and fix them",
"make what I selected denser", or "branch Fourth Age and try the citations panel at app level".
The canvas shows it as connected.

Tools: `list_environments`, `get_environment`, `get_selection`, `list_canvas` (boards and your
notes, highlights and arrows), `place_screen`, `add_note`, `create_branch`, `review_branch`,
`merge_branch`, `checkout_branch`, `read_file`, `write_file`, `create_environment`,
`fork_environment`, `update_environment`, `set_style`, `set_text`, `save_version`, `list_versions`,
`restore_version`, `screenshot`, `list_tasks`, `take_task`, `update_task`, `list_comments`,
`reply_comment`, `resolve_comment`, `list_recipes`, `run_recipe`, `update_brief`, `add_frame`,
`get_activity`, `post_update`, `sync_status`, `sync_space` (only when you ask for a sync).

### Run requests automatically

Instead of waiting for a connected agent, the Workshop can run a command for each request, one at
a time, in the prototype's folder, after saving a version:

```bash
node bin/workshop.js agent claude -p {prompt} --permission-mode acceptEdits
```

`{prompt}` is the full brief (the prototype's brief, recent decisions, the request or recipe, the
selected element, how to work), `{request}` the words typed,
`{dir}` the folder and `{file}` its `index.html`. Without `{prompt}` the brief arrives on stdin, so
any harness works. Turn it off with `node bin/workshop.js agent --off`. The same choice is in the
canvas under **Connect an agent**.

### Any other MCP client

```json
{ "mcpServers": { "workshop": { "command": "node", "args": ["/path/to/workshop/bin/workshop.js", "mcp", "--workspace", "/path/to/workshop/workspace"] } } }
```

## Make a prototype canvas-aware

Libra prototypes with the prototype tools bar work as they are. Any other prototype can describe
its screens, states and variants for the inspector:

```html
<script>
  window.workshopEnv = {
    screens: [{ group: "App", name: "Inbox" }, { group: "App", name: "Settings" }],
    screen: () => currentScreenName(),
    go: (name) => showScreen(name),
    states: ["Default", "Empty", "Error"],
    setState: (s) => setDemoState(s),
    variants: () => [{ label: "Density", options: ["Comfortable", "Compact"], value: density }],
    setVariant: (label, option) => setDensity(option),
    theme: (t) => document.documentElement.setAttribute("data-theme", t),
  };
</script>
```

## Command line

```bash
node bin/workshop.js help
```

`serve`, `mcp`, `connect <folder>`, `sync`, `clone <url> [folder]`, `list`,
`import <file.html | folder>`, `fork <env>`, `version <env>`, `restore <env> <n>`,
`screenshot <env>`, `tasks`, `selection`, `agent`. Every command takes `--workspace <dir>` (or
`$WORKSHOP_DIR`).

## Safety

- The server listens on `127.0.0.1` and refuses requests addressed to any other host name, so a web
  page elsewhere can't reach it by DNS rebinding. Every change needs an `x-workshop: 1` header,
  which cross-site forms and images can't send.
- Network sharing opens a second port that serves share links only: each link reaches one
  prototype, read only (or read and comment), and can be turned off.
- Prototypes run in the same origin as the canvas, which is what lets the canvas select and edit
  their elements. Only add prototypes you trust, as you would with a local dev server.
- File paths from requests and agents are resolved inside their environment folder; `..` and dot
  files are refused. Uploads, logs, versions and selections are size-capped.
- Git is run as a program with a list of arguments, never through a shell. A remote's address has
  to be one of four plain shapes (no `ext::`, no `file://`, nothing starting with `-`, no password
  in it), a password found in an address set by hand is never shown, git can't stop to prompt,
  every call has a time limit, and only Atelier's own paths are ever staged. `.workshop/` is
  ignored and never committed.

## Tests

`test/slop.test.js` is a gate against sloppy work: it counts things like filler words, dashes used
as pauses, colours written outside the tokens, sizes off the scale, unused classes and imports,
and fixed inline styles, and fails if any count is above zero.

```bash
npm test
```

## Look and Libra assets

Atelier wears Libra's design system, because it is a Libra product: a grey shell with 12px between
its regions, every region a 12-round card (Home's sidebar and view, the editor's panels and canvas),
one 44px header height, ink for the main action, grey fills for the rest, and Libra's type ramp and
tokens (the block at the top of `ui/app.css`). It is light only. No font files are in this
repository: the interface is set in Fakt where it is installed and in Inter otherwise. The
inspector's swatches show the prototype's own tokens.

The inspector's controls follow DialKit: each number is a bar with its label and value inside —
drag or click it to set (bars with a range fill to the value), click the number to type, arrow keys
to step. Every field in the inspector is the same bar (one height, corner, tint and inset), with
labels in grey, values in ink, and numbers in the interface font so they line up.

The Libra logo, icons, design tokens and the Fourth Age prototype belong to Libra. They are not
covered by this repository's open-source licence and are not for reuse outside this project.
Libra's font files, logo and icons are not in this folder.
