// Home as a grid: the same level the canvas shows (ui/app.js homeLevelOf), laid out the way a file
// browser lays out files. A card is a picture, a name and one line of facts; where it stands is a
// tag on the picture; what else you can do with it is behind its More button and a right-click.
// Nothing else is a card: adding a prototype is the bar's one button, not a tile among the files.
//
// Pictures come from the canvas's own pipeline (gfx.js): drawings made by the prototype pages in
// their own process, never live pages here.

import { h, IC, rmo } from "./lib.js";
import * as G from "./gfx.js";
import { thumbJob } from "./canvas.js";
import { fitIn } from "./motion.js";

const PIC = { w: 288, h: 180 };
const TONE = { ok: " ok", warn: " warn", busy: " info" };

// A board's picture. → { el, job (what to ask the background pool for, or null), draw, board }.
// The caller asks for the jobs together (G.want replaces what was wanted) and listens once.
function picture(board) {
  const res = Math.min(2, window.devicePixelRatio || 1);
  const el = h(`<span class="bth"><canvas aria-hidden="true"></canvas></span>`);
  const cv = el.firstChild;
  const draw = () => {
    const got = board ? G.bitmapFor(board) : null;
    el.classList.toggle("waiting", !!board && !got);
    el.classList.toggle("none", !board);
    if (!got) return;
    const W = Math.round(PIC.w * res),
      H = Math.round(PIC.h * res);
    if (cv.width !== W || cv.height !== H) (cv.width = W), (cv.height = H);
    const c = cv.getContext("2d");
    const r = fitIn(got.bmp.width, got.bmp.height, W, H);
    c.clearRect(0, 0, W, H);
    c.fillStyle = "#fff"; // a page is a white browser tab underneath
    if (r.cover) c.fillRect(0, 0, W, H);
    else c.fillRect(r.x, r.y, r.w, r.h);
    c.drawImage(got.bmp, r.x, r.y, r.w, r.h);
  };
  draw();
  return { el, cv, board, draw, job: board && !G.hasFresh(board) ? thumbJob(board) : null };
}
// Keep a set of pictures up to date as their drawings arrive. → stop()
function follow(pics) {
  const jobs = pics.map((p) => p.job).filter(Boolean);
  if (jobs.length) G.want(jobs);
  return G.onBitmap((k) => {
    for (const p of pics)
      if (p.board && G.keyOf(p.board) === k && p.cv.isConnected) {
        const was = p.el.classList.contains("waiting");
        p.draw();
        if (was && !rmo()) p.cv.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: "ease-out" });
      }
  });
}
// Pictures for somewhere other than the grid (the review's before and after): boards in, the
// elements and a stop() out. The canvas has its own list of drawings to make and replaces it as
// you move, so these are asked for beside it, and asked again until they have arrived.
export function boardPics(boards) {
  const pics = boards.map(picture);
  const off = G.onBitmap((k) => pics.forEach((p) => p.board && G.keyOf(p.board) === k && p.cv.isConnected && p.draw()));
  let tries = 0;
  const ask = () => {
    const jobs = pics.filter((p) => p.board && !G.hasFresh(p.board)).map((p) => thumbJob(p.board));
    if (jobs.length) G.also(jobs);
    return jobs.length;
  };
  const timer = setInterval(() => (!ask() || ++tries > 8) && clearInterval(timer), 1500);
  ask();
  return { els: pics.map((p) => p.el), stop: () => (off(), clearInterval(timer)) };
}

// items: [{ id, name, board, cue, line, tag: { label, tone } }] — the things at this level.
// guides: [{ title, desc, art, run }] — guide cards (a drawn picture, a title, two lines).
// open(item) opens one; more(item, anchor) shows what else can be done with it.
// head: an element shown above the cards. empty: what to show when the level has nothing in it.
export function renderGrid(host, { items, guides = [], open, more, head, empty }) {
  const pics = [];
  const page = h(`<div class="bpage"><div class="bgrid"></div></div>`);
  if (head) page.prepend(head);
  const grid = page.querySelector(".bgrid");
  for (const it of items) {
    // the card is two buttons side by side in one box (a button can't hold another): the whole
    // face opens it, and More sits over its corner
    const c = h(`<div class="bcard"><button type="button" class="bopen"><span class="bhd"><b></b></span><span class="bmeta"></span></button><button type="button" class="ib24 bmore" aria-haspopup="menu">${IC.more}</button></div>`);
    const face = c.querySelector(".bopen");
    const pic = picture(it.board);
    pics.push(pic);
    face.prepend(pic.el);
    if (it.tag?.label) {
      const tag = h(`<span class="tagro${TONE[it.tag.tone] || ""}"></span>`);
      tag.textContent = it.tag.label;
      pic.el.append(tag);
    }
    c.querySelector("b").textContent = it.name;
    c.querySelector(".bmeta").textContent = it.line || "";
    face.setAttribute("aria-label", `${it.cue || "Open"} ${it.name}`);
    face.onclick = () => open(it);
    const btn = c.querySelector(".bmore");
    btn.setAttribute("aria-label", `More for ${it.name}`);
    if (more) {
      btn.onclick = () => more(it, btn);
      c.oncontextmenu = (e) => (e.preventDefault(), more(it, btn));
    } else btn.remove();
    grid.append(c);
  }
  for (const a of guides) {
    const c = h(`<button type="button" class="bcard bguide"><span class="bth none"></span><span class="bhd"><b></b></span><span class="bdesc"></span></button>`);
    c.querySelector(".bth").append(a.art());
    c.querySelector(".bhd b").textContent = a.title; // not a <b> inside the picture
    c.querySelector(".bdesc").textContent = a.desc || "";
    c.onclick = () => a.run?.();
    grid.append(c);
  }
  if (!items.length && !guides.length) grid.replaceWith(empty || h(`<div class="pempty"><b>Nothing matches</b>Choose All to see every branch.</div>`));

  host.replaceChildren(page);
  return { destroy: follow(pics) };
}
