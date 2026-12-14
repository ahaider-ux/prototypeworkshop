import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const UI = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "ui");
const read = (f) => fs.readFileSync(path.join(UI, f), "utf8");

// The canvas owns some short class names (.note, .box, .toast, .pin…) with absolute positioning and
// borders. A list or a piece that reuses one as a modifier inherits all of that, so these get a prefix.
test("ui: list and intro pieces never reuse the canvas's own class names as modifiers", () => {
  const css = read("app.css");
  for (const cls of ["note", "box", "toast", "pin"]) assert.match(css, new RegExp(`(^|\\n)\\.${cls}\\{`), `.${cls} is a global rule`);
  const panels = read("panels.js");
  assert.doesNotMatch(panels, /class="k \$\{x\.kind\}"/, "the notes feed's kind icon must be prefixed (k-box, k-note)");
  assert.match(panels, /class="k k-\$\{x\.kind\}"/);
  assert.match(read("intro.js"), /"p-" \+ c/, "intro pieces are prefixed p-");
});

// A prototype page loading behind the intro takes the main thread for 50–100 ms at a time and the
// intro stutters. Every frame that loads a page goes through loadPage/pagesFree, which hold while
// the intro plays; only resets to about:blank may set src directly.
test("ui: prototype pages load through the intro's gate", () => {
  for (const f of ["app.js", "canvas.js", "gfx.js"]) {
    const src = read(f);
    const direct = [...src.matchAll(/\b(?:fr|f|frame|b\.frame|e\.frame)\.src\s*=\s*([^;\n]+)/g)].map((m) => m[1].trim()).filter((v) => v !== '"about:blank"' && v !== "src" && !v.startsWith("apart === src")); // the pool sets its own frame after pagesFree()
    assert.deepEqual(direct, [], `${f} sets a frame's src without loadPage: ${direct.join(", ")}`);
  }
  assert.match(read("gfx.js"), /await pagesFree\(\)/, "the background pool waits for the intro");
  const intro = read("intro.js");
  assert.match(intro, /holdPages\(\)/);
  assert.equal((intro.match(/releasePages\(\)/g) || []).length, 2, "both endings (landing and skip) release the pages");
});

// Saved drawings: the CSS kept is what matches the picture, tested with states taken off. Taking
// them off must never change what a selector means (".a > .b" once became ".a >* .b" and dropped
// rules the page needed).
test("snap: selectors lose their states, never their meaning", async () => {
  const { bareSelector } = await import("../ui/snap.js");
  const cases = {
    ".a > .b": ".a > .b",
    ".a + .b ~ .c": ".a + .b ~ .c",
    "a:hover": "a",
    ".x::before": ".x",
    ".nav li:hover > a": ".nav li > a",
    ".a:hover::after": ".a",
    "[x]:focus-visible": "[x]",
    ":hover": "*",
    ".a > :focus-visible": ".a > *",
    ":root .t": "html .t",
    ".l:nth-child(2n):hover": ".l:nth-child(2n)",
  };
  for (const [sel, want] of Object.entries(cases)) assert.equal(bareSelector(sel), want, sel);
});

// Hidden parts of a page are left out of its drawing, matched element for element between the page
// and its copy. The page's list must be its root's descendants like the copy's: document-wide it
// includes <html> itself, the two never line up and nothing was ever left out.
test("snap: the page and its copy are matched from the same root", () => {
  const src = read("snap.js");
  assert.match(src, /const all = \[\.\.\.doc\.documentElement\.querySelectorAll\("\*"\)\]/);
  assert.doesNotMatch(src, /const all = \[\.\.\.doc\.querySelectorAll\("\*"\)\]/);
});

// A tooltip drawn as ::after inside its button is still laid out when invisible: it made the panels
// scroll sideways (and so shift when something in them took focus) and was clipped at panel edges.
// Tooltips are one floating element (initTips in lib.js).
test("ui: tooltips float outside the panels", () => {
  const css = read("app.css");
  assert.doesNotMatch(css, /\[data-tip\][^{]*::after/, "no tooltip drawn inside its control");
  assert.match(read("lib.js"), /export function initTips\(\)/);
  assert.match(read("app.js"), /initTips\(\)/);
});

// The editor's left panel has three tabs that always show their names (Layers, Agent, Activity), so
// nothing opens, closes or shifts when you pick one; each tab's sections are a switch under it. The
// thumb is the selected tab's own box.
test("ui: the left panel is three labelled tabs with sections", () => {
  const html = read("index.html");
  const tabs = [...html.matchAll(/data-g="(\w+)" data-t="\w+" role="tab"[^>]*>.*?<span class="lb">(\w+)<\/span>/g)].map((m) => `${m[1]}:${m[2]}`);
  assert.deepEqual(tabs, ["layers:Layers", "agent:Agent", "activity:Activity"]);
  const css = read("app.css");
  assert.doesNotMatch(css, /\.ltabs \[data-t\] \.lb\{[^}]*width:0/, "labels are never hidden");
  assert.doesNotMatch(css, /--lbw/);
  const panels = read("panels.js");
  assert.doesNotMatch(panels, /ICON = small \? 30 : 32/, "the pill is placed from computed geometry, not constants");
  assert.match(panels, /if \(at === pillAt\) return/, "a re-render never snaps the pill");
});

// Found clicking through branching and merging:
// - the activity feed's list was .acts, the same name as the banner's button row, which then stacked
//   its buttons in a column and hung "Review and merge" off the banner;
// - the toasts' inset lived on the stage, so the toasts (outside it) got none and sat over the top-left corner;
// - a field inside .afld-in drew its own ring inside the wrapper's: two rings.
test("ui: branch banner, toast placement and field focus", () => {
  const css = read("app.css");
  assert.doesNotMatch(css, /(^|\n)\.acts\{[^}]*flex-direction:column/, "no bare .acts column rule");
  assert.match(read("panels.js"), /class="actfeed"/);
  assert.match(css, /\.app\{--tr:calc\(264px \+ var\(--gutter\) \* 3\)\}/, "where the toasts sit (left of the docked right panel) is set on the whole app");
  assert.match(css, /\.toasts\{right:var\(--tr\);top:56px\}/);
  assert.match(css, /\.afld-in input:focus-visible\{box-shadow:none\}/);
});

// An older workspace answer must never overwrite a newer one (it keeps a stale look and picture).
test("ui: workspace loads are order-safe", () => {
  const app = read("app.js");
  assert.match(app, /if \(seq !== wsSeq\) return wsLatest;/);
  assert.match(app, /envFetched\.get\(e\.id\) \|\| 0\) > started/);
});

// On a phone the home bar's two pills used to fight for the width: the left one shrank to a stub
// and the right one ran off the screen. Below 700px the bar keeps the name, the view switch and an
// icon-only Import (Connect a folder is in the space menu).
// Opening a prototype fades the bar out on #home; a fresh canvas must clear that, or the bar stays
// invisible when you come back.
test("ui: coming back to the home canvas shows it again, and Connect stays reachable", () => {
  assert.match(read("app.js"), /label: "Connect a folder…"/, "Connect stays reachable from the space menu");
  const home = read("home.js");
  const mount = home.slice(home.indexOf("export function mountHomeCanvas"));
  assert.ok(mount.indexOf('host.classList.remove("hleaving")') < mount.indexOf("host.append(root)"), "mount clears the leaving state first");
  assert.match(home.slice(home.indexOf("destroy()")), /host\.classList\.remove\("hleaving"\)/);
});

// The wordmark is set in the interface face, as every title is: there is no display face of its own
// (a slab, then a bold sans, were each tried for it and each made the app read as a second brand).
test("ui: the wordmark is set in the interface face", () => {
  const css = read("app.css");
  assert.ok(!/--display|--serif/.test(css), "no display or serif token");
  assert.match(css, /\.tlogo b\.wm\{font-family:var\(--fakt\);font-size:18px;font-weight:500\}/);
  assert.match(css, /\.ilock\{[^}]*font:500 136px\/1 var\(--fakt\)/, "the intro's lockup is the same face and weight, so it lands on the header's");
  for (const f of ["app.js", "panels.js", "canvas.js", "home.js", "lib.js"]) assert.ok(!/--display|--serif/.test(read(f)), `${f} sets a face of its own`);
});

// The comment peek greys its header's meta text with ".pinpeek .ph span", which outranked the
// avatar's own colour: an agent's "C" went grey on black and all but vanished.
test("ui: a comment peek's avatar keeps its letter colour", () => {
  const css = read("app.css");
  assert.ok(!/\.pinpeek \.ph span\{/.test(css), "the meta-text rule must not reach the avatar span");
  assert.match(css, /\.pinpeek \.ph span:not\(\.cav\)\{color:var\(--text-secondary\)\}/);
});

// The intro's ending: the pin was the i's dot, so as it flies into the header the word takes a real
// "i" and the header's spacing (it used to land dotless and gain its dot at the swap), and the
// flight eases in and out (an ease-out alone covered half the way in the first frames: a jump).
test("ui: the intro lands letter for letter on the header logo", () => {
  const js = read("intro.js");
  const land = js.slice(js.indexOf("const landInHeader"), js.indexOf("const onKey"));
  assert.match(land, /li\.textContent = "i"/);
  assert.match(land, /classList\.add\("flying"\)/);
  assert.ok(land.indexOf('li.textContent = "i"') < land.indexOf("getBoundingClientRect"), "swap before measuring");
  assert.match(land, /cubic-bezier\(\.65,0,\.25,1\)/);
  const css = read("app.css");
  // the lockup and the header's word are spaced alike: neither is tracked, so nothing shifts on landing
  assert.ok(!/\.ilock[^{]*\{[^}]*letter-spacing/.test(css) && !/\.tlogo b\.wm\{[^}]*letter-spacing/.test(css), "the flying word and the header's are spaced alike");
  assert.ok(!/letter-spacing:\s*-/.test(css), "no negative letter-spacing anywhere");
});

// The intro is product-led but restrained: the first version was a wall of ~20 app parts at once
// and read as generated. It tells one story with a few large pieces, and has no rainbow ink tray
// or copied side panel.
test("ui: the intro's scene stays focused", () => {
  const js = read("intro.js");
  const pieces = js.slice(js.indexOf("const PIECES = () => ["), js.indexOf("];", js.indexOf("const PIECES = () => [")));
  const n = (pieces.match(/^\s*\["/gm) || []).length;
  assert.ok(n > 0 && n <= 8, `${n} pieces on screen at once`);
  for (const busy of ["inktray", "ltabs", "rcard", "ccomp", "note warm"]) assert.ok(!pieces.includes(busy), `the scene brings back "${busy}"`);
});

// The ending: the pin fades as the word sets off for the header, and the header's own pin appears
// only once the word is in place (it used to fly along and hop, which read as fussy).
test("ui: the intro's pin steps aside while the word lands", () => {
  const js = read("intro.js");
  const land = js.slice(js.indexOf("const landInHeader"), js.indexOf("const onKey"));
  assert.match(land, /mk\.animate\(\[\{ opacity: 1/);
  assert.match(land, /classList\.add\("pinin"\)/);
  assert.ok(land.indexOf('classList.remove("landing")') < land.indexOf('classList.add("pinin")'), "the header pin appears as the word is set");
  assert.match(read("app.css"), /\.tlogo\.pinin \.pinmark\{animation:i-pinin/);
});

// Made-up apps once filled the canvas and the intro, with no real buttons behind them. Cards are
// only real prototypes; a spare place is an empty-state card whose click does the real thing, and
// the intro's screens are Atelier's own sample prototype, loaded for real, not a fake design.
test("ui: nothing made up stands in for a prototype", async () => {
  const app = read("app.js");
  const level = app.slice(app.indexOf("function homeLevelOf"), app.indexOf("function renderHomeCanvas"));
  for (const run of ["run: openImport", "run: () => openSpaces()", "run: openConnect", "run: () => createBranch(root.id)"]) assert.ok(level.includes(run), `the canvas's placeholder cards do something real: ${run}`);
  assert.match(read("home.js"), /if \(act && !act\.deep\) return act\.run\?\.\(\);/);
  // the intro's screens are the sample prototype itself, loaded, never a drawn stand-in
  const intro = read("intro.js");
  const page = intro.slice(intro.indexOf("const PAGE = "), intro.indexOf("\n", intro.indexOf("const PAGE = ")));
  assert.match(page, /<iframe class="ipage" src="\/ui\/sample\.html"/, "the intro's screens are the real sample");
  assert.ok(!/class="ipg|class="pc"|pempty/.test(intro), "no made-up page, project cards or drawn screens");
  // and it tells the loop as the app does: the ask box, a branch's title with the app's own status words, a merge
  const { branchStatus } = await import("../ui/boardfacts.js");
  for (const st of [branchStatus({ working: 1 }), branchStatus({ changes: 1 })]) assert.ok(intro.includes(st.label), `the intro says "${st.label}" as the canvas does`);
  assert.match(intro, /class="tbask"/);
  assert.match(intro, /class="srow"/);
  assert.match(intro, /Merged into Main/);
  // flat paper: no gradient behind the intro and no gloss on its tiles (the owner asked for no gradient)
  const css = read("app.css");
  assert.match(css, /\.intro::before\{[^}]*background:var\(--i-paper\);/);
  assert.ok(!/--i-studio|--i-lit|--studio:/.test(css), "no gradient tokens for the intro");
});

// Atelier is light only. There was a dark theme with a switch in the menu; the owner asked for it
// to go. Nothing reads a saved theme, nothing offers one, and the stylesheet has no dark rules.
// (A prototype's own light or dark theme, in its Settings, is the prototype's and is untouched.)
test("ui: the app is light only", () => {
  const html = read("index.html");
  const app = read("app.js");
  const css = read("app.css");
  assert.match(html, /<html lang="en" data-ltheme="light">/);
  assert.ok(!/atelier-theme|ws-theme|prefers-color-scheme/.test(html + app), "nothing reads or follows a theme");
  assert.ok(!/setTheme|THEME_KEY/.test(app) && !/head: "Appearance"/.test(app), "and nothing offers one");
  assert.ok(!/data-ltheme="dark"/.test(css), "no dark rules");
  assert.match(css, /color-scheme:light;/);
});

// The pin lands on the ı's stem in whatever font is showing: it's placed from layout (a 1ex
// marker on the letter's baseline), not from a canvas measurement that may use another font.
test("ui: the intro pin is placed from the live font's layout", () => {
  const js = read("intro.js");
  assert.match(js, /export function stemOf\(word, li\)/);
  assert.match(js, /height:1ex;vertical-align:baseline/);
  const place = js.slice(js.indexOf("function dotAt"), js.indexOf("return finished;", js.indexOf("function dotAt")));
  assert.match(place, /stemOf\(word, li\)/);
  assert.match(place, /function placeDot\(now\) \{\s*const \{ cx, cy, size \} = dotAt\(\);/, "the drop and the wait above use the same spot");
  assert.ok(!/measureText|getContext/.test(js), "no canvas measurement");
});

// Every section the seven old tabs held is still there, under one of the three, and the thumb is
// placed from the selected tab's own box (nothing to measure, so nothing to get wrong while hidden).
test("ui: every panel section lives under one of the three tabs", () => {
  const js = read("panels.js");
  const groups = js.slice(js.indexOf("const GROUPS = {"), js.indexOf("const SECTIONS"));
  for (const t of ["file", "screens", "agents", "recipes", "activity", "notes", "history"]) assert.ok(groups.includes(`["${t}",`), t);
  const move = js.slice(js.indexOf("function movePill"), js.indexOf("function movePill") + 500);
  assert.match(move, /if \(!pill \|\| !sel \|\| !bar\.offsetParent\) return;/, "skips while hidden");
  assert.match(move, /sel\.offsetLeft/);
  assert.ok(!/measureLabels/.test(js));
});

// The home is one main area: every level of the canvas and the Activity page render into it, and
// each has a route.
test("ui: the home renders into one main area", () => {
  const app = read("app.js");
  assert.match(app, /if \(home\.querySelector\("\.hside"\)\) return home;/, "the shell is built once");
  assert.match(app, /const homeMain = \(\) => homeShell\(\)\.querySelector\("\.hview"\);/, "views render into the view, under the bar");
  const canvas = app.slice(app.indexOf("function renderHomeCanvas"), app.indexOf("// Esc goes up a level"));
  assert.ok(canvas.includes("homeMain()") && !/\$\("home"\)\.replaceChildren/.test(canvas), "the canvas fills only the main area");
  const act = app.slice(app.indexOf("function renderActivityPage"), app.indexOf("\n}\n", app.indexOf("function renderActivityPage")));
  assert.ok(act.includes("main.replaceChildren") && !/\$\("home"\)\.replaceChildren/.test(act));
});

// The product pictures ship in the app, so they follow the same content rules as live art: no
// people or avatars, no placeholder text, and a pointer only on a control it's acting on.
test("ui: product pictures keep to the content rules", () => {
  const v = read("visuals.js");
  const art = v.slice(v.indexOf("const ART = {"), v.indexOf("// what each guide says"));
  assert.ok(!/class="cav|avatar|lorem|placeholder|John|Jane/i.test(art), "no avatars, people or placeholder text");
  // a pointer is either aimed at a control (data-aim) or a labelled cursor ("You", "Claude")
  const pointers = (art.match(/\$\{pointer\}/g) || []).length;
  const owned = (art.match(/\$\{pointer\}<b class="pv-tag/g) || []).length + (art.match(/cls: "pv-aim"/g) || []).length;
  assert.equal(pointers, owned, "every pointer has a control or a name");
  // each picture says its point in a short headline (Paper-style), and never repeats its guide's title
  for (const m of v.matchAll(/\{ id: "([a-z]+)", title: "([^"]+)"/g)) {
    const pic = art.slice(art.indexOf(`  ${m[1]}: () =>`), art.indexOf("\n\n", art.indexOf(`  ${m[1]}: () =>`)));
    assert.match(pic, /head\("/, `${m[1]} has a headline`);
    assert.ok(!pic.toLowerCase().includes(m[2].toLowerCase()), `${m[1]}'s picture repeats its title`);
  }
  const ids = [...v.matchAll(/\{ id: "([a-z]+)", title:/g)].map((m) => m[1]);
  assert.equal(ids[0], "intro", "the flow starts with the intro step");
  for (const id of ids) assert.ok(art.includes(`  ${id}: () =>`), `${id} has its picture`);
});

// The intro's letters used to rise and overshoot as they typed, and the word changed its spacing as
// it set off for the header, so letters jumped. Typed letters now appear where they stand, the
// spacing is the header's from the start, and the last flash's pin is exactly the lone pin.
test("ui: the intro's letters and pin never jump", () => {
  const css = read("app.css");
  assert.match(css, /\.ilock \.lt\{opacity:0;filter:blur\(3px\)\}/);
  assert.ok(!/\.ilock \.lt(\.on)?\{[^}]*transform/.test(css), "no rise or overshoot on letters");
  const lock = /\.ilock\{[^}]*letter-spacing:([-.\d]+em)/.exec(css)?.[1];
  const flying = /\.ilock\.flying\{letter-spacing:([-.\d]+em)\}/.exec(css)?.[1];
  assert.equal(lock, flying, "the word keeps its spacing when it flies");
  assert.match(css, /\.itile\.f4 \.ibrand \.pinmark\{width:75%;height:75%;--m-b:var\(--text-accent\)/, "the last flash is the lone pin's size and colour");
  assert.ok(!/"hop"/.test(read("intro.js")), "the pin waits above the ı, measured, not at a fixed hop");
});

// The mark has depth everywhere it appears: light, shade, a top rim and a set-in eye, from shared
// gradients; and Atelier has an app icon in the tab.
test("ui: the mark has depth, and the tab has the app icon", () => {
  const html = read("index.html");
  for (const id of ["pm-light", "pm-shade", "pm-rim", "pm-eye"]) assert.ok(html.includes(`id="${id}"`), id);
  for (const src of [html, read("intro.js")]) assert.match(src, /class="pb"[^>]*\/><path class="pl"[^>]*\/><path class="ps"[^>]*\/><path class="pr"/);
  assert.match(html, /<link rel="icon" type="image\/svg\+xml" href="data:image\/svg\+xml,/);
});

// With few prototypes everything is on screen at once, and the group stays centred; coming back
// used to centre the opened card instead, but only sometimes (the canvas's real width arrives after
// mount). Now: everything fits → the group is centred, on mount, on resize and on update; otherwise
// coming back centres the prototype you opened.
test("ui: a canvas that fits stays centred; a bigger one returns to what you opened", () => {
  const home = read("home.js");
  assert.match(home, /const fitsView = \(\) =>/);
  assert.match(home, /if \(backCell && !fitsView\(\)\) \(cam\.x = -backCell\.x \* CW\)/);
  assert.match(home, /if \(fitsView\(\) && !drag && !glide && !leaving\) Object\.assign\(cam, middle\(\)\);/, "on resize");
  assert.match(home, /if \(fitsView\(\)\) Object\.assign\(cam, middle\(\)\);/, "on update");
});

// Navigation works the way a file browser's does. The header's row is Home and the prototypes you
// have open (files as tabs). The home's sidebar stays and holds the places: search (the command
// palette), Home, Guides, Activity, what you opened last, and every project with its branches one
// click away. It is a card on the shell, as the editor's panels are, so home and editor read as one app.
test("ui: the home is an app shell: a sidebar that stays, files as tabs", () => {
  const app = read("app.js");
  const tabs = app.slice(app.indexOf("function renderTabs()"), app.indexOf("function closeTab"));
  assert.match(tabs, /\[\["home", IC\.home, "Home"\]\]/, "Home, then the open prototypes");
  const shell = app.slice(app.indexOf("function homeShell()"), app.indexOf("const homeMain"));
  for (const piece of ['class="hside"', 'class="lhd"', 'class="hsearch"', 'class="pgs hnav"', 'class="pgs hrecent"', 'class="pgs htree"', 'class="htop"', 'class="hview"']) assert.ok(shell.includes(piece), piece);
  assert.match(shell, /\[data-a="search"\]'\)\.onclick = openPal;/, "search opens the command palette");
  const side = app.slice(app.indexOf("function renderSide"), app.indexOf("// Each Learn step offers"));
  assert.match(side, /kid\(IC\.fork, b\.name, branchStatus\(branchFacts\(b\)\)\.tone, \(\) => go\(b\.id\)\);/, "a branch is one click from the sidebar, with where it stands");
  assert.match(side, /\[\.\.\.lastPage\.values\(\)\]\.reverse\(\)/, "what you opened last");
  const show = app.slice(app.indexOf("function showHome()"), app.indexOf("const goSection"));
  assert.ok(show.indexOf("S.homeSection = sec;") < show.indexOf("renderTabs();"));
  const css = read("app.css");
  assert.match(css, /\.hside\{[^}]*width:241px;[^}]*border-radius:var\(--r-panel\);background:var\(--bg-base\);border:\.5px solid var\(--border-subtle\);box-shadow:var\(--sh-sm\)/, "the sidebar is a card on the shell");
  assert.match(css, /\.hmain\{[^}]*border-radius:var\(--r-panel\);background:var\(--bg-layer\)/, "and so is the view beside it");
  assert.match(css, /\.home\{[^}]*gap:var\(--gutter\);padding:0 var\(--gutter\) var\(--gutter\)\}/, "12 around and between them");
  assert.ok(!/\.hdock|\.hdpill|\.hpathbar/.test(css), "no floating bars left over");
  assert.match(css, /\.home\{[^}]*background:none\}/, "Home sits on the app's shell");
  assert.ok(!/\.pv-tag\.agent\{[^}]*--i-orange/.test(css), "agents are ink, as in the app");
});

// The bar over the home's view says where you are and offers what a file browser offers: filters
// with counts (inside a project), a sort, grid or canvas, and the one main action for the level.
// The grid holds the level's own things and nothing else. It used to hold dashed "Add a prototype",
// "Connect a folder" and "Connect your AI tool" tiles among the files, a Projects | Guides switch
// that repeated the sidebar, a table of facts on every card and an inverse card for each project.
test("ui: the home is a file browser: files in the grid, one New button, a menu on every card", () => {
  const app = read("app.js");
  const top = app.slice(app.indexOf("function renderHomeTop"), app.indexOf("// a hand-drawn line from Atelier's own pen engine"));
  assert.match(top, /class="hcrumb"/);
  assert.ok(!top.includes("htabs2"), "the bar is where you are, how to see it and the action: it fits at 1024 wide");
  assert.ok(!/tab\("Guides"|tab\("Projects"/.test(top), "Guides is a place in the sidebar, not a second switch in the bar");
  assert.match(top, /dropdown\(\{ value: S\.homeSort \|\| "edited", options: \[\{ label: "Sort by: Last edited"/);
  assert.match(top, /segmented\(\[\{ label: "Grid", value: "grid" \}, \{ label: "Canvas", value: "canvas" \}\]/);
  assert.match(top, /\$\{IC\.fork\}New branch<\/button>`\) : h\(`<button type="button" class="\$\{rs\.length \? "createbtn" : "dbtn"\} sm" aria-haspopup="menu">\$\{IC\.plus\}New prototype<\/button>`\)/, "the main action fits the level, and is quiet where the empty page holds it");
  assert.match(top, /\(\) => newMenu\(main, \{ align: "right" \}\)/);
  const nm = app.slice(app.indexOf("function newMenu"), app.indexOf("// The bar over the home's main area"));
  for (const way of ['label: "Import HTML"', 'label: "Connect a folder"', 'label: "Open the sample"']) assert.ok(nm.includes(way), `New offers: ${way}`);
  assert.match(app, /const homeView = \(\) => \(store\.get\("ws-home-view", "grid"\) === "canvas" \? "canvas" : "grid"\);/, "the grid is the default");
  // the grid: only guides are extra cards, and only on their own page
  const grid = app.slice(app.indexOf("function renderHomeGrid"), app.indexOf("function emptySpace"));
  assert.match(grid, /const guides = lv\.key === "guides" \? lv\.actions : \[\];/);
  assert.match(grid, /more: \(it, anchor\) => envMenu\(\{ anchor, env: it\.id \}\)/, "a card's menu is the one a branch has everywhere");
  assert.match(grid, /\} else empty = emptySpace\(\);/, "an empty space says so itself");
  assert.match(grid, /if \(inProject && lv\.items\.length > 1\) \{\n\s*const tabs = h\(`<div class="htabs2" role="tablist" aria-label="Show"><\/div>`\);/, "a project's filters sit under its title, over what they filter");
  assert.match(grid, /b\.querySelector\("\.tct"\)\.textContent = String\(lv\.items\.filter\(test\)\.length\);/, "each with its count");
  const level = app.slice(app.indexOf("function homeLevelOf"), app.indexOf("function renderHomeCanvas"));
  assert.equal((level.match(/line: cardLine\(\{ kind: "(main|branch|project)"/g) || []).length, 3, "every card has its one line");
  assert.ok(!/rows: \[\[/.test(level), "no table of facts");
  const browse = read("browse.js");
  assert.match(browse, /<div class="bcard"><button type="button" class="bopen">/, "the face opens it");
  assert.match(browse, /class="ib24 bmore" aria-haspopup="menu">/, "More is a button of its own");
  assert.match(browse, /c\.oncontextmenu = \(e\) => \(e\.preventDefault\(\), more\(it, btn\)\);/, "and a right-click");
  assert.match(browse, /c\.querySelector\("\.bmeta"\)\.textContent = it\.line \|\| "";/);
  assert.match(browse, /c\.querySelector\("\.bhd b"\)\.textContent = a\.title;/, "a guide's title, not a <b> inside its picture");
  assert.ok(!/class="bcard \$\{/.test(browse) && !/"new"/.test(browse), "no placeholder tiles");
  const css = read("app.css");
  assert.ok(!/\.bcard\.main|\.bcard\.new|\.brow\b/.test(css), "no inverse card, dashed tile or fact rows left in the styles");
  assert.match(css, /\.bcard:hover \.bmore,\.bmore:focus-visible,\.bmore\[aria-expanded="true"\]\{opacity:1\}/, "More shows on hover, on focus and while open");
  assert.match(css, /@media \(hover:none\)\{\.bmore\{opacity:1\}\}/, "and always where there is no hover");
  // a card's menu doesn't offer to close a tab that isn't open
  assert.match(app, /S\.tabs\.includes\(id\) \? \[\{ label: "Close tab"/);
});

// A space with nothing in it is its own first step. It showed a greeting, a five-step card, three
// dashed tiles, a filled Import in the bar and a filled Connect in the header: six ways to start.
// Now: what goes here, one filled button (the sample), and bringing your own beside it.
test("ui: an empty space has one way in", () => {
  const app = read("app.js");
  const em = app.slice(app.indexOf("function emptySpace"), app.indexOf("function newMenu"));
  assert.match(em, /<h1>No prototypes yet<\/h1><p>A prototype is an HTML file or a folder of them\./, "what's empty, and what goes here");
  assert.equal((em.match(/class="createbtn"/g) || []).length, 1, "one filled button");
  assert.match(em, /class="createbtn" data-a="sample">\$\{IC\.play\}Open the sample</);
  assert.match(em, /\[data-a="sample"\]'\)\.onclick = addSample;/);
  assert.match(em, /\[data-a="import"\]'\)\.onclick = openImport;/);
  const grid = app.slice(app.indexOf("function renderHomeGrid"), app.indexOf("function emptySpace"));
  assert.match(grid, /if \(rs\.length\) \{\n\s*head\.append\(homeGreeting\(rs\)\);\n\s*const fs = firstStepsCard\(rs\);\n\s*if \(fs\) head\.append\(fs\);\n\s*\} else empty = emptySpace\(\);/, "no greeting or steps over an empty space");
  assert.ok(!app.includes("Start with the sample"), "one name for it: Open the sample");
  const side = app.slice(app.indexOf("function renderSide"), app.indexOf("// Each Learn step offers"));
  assert.match(side, /\[data-k="projects"\]'\)\.hidden = !rs\.length;/, "the sidebar has no empty Projects section");
});

// The sidebar's top is the space: its name opens the switcher (it was a label, and the switcher was
// only behind the logo), and + is the same New menu as the bar's.
test("ui: the sidebar's space name is the switcher", () => {
  const app = read("app.js");
  const shell = app.slice(app.indexOf("function homeShell()"), app.indexOf("const homeMain"));
  assert.match(shell, /<button type="button" class="ttl hs-space" data-a="space" aria-haspopup="menu">/);
  assert.match(shell, /\[data-a="space"\]'\)\.onclick = async \(e\) => \(spaceList \|\| \(await loadSpaces\(\)\), wsMenu\(e\.currentTarget\)\);/);
  assert.match(shell, /\[data-a="new"\]'\)\.onclick = \(e\) => newMenu\(e\.currentTarget\);/);
  assert.match(app, /function wsMenu\(anchor = \$\("wsBtn"\)\) \{/);
  assert.match(app, /kbd: where\(x\), checked: false, onClick: \(\) => switchSpace\(x\.path\)/, "two spaces with one name say where they are");
});

// Reviewing a branch shows what you are deciding on: Main and the branch's version of the same
// screen, side by side, then the changes by name. It was a list of selectors and CSS values.
test("ui: the review shows before and after, and names what changed", () => {
  const app = read("app.js");
  const rv = app.slice(app.indexOf("async function openReview"), app.indexOf("async function updateFromMain"));
  assert.match(rv, /pics = boardPics\(\[before, after\]\);/);
  assert.match(rv, /<div class="rvcmp"><figure><figcaption><\/figcaption><\/figure><figure><figcaption><\/figcaption><\/figure><\/div>/);
  assert.match(rv, /\[pageName\(parent\), env\.name\]\.forEach\(/, "Main on the left, the branch on the right");
  assert.match(rv, /onClose: \(\) => pics\?\.stop\(\)/, "the pictures stop listening when the dialog closes");
  assert.match(rv, /const said = changeName\(c\);/);
  assert.match(rv, /<span class="k" title="\$\{esc\(said\.tip\)\}">\$\{esc\(said\.name\)\}<\/span>/, "the selector is the tooltip");
  assert.match(rv, /plainValue\(fmt\(c\.branch, c\.key\)\)/);
  assert.ok(!rv.includes("Design overrides") && !rv.includes("esc(c.label)"), "no stylesheet words");
  assert.ok(!rv.includes("kept in the decision log that agents read</span>"), "no helper sentence beside the label");
  const browse = read("browse.js");
  assert.match(browse, /if \(jobs\.length\) G\.also\(jobs\);/, "asked for beside the canvas's own list, not in place of it");
  assert.match(read("gfx.js"), /export function also\(jobs\) \{/);
});

// A request in the Agent tab said what it pointed at as "div.crumb". Layers have names everywhere
// a person reads them; the selector the agent was given is the tooltip.
test("ui: a request names the layer it pointed at", () => {
  const panels = read("panels.js");
  assert.match(panels, /class="actx" title="\$\{esc\(t\.selection\.selector \|\| t\.selection\.label\)\}">\$\{esc\(nameFromSelector\(t\.selection\.selector \|\| t\.selection\.label\)\)\}</);
  assert.ok(!/class="actx"[^`]*>\$\{esc\(t\.selection\.label\)\}/.test(panels), "not the selector as a name");
});

// The intro can be left: a click anywhere or Esc always did it, but nothing on screen said so.
test("ui: the intro has a Skip you can see", () => {
  assert.match(read("intro.js"), /<button type="button" class="ghbtn sm iskip">Skip intro<\/button>/);
  assert.match(read("app.css"), /\.intro\.land \.iskip,\.intro\.still \.iskip\{display:none\}/, "gone once it's landing, and from the still");
});

// The Home tab was class "tab home", and ".home" is the home page itself: the tab took the page's
// background, so it looked selected when it wasn't. Its own name now.
test("ui: the Home tab doesn't share the home page's class", () => {
  assert.ok(!/class="tab home/.test(read("app.js")));
  assert.match(read("app.js"), /class="tab tab-home/);
  assert.ok(!/\.tab\.home\b/.test(read("app.css")));
});

// The editor has two states: Design (the canvas) and Prototype (one screen as large as the window
// allows, running as the app, with a bar to move between screens and go back). Prototype is a
// button, not a mode of the canvas bar: it sits at the top of the right panel, where editors put
// it. That button, Run in a frame's title and P open Prototype; there is no separate Present.
test("ui: Design and Prototype are the editor's two states", () => {
  const html = read("index.html");
  assert.ok(!/id="modeSw"/.test(html) && !/id="presentBtn"/.test(html));
  assert.match(html, /class="tbmodes" role="tablist"[^>]*>.*data-m="edit"[^>]*>.*Edit<\/button>.*data-m="mark"[^>]*>.*Mark up<\/button><\/div>/);
  assert.ok(!/data-m="proto"/.test(html), "the bar's modes are what you do on the canvas: Prototype is not one of them");
  assert.match(html, /<div class="rtop"><button type="button" class="dbtn sm" id="interactBtn" data-tip="Run the selected frame · P">.*Prototype<\/button><button type="button" class="dbtn sm" id="shareBtn">Share<\/button>/, "Prototype and Share head the right panel");
  assert.equal((html.match(/id="interactBtn"/g) || []).length, 1);
  const app = read("app.js");
  const fn = app.slice(app.indexOf("function present("), app.indexOf("function stopPresent"));
  assert.match(fn, /data-a="prev"[\s\S]*data-a="pick"[\s\S]*data-a="next"[\s\S]*Back to design/);
  assert.ok(!/hideT|opacity = "0"/.test(fn), "the bar stays put: nothing appears and disappears");
  assert.match(app, /on\("prototype", \(id\) => present\(id\)\);/);
  const cv = read("canvas.js");
  assert.match(cv, /run\.onclick = \(e\) => \(e\.stopPropagation\(\), fire\("prototype", it\.id\)\);/);
  assert.match(cv, /if \(S\.presenting\) return fire\("exit-present"\);/);
  assert.match(cv, /if \(k === "p" \|\| k === "P"\) return \$\("interactBtn"\)\.click\(\);/, "P is the same way in");
  assert.match(cv, /\$\("interactBtn"\)\.onclick = \(\) => \{\s*if \(S\.presenting\) return fire\("exit-present"\);/);
  // one name for the action (Run) and one for the state (Prototype): nothing is still called Present
  for (const f of ["panels.js", "canvas.js", "app.js", "index.html"]) assert.ok(!/[>"]Present[<" ]/.test(read(f)), `${f} still offers "Present"`);
  const css = read("app.css");
  assert.ok(!/\.app\.present \.top[,{]/.test(css), "the header stays in Prototype");
});

// The canvas bar is in two rows: what you're doing, then only that mode's tools, each with its name.
// Picking a tool (a click or its key) puts the bar in the tool's mode, so the two never disagree.
test("ui: the canvas bar shows one mode's labelled tools at a time", () => {
  const html = read("index.html");
  const bar = html.slice(html.indexOf('id="tb"'), html.indexOf('<aside class="rp"'));
  const tools = [...bar.matchAll(/<button type="button" class="tbtool[^"]*" data-tool="(\w+)" data-g="(\w+)"[^>]*>.*?<span class="tl">([^<]+)<\/span><\/button>/g)].map((m) => `${m[1]}:${m[2]}:${m[3]}`);
  assert.deepEqual(tools, ["move:edit:Select", "hand:edit:Hand", "frame:edit:Frame", "note:mark:Note", "box:mark:Highlight", "arrow:mark:Arrow", "comment:mark:Comment", "draw:mark:Draw"]);
  assert.equal((bar.match(/data-tool="/g) || []).length, tools.length, "no tool without a name and a mode");
  assert.match(bar, /id="bringBtn"[^>]*data-g="edit"/);
  assert.match(bar, /<form class="tbask" id="tbAsk"/, "asking is a box in the bar, not a button that opens a panel");
  assert.ok(!/id="askBtn"/.test(bar));
  assert.match(bar, /<div class="tbline">\s*<div class="tbmodes"/, "what you're doing and its tools share one line");
  const cv = read("canvas.js");
  assert.match(cv, /const MARK = new Set\(\["note", "box", "arrow", "comment", "draw"\]\);/);
  const fn = cv.slice(cv.indexOf("export function setTool("), cv.indexOf("export function setTool(") + 700);
  assert.match(fn, /const g = MARK\.has\(t\) \? "mark" : "edit";/);
  assert.match(fn, /tb\.dataset\.g = g;/);
  assert.match(fn, /m\.setAttribute\("aria-selected", String\(on\)\)/);
  assert.match(cv, /setTool\(m\.dataset\.m === "mark" \? lastMark : "move"\)/, "Mark up comes back to the tool you last marked with");
  const css = read("app.css");
  assert.match(css, /#tb\[data-g="edit"\] \.tbrow \[data-g="mark"\],#tb\[data-g="mark"\] \.tbrow \[data-g="edit"\]\{display:none\}/);
});

// A guide that explains something and offers nothing to do is a dead end: every step after the intro
// names an action, and the app gives each one a label and something real to run.
test("ui: every Learn step after the intro ends in a real action", () => {
  const v = read("visuals.js");
  const steps = [...v.matchAll(/\{ id: "(\w+)", title:[^\n]*?\}/g)];
  assert.ok(steps.length >= 6);
  const app = read("app.js");
  for (const [line, id] of steps) {
    if (id === "intro") continue;
    const t = line.match(/try: "(\w+)"/)?.[1];
    assert.ok(t, `the ${id} step offers something to try`);
    assert.match(app, new RegExp(`\\b${t}: [^\\n]*\\{ label: [^\\n]*run: `), `the app runs the ${t} action`);
  }
  assert.match(v, /tryB\.textContent = t \? t\.label/, "the button says what it does");
  assert.doesNotMatch(app, /Nothing here yet<\/b>[^`]*<\/div>`\)\);/, "the empty Activity page offers an action");
});

// The header is not a bar of its own: it sits on the shell, 44 tall, with no fill or rule, and the
// regions under it are the cards.
test("ui: the header sits on the shell, with no fill or rule of its own", () => {
  const css = read("app.css");
  for (const m of css.matchAll(/(^|\n)\.top\{([^}]*)\}/g)) {
    assert.doesNotMatch(m[2], /background:(?!none)/, ".top paints no background");
    assert.doesNotMatch(m[2], /border-bottom/, ".top draws no rule");
  }
  assert.match(css, /\.top\{height:44px;[^}]*padding:0 var\(--gutter\)\}/, "the one header height");
  assert.match(css, /\.app\{[^}]*background:var\(--bg-shell\)\}/, "the shell runs up behind the header");
  assert.match(css, /\.cv\{[^}]*background:none;/, "the canvas paints nothing of its own: its card does");
  assert.match(css, /\.stage\{position:relative;border-radius:var\(--r-panel\);background:var\(--bg-base\);/, "the canvas is a card, a step off the shell");
});

// No handwriting in the app: notes and hints are set in the interface face like everything else.
test("ui: no handwritten font anywhere in the app", () => {
  const css = read("app.css");
  assert.ok(!/--hand|Shantell|Atelier Hand|cursive/.test(css), "no hand font token, face or fallback");
  assert.ok(!/class="hand"/.test(read("app.js")));
});

// Connecting an AI tool is in the header until a tool is connected, then a status. It is a raised
// button, never the filled one: the filled button on a screen is the level's own action (New
// prototype, New branch, the sample), and two of them side by side read as two main actions.
test("ui: the header's connect button is a quiet one", () => {
  assert.match(read("index.html"), /class="dbtn sm agst cta" id="agentBtn"/);
  assert.match(read("app.js"), /\$\("agentBtn"\)\.className = on \? "dbtn sm agst" : "dbtn sm agst cta";/);
});


// Home is a canvas in levels you go into. The space: a block per project, and Guides, each drawn as
// a stack because there's a level inside. Inside a project: Main, each open branch (where it stands,
// its changes and comments, who started it) and a place to start a new one. Inside Guides: the
// guides. Entering Main or a branch opens its frames. The way back up is always there.
test("ui: the home canvas goes deeper, level by level", () => {
  const app = read("app.js");
  const level = app.slice(app.indexOf("function homeLevelOf"), app.indexOf("function renderHomeCanvas"));
  assert.match(level, /cue: "Enter", cls: "hproj", deep: true/, "a project is a block you enter");
  assert.match(level, /title: "Guides",[^\n]*cue: "Enter", deep: true,[^\n]*run: \(\) => goIn\("guides"\)/, "so is Guides");
  assert.match(level, /name: "Main", meta: \["The agreed version"/);
  assert.match(level, /const st = branchStatus\(f\);[\s\S]*meta: \[st\.label, branchCounts\(f\)/, "a branch says where it stands");
  assert.match(level, /title: "New branch"[^\n]*run: \(\) => createBranch\(root\.id\)/);
  assert.match(level, /open: \(it\) => go\(it\.id\)/, "Main or a branch opens its frames");
  assert.match(level, /open: \(it\) => goIn\(it\.id\)/, "a project is entered, not opened");
  assert.match(app, /const inside = \/\^#\\\/in\\\/\(\[\^\/\?#\]\+\)\$\/\.exec\(location\.hash\);/, "each project's level has a route");
  assert.match(app, /top\.querySelector\('\[data-a="up"\]'\)\.onclick = \(\) => \(S\.homeSection === "activity" \? goSection\("home"\) : goIn\(null\)\);/, "the way back up, in the bar");
  assert.match(app, /if \(e\.key !== "Escape" \|\| S\.view !== "home" \|\| !S\.homeIn/, "Esc goes up too");
  assert.ok(!/renderBoard|renderHomeList|renderLearnPage/.test(app), "one home");
  const home = read("home.js");
  assert.match(home, /\$\{it\.deep \? " hdeep" : ""\}/);
  assert.match(home, /list\[idx\]\?\.cue \|\| "Open"/, "the pointer says Enter or Open");
  assert.match(home, /memory\.set\(key, \{ x: -cx \* CW, y: -cy \* CH, id: act \? `action:\$\{act\.title\}` : it\.id \}\);/, "coming back up lands on the block you were in");
  const css = read("app.css");
  assert.match(css, /\.htile\.hdeep\{box-shadow:var\(--sh-card\),0 9px 0 -5px/, "a block with a level inside is a stack");
  assert.match(css, /\.htile\.hdeep\.chosen\{scale:1\.3;opacity:0;/, "entering it, the block grows and dissolves");
  assert.match(css, /@media \(prefers-reduced-motion:reduce\)\{\.htile\.hdeep\.chosen\{scale:none;opacity:1\}\}/);
  for (const t of ["--sh-card:", "--sh-card-hi:"]) assert.equal(css.split(t).length - 1, 1, `${t} is defined once`);
});

// A frame is editable as it stands, as in Figma: the frame under the pointer and the selected one are
// live, a click on content picks its layer at once (no "first click selects the screen"), and Run
// lives in the frame's title row rather than over the middle of the frame.
test("ui: frames are editable by default, and Run sits in the frame's title", () => {
  const cv = read("canvas.js");
  const plan = cv.slice(cv.indexOf("function planLive()"), cv.indexOf("function planSnapshots()"));
  assert.match(plan, /if \(S\.mode === "design" && \(S\.tool === "move" \|\| S\.tool === "comment"\)\) add\(hoverBoard\);/);
  assert.ok(!/fresh:/.test(cv) && !/d\.fresh/.test(cv), "no first-click-selects-the-screen rule");
  assert.match(cv, /class="blabel"[^`]*<button type="button" class="brun"/, "Run is in the title row");
  assert.ok(!/bplay|drawPlay/.test(cv), "no Play button over the middle of the frame");
  assert.ok(!/lb\.textContent = m === "prototype"/.test(cv), "the panel's Prototype button keeps its name");
});

// A frame that finishes loading under a pointer that isn't moving outlines the layer under it then,
// not on the next move: the pointer's last place is kept, and the load handler picks from it.
test("ui: a frame that goes live under a still pointer outlines its layer", () => {
  const cv = read("canvas.js");
  assert.match(cv, /function onMove\(e\) \{\s*const p = local\(e\);\s*lastWorld = toWorld\(p\);\s*lastPtr = p;/);
  const load = cv.slice(cv.indexOf("function onBoardLoad(b)"), cv.indexOf("function onBoardLoad(b)") + 600);
  assert.match(load, /setHover\(b\.id, layerAt\(b\.id, elAt\(b\.id, lastPtr\)\)\)/);
});

// One place for each thing in the editor: branches are listed in the Layers tab only (not again in
// the right panel or in a bar over Main), and Run is in each frame's title, always there. Asking an
// agent is the canvas bar's first row: the bar is the box, so the field inside has no box of its own.
test("ui: the editor shows each thing once", () => {
  const panels = read("panels.js");
  const page = panels.slice(panels.indexOf("function designPage"), panels.indexOf("// several boards and annotations"));
  assert.ok(!/sec\("Branches"/.test(page), "the right panel doesn't list branches again");
  assert.ok(!/Review and merge<\/button>/.test(page), "review lives in the branch's bar");
  const banner = panels.slice(panels.indexOf("export function renderBanner"), panels.indexOf("// ======================= RIGHT PANEL"));
  assert.match(banner, /\/\/ Main with nothing branched off it:[^\n]*\n\s*if \(!kids\.length\) return done\(false\);/, "no bar over Main until there are branches to see beside it");
  const mainBar = banner.slice(banner.indexOf("// Main with branches"));
  assert.ok(!/fire\("branch"/.test(mainBar), "creating a branch stays in the Branches list");
  const css = read("app.css");
  assert.ok(!/\.tb #interactBtn/.test(css) && !/\.tbtx\b/.test(css), "nothing in the bar runs the prototype");
  assert.match(css, /#tb\{[^}]*border-radius:16px;box-shadow:var\(--sh-chat\)/, "the bar is the composer: 16 round, with the composer's ring");
  for (const m of css.matchAll(/(^|\n)\.tbask\{([^}]*)\}/g)) assert.doesNotMatch(m[2], /box-shadow|border:|background:(?!none)/, "the ask row has no box inside the bar's");
  assert.match(read("canvas.js"), /run\.classList\.toggle\("on", !it\.ghost && s\.w >= 120\);/, "Run doesn't come and go with the pointer");
});

// The brand is flat: one colour for the mark, no gloss, rim, glow or drop shadow; surfaces are solid
// (no glass, no blur); the accent is for selection and links, so switches and badges are ink; and
// nothing blinks or pulses on its own.
test("ui: the brand and chrome are flat and still", () => {
  const css = read("app.css");
  assert.match(css, /\.pinmark \.pl,\.pinmark \.ps,\.pinmark \.pr,\.pinmark \.ei\{display:none\}/);
  assert.ok(!/pinmark[^}]*drop-shadow/.test(css), "no shadow under the mark");
  assert.ok(!/\.tlogo:hover \.pinmark \.eye\{animation/.test(css), "the mark doesn't blink when hovered");
  assert.ok(!/\.hdot[^{]*\{[^}]*box-shadow/.test(css), "status lights don't glow");
  assert.ok(!/--glass|backdrop-filter|data-glass/.test(css.replace(/\/\*[\s\S]*?\*\//g, "")), "no glass: every surface is solid");
  assert.ok(!/data-glass|ws-glass/.test(read("app.js")), "and no setting for it");
  assert.match(css, /--switch-on:#161a1b;/, "switches are ink, not the accent");
  assert.ok(!/hpulse/.test(css), "thumbnails don't pulse while they load");
  assert.ok(!/harrive [0-9]+ms [^;]*var\(--d/.test(css), "home cards don't cascade in");
});

// With a few prototypes the home shows each thing once, in a block that fits a laptop screen; the
// field only repeats once there are enough prototypes to fill it.
test("ui: the home doesn't repeat cards to look full", async () => {
  const home = read("home.js");
  assert.match(home, /wrap = list\.length >= WRAP_MIN;/);
  const { block } = await import("../ui/motion.js");
  for (const n of [5, 8, 9, 14]) assert.ok(Math.max(...block(n).map((c) => c[0])) <= 3, `${n} cards are at most 4 across`);
  assert.equal(block(9).length, 9);
});

// Found by walking the workflow in a browser. A new frame first reports its empty page as loaded;
// taking that for the real one showed, and let you select from, a half-loaded page (a prototype's
// sign-in gate in place of the screen). Only the real page, complete, counts, and nothing is picked
// from a frame before then.
test("ui: a frame is live only once its real page has loaded", () => {
  const cv = read("canvas.js");
  assert.match(cv, /return !!d && d\.readyState === "complete" && d\.URL !== "about:blank";/);
  assert.match(cv, /fr\.addEventListener\("load", \(\) => b\.frame === fr && pageIsIn\(fr\) && onBoardLoad\(b\)\);/);
  assert.match(cv, /if \(!d \|\| !b \|\| !B\.get\(id\)\?\.ready\) return null;/, "nothing to pick until then");
});

// A text edit is an edit like any other: ⌘Z undoes it, the toast's Undo undoes that edit, the
// toast names the page it was saved on, and the view goes back to where it was if it zoomed in.
test("ui: a text edit can be undone and says where it was saved", () => {
  const cv = read("canvas.js");
  const edit = cv.slice(cv.indexOf("function editText"), cv.indexOf("export function editNote"));
  assert.match(edit, /record\(entry\);/);
  assert.match(edit, /fn: \(\) => undoEntry\(entry\)/);
  assert.ok(!edit.includes('"Saved on this branch"'), "not 'this branch' when it's Main");
  assert.match(edit, /`Saved on \$\{where && isBranch\(where\) \? where\.name : "Main"\}`/);
  assert.match(edit, /if \(camBack\) camTo\(camBack, 240\);/);
  assert.match(read("history.js"), /export async function undoEntry\(entry\)/);
});

// Comparing a branch shows one screen with the parent's version, large enough to see the change,
// and hiding it goes back to where you were; toasts sit under the branch's bar, not over it.
test("ui: compare is readable and toasts don't cover the branch bar", () => {
  const app = read("app.js");
  assert.match(app, /requestAnimationFrame\(\(\) => \(S\.compare \? fitPair\(\) : flyTo\(beforeCompare\)\)\);/);
  assert.match(read("canvas.js"), /export function fitPair\(opts\)/);
  const css = read("app.css");
  assert.match(css, /\.has-banner:not\(\.ui-off\) \.toasts\{top:120px\}/);
  assert.match(css, /\.toasts\{right:var\(--tr\);top:56px\}/, "over the canvas, beside the right panel");
});

// Entering Prototype never shows a blank window: the screen's picture stays up until its page is,
// and only that screen is drawn.
test("ui: Prototype shows the screen's picture while its page loads", () => {
  const css = read("app.css");
  assert.ok(!/\.app\.present \.gfx\{visibility:hidden\}/.test(css) && !/\.app\.present [^{]*,\.app\.present \.gfx\{visibility:hidden/.test(css));
  assert.match(read("canvas.js"), /const list = S\.presenting \? pageBoards\(\)\.filter\(\(it\) => it\.id === S\.presenting\) : pageBoards\(\);/);
});

// Atelier wears Libra's design system: its surfaces (shell, base, layer, input), its ink and its
// faces. Ink is the main action; the accent is information and selection. What stays Atelier's own
// is the character: cards that sit a little off square like papers on a desk, and a greeting on the
// home with the mark as a small character whose eye follows the pointer.
test("ui: the app wears Libra's tokens, and keeps its own character", () => {
  const css = read("app.css");
  assert.match(css, /--text-primary:#161a1b;--text-primary-warm:#251f1a;--text-secondary:#57514b;--text-placeholder:#888989;/);
  assert.match(css, /--bg-shell:#f4f4f4;--bg-base:#fafafa;--bg-layer:#ffffff;--bg-input:#f4f4f4;--bg-hover:#e9eaea;/);
  assert.match(css, /--sh-field:0 0 0 1px rgba\(22,26,27,\.05\);--sh-sm:0 1px 2px rgba\(22,26,27,\.06\);--sh-md:0 4px 16px rgba\(22,26,27,\.09\);/);
  assert.match(css, /--fakt:'Fakt','Fakt TT','Atelier Sans','Inter',/, "Fakt where it is installed, then Inter, then the system's");
  assert.match(css, /\.app\{[^}]*background:var\(--bg-shell\)\}/);
  assert.ok(!/--bg-sky/.test(css) && !/\.app\{[^}]*gradient/.test(css), "no gradient behind the app");
  assert.ok(!/#12161c|#eef3f9|#f3f0e9|#1c1a17|#faf8f4/i.test(css), "none of the earlier palettes left behind");
  assert.match(css, /\.sendb\{[^}]*background:var\(--bg-primary\);color:var\(--on-primary\)/, "sending is ink: there is no coloured primary");
  assert.ok(!/\.tbask \.sendb\{[^}]*var\(--text-accent\)/.test(css));
  // Ivar is for the greeting alone; everything else, titles included, is the interface face
  const ivar = css.split("\n").filter((l) => l.includes("var(--ivar)")).map((l) => l.slice(0, l.indexOf("{")));
  assert.deepEqual(ivar, [".hg-t h1"]);
  assert.match(css, /\.hg-t h1\{[^}]*font:400 36px\/1\.1 var\(--ivar\)/);
  assert.ok(!/font-weight:\s*700|font:\s*700/.test(css), "no bold: 500 for what you press, 400 for what you read");
  assert.match(css, /rotate:var\(--r,0deg\)/);
  assert.match(css, /\.htile\.hot\{z-index:2;scale:1\.02;rotate:0deg;/, "a card straightens under the pointer");
  assert.match(read("home.js"), /el\.style\.setProperty\("--r", `\$\{TILT\[Math\.abs\(idx \* 7 \+ 3\) % TILT\.length\]\}deg`\);/);
  const app = read("app.js");
  const greet = app.slice(app.indexOf("function homeGreeting"), app.indexOf("// Esc goes up a level"));
  assert.match(greet, /greeting\(new Date\(\)\.getHours\(\)\)/);
  assert.match(greet, /waitingLine\(\{ ready, working, projects: rs\.length \}\)/, "it says what's waiting on you");
  assert.match(greet, /matchMedia\("\(prefers-reduced-motion: reduce\)"\)\.matches\) return;/, "the eye stays still under reduced motion");
  assert.match(app, /const SCRIBBLE = outline\(/, "the line under the greeting is drawn by Atelier's own pen");
});

// What makes Atelier itself: an idea is a branch, and a branch is seen beside the original. Any
// page with open branches offers Side by side: each branch's screens in a row under the page's own,
// with the branch's name, where it stands, and Open / Review and merge on the row.
test("ui: a page shows its branches side by side with it", () => {
  const panels = read("panels.js");
  const banner = panels.slice(panels.indexOf("export function renderBanner"), panels.indexOf("// ======================= RIGHT PANEL"));
  assert.match(banner, /const kids = env\.archived \? \[\] : branchesOf\(env\.id\);/);
  assert.match(banner, /class="\$\{isBranch\(env\) \? "ghbtn" : "createbtn"\} sm bside" aria-pressed="\$\{S\.studies\}"/);
  assert.equal((banner.match(/\bside\(\);/g) || []).length, 2, "on Main and on a branch that has branches of its own");
  assert.match(banner, /branchesLine\(\{ open: kids\.length,/);
  const cv = read("canvas.js");
  assert.match(cv, /if \(S\.studies\) for \(const g of studyRows\(pageItems\("board"\), branchesOf\(env\.id\)\.map\(\(k\) => \(\{ id: k\.id, boards: pageItems\("board", k\.id\) \}\)\)\)\) GH\.set\(g\.id, \{ \.\.\.g, type: "board", ghost: true, study: true \}\);/);
  const rows = cv.slice(cv.indexOf("function drawRowTitles"), cv.indexOf("const screenRect"));
  assert.match(rows, /data-a="open">Open<\/button>.*data-a="review">Review and merge<\/button>/);
  assert.match(rows, /fire\("go", id\)/);
  assert.match(rows, /fire\("review", id\)/);
  assert.match(rows, /branchStatus\(f\)/);
  assert.match(rows, /\.hidden = !f\.changes;/, "nothing to review until the branch has changes");
  assert.match(cv, /if \(std\?\.study\) return fire\("go", std\.env\);/, "a double-click on a branch's screen opens the branch");
  const fit = cv.slice(cv.indexOf("export function fitStudies"), cv.indexOf("export const camNow"));
  const app0 = read("app.js");
  assert.match(fit, /const r = rectsBounds\(\[b, g, \.\.\.more\]\);/, "it opens on one screen and the branches' versions of it, not every screen at thumbnail size");
  // asked for two versions: both are in view (the second used to sit under the canvas bar)
  assert.match(fit, /const more = rows\.filter\(\(x\) => x\.row > 0 && x\.row < asked && x\.x === g\.x\);/);
  assert.match(read("app.js"), /fire\("studies", \{ rows: n \}\);/, "a request brings every version it asked for into view");
  // opening the review puts away the notices that offered it (they sat on top of the dialog)
  const review = app0.slice(app0.indexOf("async function openReview"), app0.indexOf("d = await api(`envs/${id}/diff`)"));
  assert.match(review, /for \(const t of \$\("toasts"\)\.querySelectorAll\("\.toast \.ib24"\)\) t\.click\(\);/);
  assert.match(cv, /l\.hidden = s\.w < 64 \|\| !!it\.study;/, "a row has one title, not one per screen");
  const app = read("app.js");
  assert.match(app, /on\("studies", \(show\) => \{/);
  assert.match(app, /S\.studies = sideOn === page;/, "open a branch from its row, come back, and the rows are still there");
  assert.match(app, /S\.studies = false;\n  sideOn = null;/, "going Home puts it away");
  assert.match(read("state.js"), /export const branchesOf = \(id\) => envList\(\)\.filter\(\(e\) => e\.parent === id && isBranch\(e\) && !e\.archived\)\.reverse\(\);/);
});

// Trying an idea several ways is one request: from Main, the Agent composer asks for 1, 2 or 3
// versions. More than one makes a request per version, each on its own branch, and shows the
// branches side by side under Main instead of leaving for one of them.
test("ui: asking happens under the canvas, and the answer hangs under the original", () => {
  const panels = read("panels.js");
  const html = read("index.html");
  // one place to ask: the box in the canvas bar. The Agent tab is the record, with no box of its own.
  assert.match(html, /<form class="tbask" id="tbAsk"[^>]*>.*id="askChips".*<textarea id="askIn".*id="askV".*id="askSend"/);
  const chat = panels.slice(panels.indexOf("function renderChat"), panels.indexOf("// ----- the ask box"));
  assert.ok(!/<textarea/.test(chat), "the thread has no composer");
  const ask = panels.slice(panels.indexOf("export function renderAsk"), panels.indexOf("function turnView"));
  // what it will change follows the selection
  assert.match(ask, /\$\("askIn"\)\.placeholder = `Ask for a change to \$\{layer \? "this layer" : frame \|\| pageName\(env\)\}`;/);
  assert.match(ask, /const layer = s\?\.kind === "el" && S\.draftSel \? nameOf\(s\.el\) : "";/, "the layer's plain name, not its selector");
  // from Main a request always gets a branch, one per version, and nothing navigates away
  assert.match(ask, /segmented\(\[1, 2, 3\]\.map\(\(n\) => \(\{ value: n, label: String\(n\) \}\)\), versions,/);
  assert.match(ask, /v\.hidden = !onMain;/, "versions are for Main: a branch's request stays on the branch");
  assert.match(ask, /for \(const r of \[\.\.\.reqs\]\.reverse\(\)\) await api\("tasks", \{ method: "POST", body: \{ env: env\.id, prompt: r\.prompt, selection, branch: true,/);
  assert.match(ask, /fire\("tasks-changed", \{\}\);/, "it stays on Main: no branch is opened in its place");
  assert.ok(!/chatOnBranch/.test(panels + read("state.js")), "Main is never changed directly by a request");
  assert.match(ask, /if \(e\.key === "Enter" && !e\.shiftKey && !e\.isComposing\) \(e\.preventDefault\(\), sendAsk\(\)\);/);
  const app = read("app.js");
  const on = app.slice(app.indexOf('on("asked"'), app.indexOf('on("diff", () => S.view === "home"'));
  assert.match(on, /await loadWorkspace\(\);[\s\S]*fire\("studies", \{ rows: n \}\);/, "the new branch is shown under the page it came from");
  // with nothing selected the right panel is about the page: its name and brief, a branch's changes,
  // its theme and flows. There is no Design | Settings switch to find them behind.
  assert.match(panels, /if \(!s\) return renderPage\(body\); \/\/ nothing selected: the page itself/);
  const pg = panels.slice(panels.indexOf("function renderPage(body)"), panels.indexOf("function renderPage(body)") + 900);
  assert.match(pg, /designPage\(body, env\);/);
  assert.ok(!/rightTab/.test(panels + read("state.js") + read("app.js")) && !/id="rTabs"/.test(html), "one right panel, no tabs");
});

// What you grab to resize is an area around the selection (ui/hitareas.js), not the small squares
// drawn on it: the squares take no clicks, the areas carry the cursors, and a frame resizes from
// every side with the opposite side staying where it was.
test("ui: a selection is resized by its areas, not its drawn squares", () => {
  const css = read("app.css");
  assert.match(css, /\.hdl\{[^}]*pointer-events:none/);
  assert.match(css, /\.rz\{position:absolute;pointer-events:auto/);
  assert.match(css, /\.rz\.e,\.rz\.w\{cursor:ew-resize\}\.rz\.n,\.rz\.s\{cursor:ns-resize\}\.rz\.se,\.rz\.nw\{cursor:nwse-resize\}\.rz\.ne,\.rz\.sw\{cursor:nesw-resize\}/);
  // the title row lies over the outside of the top edge: only its name and Run take the pointer,
  // so the top edge resizes from both sides like the other three
  assert.match(css, /\.blabel\{[^}]*pointer-events:none/);
  assert.match(css, /\.blabel \.n,\.blabel \.g,\.blabel \.brun\{pointer-events:auto\}/);
  assert.match(css, /\.rz\{z-index:1\}/);
  assert.match(css, /\.rz\.nw\{border-top-left-radius:8px\}\.rz\.ne\{border-top-right-radius:8px\}\.rz\.se\{border-bottom-right-radius:8px\}\.rz\.sw\{border-bottom-left-radius:8px\}/, "a corner's area is rounded off on the outside");
  const cv = read("canvas.js");
  assert.match(cv, /for \(const k of SIDES\) \{\n\s*const d = h\(`<div class="rz \$\{k\}" data-h="\$\{k\}"><\/div>`\);/);
  assert.match(cv, /const rzOf = S\.tool === "move" && !S\.presenting \? eh \|\| br : null;/, "only with Select, for a layer or a frame");
  assert.match(cv, /const areas = new Map\(resizeAreas\(rzOf\)\.map\(\(a\) => \[a\.k, a\]\)\);/);
  assert.match(cv, /const handle = e\.target\.closest\("\.rz"\);/);
  assert.ok(!/closest\("\.hdl"\)/.test(cv), "the drawn squares are not the target");
  assert.match(cv, /Object\.assign\(it, resizeFrom\(\{ x: drag\.x0, y: drag\.y0, w: drag\.w0, h: drag\.h0 \}, drag\.h, dx \/ z, dy \/ z,/);
  assert.match(cv, /recordMove\(\[\{ id: d\.id, x: d\.x0, y: d\.y0, w: d\.w0, h: d\.h0 \}\], "resize"\);/, "undo puts the place back as well as the size");
});

// A new person is taken through the whole loop once: Home welcomes them and lays out five first
// steps, each a real action; in the editor the header says what's next (a toast is gone in
// seconds); and a space with nothing in it offers a sample, so the first step never needs a file.
test("ui: first steps take a new person from first open to merged", () => {
  const app = read("app.js");
  // progress is this person's, kept in this browser, marked where each thing is actually done
  assert.match(app, /const STEPS_KEY = "atelier-steps";/);
  assert.match(app, /if \(changed\) markStep\("open"\);/);
  assert.ok((app.match(/markStep\("branch", \{ quiet: true \}\);/g) || []).length >= 2, "creating a branch, and asking from Main (which makes one)");
  assert.match(app, /if \(d\?\.created\) markStep\("ask"\);/);
  assert.match(app, /markStep\("merge", \{ quiet: true \}\);/);
  assert.match(app, /if \(on\) markStep\("connect", \{ quiet: !document\.querySelector\("#modal\.open"\) \}\);/);
  // Home: one line under the greeting (how far, what's next, its button), and all five behind the dots
  const greet = app.slice(app.indexOf("function homeGreeting"), app.indexOf("function homeGreeting") + 1800);
  assert.ok(!/Welcome to Atelier|welcomeLine/.test(greet), "the greeting is the greeting: no welcome paragraph over the work");
  assert.match(app, /const fs = firstStepsCard\(rs\);\n\s*if \(fs\) head\.append\(fs\);/);
  const card = app.slice(app.indexOf("function firstStepsCard"), app.indexOf("function homeGreeting"));
  assert.match(card, /<section class="fsteps" aria-label="First steps"><span class="cpn">\$\{st\.count\}\/\$\{st\.total\}<\/span><span class="cpt"><\/span><button type="button" class="dbtn sm" data-a="go"><\/button>/, "the same line the canvas shows");
  assert.match(card, /go\.onclick = \(\) => runStep\(st\.next\.id\);/);
  const all = app.slice(app.indexOf("function stepsMenu"), app.indexOf("function hideSteps"));
  assert.match(all, /onClick: \(\) => runStep\(s\.id\)/, "every step that isn't done has something to press");
  assert.match(all, /\{ label: "Hide first steps", onClick: hideSteps \}/);
  // every step's action goes somewhere real, and with nothing in the space it starts with the sample
  const run = app.slice(app.indexOf("function runStep"), app.indexOf("function stepsMenu"));
  assert.match(run, /if \(!root\) return addSample\(\);/);
  for (const id of ["connect", "open", "branch", "ask", "merge"]) assert.ok(run.includes(`id === "${id}"`), `${id} has an action`);
  assert.match(run, /Nothing to review yet/, "review with nothing ready says why and what to do");
  // the editor: a chip in the header that stays, hidden on Home where the card is
  assert.match(read("index.html"), /<div class="cprompt" id="cprompt" role="status" hidden>.*id="stepsGo".*id="stepsBtn" aria-haspopup="menu"/, "on the canvas, above the tools, with the next step's own button");
  assert.ok(!/class="[^"]*fschip/.test(read("index.html")), "not a chip in the header");
  const chip = app.slice(app.indexOf("function renderSteps"), app.indexOf("async function addSample"));
  assert.match(chip, /go\.onclick = \(\) => runStep\(st\.next\.id\);/);
  assert.match(chip, /const on = stepsOn\(\) && S\.view !== "home";/);
  assert.match(chip, /\$\("stepsTxt"\)\.textContent = `Next: \$\{st\.next\.title\}`;/);
  assert.match(app, /\{ label: "Show first steps",/, "hidden steps can be brought back");
  // the sample: original, synthetic, no network, and canvas-aware so its screens can be placed
  const sample = read("sample.html");
  assert.ok(!/https?:\/\//.test(sample), "the sample loads nothing from the network");
  assert.ok(!/<img|@font-face|url\(/.test(sample), "no images or font files");
  assert.match(sample, /window\.workshopEnv = \{\s*screens: \[\{ group: "App", name: "Library" \}, \{ group: "App", name: "Book" \}, \{ group: "App", name: "Add a book" \}\]/);
  assert.match(app, /for \(const name of \["Book", "Add a book"\]\) await placeScreen\(env\.id, name\);/);
});

// A card on Home must not carry a class that means something else: `.guide` is the canvas's
// alignment line (absolute, takes no pointer), and guide cards that picked it up piled onto each
// other and could not be clicked. Any class a Home card is given is checked against bare rules.
test("ui: Home's cards don't pick up another thing's class", () => {
  const css = read("app.css").replace(/\/\*[\s\S]*?\*\//g, "");
  const browse = read("browse.js");
  assert.match(browse, /class="bcard bguide">/);
  const given = ["bguide"];
  for (const c of given) {
    // a rule for the bare class (not .bcard.x, not .card.x): it would style the card too
    const bare = [...css.matchAll(/(^|[},])\s*\.([\w-]+)(?=[\s{,:])/gm)].some((m) => m[2] === c);
    assert.ok(!bare, `.${c} has a rule of its own, which a Home card would pick up`);
  }
});

// Ease of use, after a reference the owner pointed to (its structure, not its look): every button
// has a shape, each region has one main action, the right panel is a card of titled sections that
// fold, every control is named in a word, and what to do next sits at the foot of the left panel
// with its button.
test("ui: every button has a shape, every control a name, every section a card", () => {
  const css = read("app.css");
  const html = read("index.html");
  const panels = read("panels.js");
  // buttons, as Libra draws them: the main one is ink, the others a grey fill with a white edge and
  // the field ring, and the quiet one is bare until hovered
  assert.match(css, /\n\.dbtn,\.ddtrig\{background:var\(--bg-secondary\);border:\.5px solid var\(--border-white\);box-shadow:var\(--sh-field\);/);
  assert.match(css, /\n\.createbtn\{background:var\(--bg-primary\);border:\.5px solid var\(--border-white\);/);
  assert.match(css, /\n\.createbtn:hover\{background:var\(--bg-primary-hover\)\}/);
  assert.match(css, /\n\.ghbtn\{box-shadow:none\}\n\.ghbtn:hover\{background:var\(--menu-hover\)\}/);
  // one main action per region: the header's, the banner's, the canvas bar's. Share is secondary.
  assert.match(html, /<button type="button" class="dbtn sm" id="shareBtn">Share<\/button>/);
  assert.equal((html.match(/class="createbtn[^"]*"/g) || []).length, 0, "the page ships no filled button: each level's main action is built where it is used");
  // the right panel: one card, a 44px header and a section per thing, hairlines between
  assert.match(html, /<aside class="rp"[^>]*>\s*<div class="rtop"><button/);
  assert.match(css, /\.rtop\{height:44px;[^}]*border-bottom:1px solid var\(--border-subtle\)\}/);
  assert.match(css, /\.isec\{[^}]*border-bottom:1px solid var\(--border-subtle\)\}/);
  // what to do next: at the foot of the left panel, not in the canvas bar
  const bar = html.slice(html.indexOf('id="tb"'), html.indexOf('<aside class="rp"'));
  assert.ok(!/id="cprompt"/.test(bar), "the canvas bar is two rows: asking, then the tools");
  assert.match(html, /<div class="lfoot" id="lFoot"><\/div>\s*<div class="cprompt" id="cprompt" role="status" hidden>/);
  // a section's title folds it, and what's folded is remembered
  const sec = panels.slice(panels.indexOf("const FOLD_KEY"), panels.indexOf("const row = "));
  assert.match(sec, /<button type="button" class="fold" aria-expanded="\$\{!shut\}">/);
  assert.match(sec, /localStorage\.setItem\(FOLD_KEY,/);
  assert.match(css, /\.isec\.shut>:not\(\.ih\)\{display:none\}/);
  // controls are named in words: no field is labelled by a pictogram alone
  assert.match(panels, /field\("Rotate", rot,/);
  assert.match(panels, /field\("Opacity", op,/);
  assert.match(panels, /<span class="l lw" aria-hidden="true">Radius<\/span>/);
  assert.ok(!/numField\([^)]*icon/.test(panels) && !/icon = ""/.test(panels), "a field has no icon in place of its name");
});

// The left panel is three tabs with one list each. A tab's other lists open from a small button
// and go back with one; there is no second row of switches, no title block above the lists and no
// counts beside the section names. (After FigCraft's own panel: a file's pages, then its layers.)
test("ui: the left panel is three tabs, one list each", () => {
  const panels = read("panels.js");
  const html = read("index.html");
  assert.ok(!/id="lSub"/.test(html) && !/\$\("lSub"\)/.test(panels), "no sub-switch row");
  assert.match(panels, /const primaryOf = \(g\) => GROUPS\[g\]\[0\]\[0\];/);
  assert.match(panels, /S\.leftTab = primaryOf\(b\.dataset\.g\);/, "a tab opens on its own list");
  const body = panels.slice(panels.indexOf("function renderLeftBody"), panels.indexOf("// ----- activity:"));
  assert.match(body, /aria-label="Back to \$\{esc\(secs\[0\]\[1\]\)\}"/, "another list has its name and the way back");
  assert.match(body, /for \(const \[t, label\] of secs\.slice\(1\)\)/, "and is opened from the tab's own list");
  const file = panels.slice(panels.indexOf("function renderFile"), panels.indexOf("function renderFile") + 4200);
  assert.ok(!/class="file"/.test(file), "no title block above the lists");
  assert.match(file, /<div class="shd"><span>Branches<\/span><span class="sp"><\/span>/, "no count beside the name");
  assert.match(file, /aria-label="Add a screen to this page"/, "screens are added from the Layers header");
});

// The inspector shows what a layer has. Stroke and Effects are a title and a + until there is one,
// then their controls and a −, as in FigCraft; nothing is listed under Changes until something
// changed; and there is no note about values off the design system.
test("ui: the inspector shows what the layer has", () => {
  const panels = read("panels.js");
  const el = panels.slice(panels.indexOf("  // Stroke"), panels.indexOf("function designInk"));
  assert.match(el, /const K = sec\("Stroke", toggle\(hasStroke, "stroke"\)\);/);
  assert.match(el, /if \(hasStroke\) \{/);
  assert.match(el, /const E = sec\("Effects", toggle\(hasShadow, "shadow"\)\);/);
  assert.match(el, /if \(hasShadow\) E\.append\(/);
  assert.match(el, /if \(mine\.length\) body\.append\(C\);/);
  assert.ok(!/Off the system/.test(panels), "no note about off-system values");
  assert.ok(!/Ask an agent<\/button>/.test(el), "asking is the box under the canvas");
});

// Inside the inspector every field is the same bar: one height, one corner, one tint, one inset,
// and type in one size and one family, so a number in a field and a word in a dropdown look alike.
// Before, numbers were monospace, the Radius field was a white box holding a grey one, dropdowns
// had a 10px corner beside 8px fields, and text sat 10px in on some fields and 12px on others.
// The panels are docked: cards beside the canvas, never over it. When they floated, the right
// panel's empty space took clicks meant for the canvas under it, and a frame could sit half under a
// panel. Now nothing is under them, so the canvas's view is its own whole width.
test("ui: the panels are docked beside the canvas", () => {
  const css = read("app.css");
  assert.match(css, /\n\.work\{position:relative;gap:var\(--gutter\);padding:0 var\(--gutter\) var\(--gutter\)\}/);
  assert.match(css, /\n\.lp,\.rp\{border-radius:var\(--r-panel\);border:\.5px solid var\(--border-subtle\);box-shadow:var\(--sh-sm\);overflow:hidden\}/);
  assert.match(css, /\n\.lp\{width:280px;background:var\(--bg-base\)\}\n\.rp\{width:264px;background:var\(--bg-layer\)\}/);
  for (const m of css.matchAll(/(^|\n)(?:\.lp|\.rp|\.lp,\.rp)\{([^}]*)\}/g)) assert.doesNotMatch(m[2], /position:(absolute|fixed)|pointer-events:none/, "a panel is in the row, and takes its own clicks");
  assert.ok(!/--lw|--rw/.test(css + read("canvas.js") + read("app.js")), "nothing measures the panels to keep clear of them");
  const cv = read("canvas.js");
  const view = cv.slice(cv.indexOf("export function viewRect()"), cv.indexOf("export function viewRect()") + 700);
  assert.match(view, /return \{ x0: r, y0: banner, x1: cv\.clientWidth,/);
});

// On the Home canvas the greeting lies over the head of the view. A block of cards that fits was
// centred in the whole view, so its first row sat under the greeting's button.
test("ui: the home canvas keeps its cards clear of the greeting", () => {
  const home = read("home.js");
  assert.match(home, /export function mountHomeCanvas\(host, items, \{ open, actions = \[\], key = "", top = 0 \}\)/);
  assert.match(home, /y: -\(bounds\.y0 \+ bounds\.y1\) \/ 2 \+ headroom\(\) \/ 2 \}/, "a block that fits is centred under the greeting");
  assert.match(home, /const headroom = \(\) => \(bounds \? Math\.max\(0, Math\.min\(top, vh - \(bounds\.y1 - bounds\.y0\)\)\) : 0\);/, "never by more than the view can spare");
  assert.match(read("app.js"), /homeCv\.setTop\(g \? g\.offsetTop \+ g\.offsetHeight \+ 16 : 0\);/);
});

// The team shares a space through git: everyone runs Atelier locally and Sync saves, picks up and
// sends. The header's button says how much there is to send or pick up; nothing asks the remote
// until the person does; a second click never starts a second sync; and people have names, so a
// teammate's comment is not drawn as an agent's.
test("ui: sync is one button and one dialog, and people have names", () => {
  const html = read("index.html");
  assert.match(html, /<button type="button" class="dbtn sm" id="syncBtn" hidden data-tip="Sync with the team">.*Sync<span class="tct" id="syncN" hidden><\/span><\/button>\s*<button type="button" class="dbtn sm agst cta" id="agentBtn"/, "beside the agent's status, hidden until the server answers");
  const sync = read("sync.js");
  assert.match(sync, /b\.hidden = !status;/, "a server without sync leaves no dead button");
  assert.match(sync, /asking \|\|= api\("sync"\)/, "one status request at a time");
  assert.match(sync, /if \(busy\) return;\s*busy = true;\s*const undo = pendingButton\(btn, label\);/, "one action at a time");
  assert.ok(!/setInterval/.test(sync), "nothing polls the repository");
  for (const route of ['api("sync", { method: "POST"', 'api("sync/init", { method: "POST"', 'api("sync/remote", { method: "POST"', 'api("sync/fetch", { method: "POST"', 'api("spaces/clone", { method: "POST"', 'api("me", { method: "POST"']) assert.ok(sync.includes(route), route);
  assert.match(sync, /if \(!r\.ok\) return \(\) => paint\(r\);/, "a sync that stopped says why in the dialog, with the files");
  assert.match(sync, /go\.disabled = !st\.remote && !changed;/);
  const app = read("app.js");
  assert.match(app, /initSync\(\{ nameChanged: /);
  assert.match(app, /\{ label: "Sync with the team", icon: IC\.sync, onClick: openSync \}/);
  assert.match(app, /\{ label: "Open a team's space…", icon: IC\.fork, onClick: openClone \}/);
  assert.match(app, /if \(ev\.kind !== "space"\) syncSoon\(\);/);
  // names: "You" is how this person's own records read, never how anyone is told from an agent
  const state = read("state.js");
  assert.match(state, /export const isMe = \(who\) => !who \|\| who === "You" \|\| who === S\.ws\?\.me\?\.name;/);
  assert.match(state, /export const byAgent = \(who, rec = null\) => rec\?\.agent === true \|\|/);
  for (const f of ["canvas.js", "panels.js"]) assert.ok(!/!== "You"|=== "You"/.test(read(f)), `${f} compares a name with "You"`);
});

// A pending button puts back the words it had when it finishes. The dialog repainted while its
// button was still pending, so after "Start sharing" the button of a shared space still said so.
test("ui: the sync dialog repaints once its button is itself again", () => {
  const sync = read("sync.js");
  assert.match(sync, /show = await fn\(\);[\s\S]{0,200}finally \{\s*undo\(\);\s*busy = false;\s*\}\s*show\?\.\(\);/, "what an action shows runs after undo()");
  assert.equal([...sync.matchAll(/^\s*return paint;$/gm)].length, 3, "start, check and set the address return the repaint");
  assert.match(sync, /return \(\) => \(closeModal\(\), toast\(r\.message \|\| "Synced"\)\);/);
  assert.equal([...sync.matchAll(/^\s*paint\(\);$/gm)].length, 1, "the only direct repaint is the first, when the dialog opens");
});

// A failed sync or clone said why in the footer's one-line hint, which cut the sentence off.
test("ui: what went wrong in the sync dialogs is said whole, in the body", () => {
  const sync = read("sync.js");
  assert.ok(!/fhint|\.title = e\.message/.test(sync), "no one-line footer hint for an error");
  assert.match(sync, /body\.prepend\(h\(`<div class="shnote err" role="alert" data-err>/);
  assert.equal([...sync.matchAll(/say\(body, e\.message\);/g)].length, 2, "the sync dialog and the clone dialog");
});

// A switch's rules were on a bare .sw, which is also the name of a selection's south-west corner
// (.rz.sw, .hdl.sw): every selected frame showed a grey disc on that corner.
test("ui: a switch's look doesn't reach a selection's corner", () => {
  const css = read("app.css").replace(/\/\*[\s\S]*?\*\//g, "");
  const bare = [...css.matchAll(/(^|[},\s])\.sw(?=[\s{,:[])/g)].length;
  assert.equal(bare, 0, "every switch rule is on button.sw");
  assert.match(css, /button\.sw\{width:36px;height:20px;border-radius:99px;background:var\(--switch-off\)/);
  for (const f of ["panels.js", "app.js", "recipes.js"]) for (const m of read(f).matchAll(/<(\w+)[^>]*class="sw"/g)) assert.equal(m[1], "button", `${f}: a switch is a button`);
});

test("ui: inspector fields share one corner, tint, inset and type", () => {
  const css = read("app.css").replace(/\/\*[\s\S]*?\*\//g, "");
  const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ sels: m[1].split(",").map((x) => x.trim()), body: m[2] }));
  // what the last rule naming this selector sets for a property
  const last = (sel, prop) => {
    let v;
    for (const r of rules) if (r.sels.includes(sel)) for (const d of r.body.split(";")) { const i = d.indexOf(":"); if (i > 0 && d.slice(0, i).trim() === prop) v = d.slice(i + 1).trim(); }
    return v;
  };
  for (const sel of [".nf", ".nfdd", ".rp .ddtrig", ".rp .setrow", ".rp .xy", ".rp .algrid", ".rp .afld-in", ".segds"]) assert.equal(last(sel, "border-radius"), "8px", `${sel} has the 8px corner`);
  for (const sel of [".nfdd", ".rp .ddtrig", ".rp .segds", ".rp .setrow", ".rp .xy", ".rp .algrid", ".rp .afld-in"]) assert.equal(last(sel, "background"), "var(--dk-surface)", `${sel} has the one tint`);
  assert.equal(last(".nf", "background"), "var(--dk-surface,var(--bg-input))");
  for (const sel of [".nf", ".nfdd", ".rp .ddtrig", ".rp .segds", ".rp .xy", ".rp .afld-in"]) assert.equal(last(sel, "height"), "32px", `${sel} is 32px tall`);
  assert.ok(!last(".nfdd", "box-shadow"), "the Radius field is not a raised white box");
  // a segment sits 2px inside its bar, so its corner is 2px less
  assert.equal(last(".rp .segds button", "border-radius"), "6px");
  assert.ok(!last(":is(.lp,.rp) .segds button", "border-radius"), "nothing later rounds a segment back to 8px");
  // segments grow from their own word: in equal thirds "Centre" ran into its padding
  assert.equal(last(".rp .segds.full button", "flex"), "1 1 auto");
  // one family and size: labels 400, values 500
  assert.equal(last(".nf .l", "font"), "400 12px/1 var(--fakt)");
  assert.equal(last(".nfdd .l.lw", "font"), "400 12px/1 var(--fakt)");
  assert.equal(last(".nf .u", "font"), "400 12px/1 var(--fakt)");
  assert.equal(last(".nf input", "font"), "500 12px/1 var(--fakt)");
  assert.equal(last(".rp .xy", "font"), "500 12px/1 var(--fakt)");
  assert.equal(last(".rp .irow>.k", "font-weight"), "400");
  for (const sel of [".nf input", ".rp .xy", ".rp .ddtrig"]) assert.equal(last(sel, "font-variant-numeric"), "tabular-nums", `${sel} lines its digits up`);
  // text starts 12px in on every field
  assert.equal(last(".nf .l", "padding"), "0 6px 0 12px");
  assert.equal(last(".nfdd .l.lw", "padding"), "0 6px 0 12px");
  assert.equal(last(".rp .ddtrig", "padding"), "0 8px 0 12px");
  assert.equal(last(".rp .setrow", "padding"), "0 6px 0 12px");
  assert.equal(last(".rp .xy", "padding"), "0 12px");
  assert.equal(last(".rp .afld-in", "padding"), "0 12px");
  // a section's rows are as far apart as its columns
  assert.equal(last(".rp .isec", "gap"), "8px");
  assert.equal(last(".rp .isec", "padding"), "12px");
  assert.equal(last(".g2", "gap"), "8px");
});
