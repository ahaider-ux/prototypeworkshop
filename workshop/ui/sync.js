// Sync: a space is a folder in a git repository the team shares. Everyone runs Atelier on their
// own computer; Sync saves this computer's changes, picks up the team's and sends this computer's
// (src/sync.js does it: a commit, a fetch and merge, a push, never a force or a rebase). This file
// is the header's button, the dialog behind it and the dialog that clones a team's space. What a
// status means in words is in ui/syncfacts.js, tested in Node.
//
// Nothing here reaches the network on its own: the button's count is as of the last fetch, and
// "Check now" and "Sync now" are the only things that ask the remote.
import { $, h, esc, api, toast, IC, modal, closeModal, timeAgo, pendingButton, skeleton } from "./lib.js";
import { S } from "./state.js";
import { syncFacts, syncCount, repoName, syncProblem } from "./syncfacts.js";

let status = null; // the last answer from GET /api/sync, or null before the first
let asking = null; // one request at a time: a status costs about ten git calls
let onName = null; // called when the person's name changes, so what they wrote is re-read under it

export function initSync({ nameChanged } = {}) {
  onName = nameChanged || null;
  $("syncBtn").onclick = openSync;
  // coming back to the window is when a teammate's push, or an edit made in a terminal, shows up
  let last = 0;
  window.addEventListener("focus", () => Date.now() - last > 30_000 && ((last = Date.now()), refreshSync()));
  return refreshSync();
}

// Ask where the space stands and repaint the button. Fails quietly: a server without sync leaves
// the button hidden, and nothing else in the app depends on it.
export function refreshSync() {
  asking ||= api("sync")
    .then((st) => (status = st))
    .catch(() => null)
    .finally(() => ((asking = null), renderSyncBtn()));
  return asking;
}
// After something changed on this computer: once things settle, not once per keystroke
let later = null;
export function syncSoon() {
  clearTimeout(later);
  later = setTimeout(refreshSync, 4000);
}

export function renderSyncBtn() {
  const b = $("syncBtn");
  if (!b) return;
  const f = syncFacts(status);
  b.hidden = !status;
  b.dataset.tip = f.tip;
  const n = $("syncN");
  n.textContent = syncCount(f.count);
  n.hidden = !f.count;
}

// What went wrong goes in the dialog's body, whole. It was a hint in the footer, which is one line:
// "Leave the password or token out of the addres…" cut the sentence a person had to act on.
const say = (body, msg) => {
  body.querySelector("[data-err]")?.remove();
  if (msg) body.prepend(h(`<div class="shnote err" role="alert" data-err>${IC.info}<div><b>${esc(msg)}</b></div></div>`));
};

const nameField = () => {
  const me = S.ws?.me || { name: "You", from: "default" };
  const el = h(`<label class="fld"><span class="lr">Your name<span class="hint">On your comments and changes</span></span><div class="afld-in"><input id="syName" maxlength="40" autocomplete="name" value="${esc(me.from === "default" ? "" : me.name)}" placeholder="Ada Lovelace"></div></label>`);
  const inp = el.querySelector("input");
  let saved = inp.value;
  const save = async () => {
    const v = inp.value.trim();
    if (!v || v === saved) return;
    try {
      S.ws.me = await api("me", { method: "POST", body: { name: v } });
      saved = S.ws.me.name;
      inp.value = saved;
      onName?.();
    } catch (e) {
      toast("Couldn't save your name", e.message);
    }
  };
  inp.addEventListener("change", save);
  inp.addEventListener("keydown", (e) => e.key === "Enter" && (e.preventDefault(), inp.blur()));
  return el;
};

// The dialog: where the space stands, in two lines, and the one thing to do about it.
export async function openSync() {
  const md = modal(
    `<div class="md-h"><div class="tt"><h2>Sync with the team</h2><p>Saves your changes, picks up the team's and sends yours, through git.</p></div><button type="button" class="ib32" data-a="x" aria-label="Close">${IC.x}</button></div>
    <div class="md-b u-gap16" id="syB"></div>
    <div class="md-f"><button type="button" class="ghbtn" data-a="x2">Close</button><button type="button" class="createbtn" data-a="go" hidden></button></div>`,
  );
  const body = $("syB");
  const go = md.querySelector('[data-a="go"]');
  md.querySelector('[data-a="x"]').onclick = closeModal;
  md.querySelector('[data-a="x2"]').onclick = closeModal;
  body.append(skeleton("Reading the repository", 3));
  let busy = false; // one action at a time: a second click never starts a second sync
  // fn does the work and returns what to show for it. That runs only once the button is itself
  // again: the button puts back the words it had, so a repaint made while it was still pending
  // was overwritten, and "Start sharing" stayed on a space that was already shared.
  const run = async (btn, label, fn) => {
    if (busy) return;
    busy = true;
    const undo = pendingButton(btn, label);
    say(body, "");
    let show = null;
    try {
      show = await fn();
    } catch (e) {
      say(body, e.message);
    } finally {
      undo();
      busy = false;
    }
    show?.();
  };

  const paint = (problem = null) => {
    if (!$("syB")) return; // closed while a request was out
    const st = status;
    const f = syncFacts(st);
    body.replaceChildren();
    go.hidden = true;
    go.disabled = false;
    if (f.state === "unknown") return body.append(h(`<div class="shnote err">${IC.info}<div><b>Couldn't read the repository</b><br><span>Close this and open it again.</span></div></div>`));
    if (f.state === "nogit") return body.append(h(`<div class="shnote">${IC.info}<div><b>Git isn't installed on this computer</b><br><span>Install git, then open this again.</span></div></div>`));
    if (problem) {
      const p = syncProblem(problem);
      const files = p.files.filter((x) => !String(problem.message || "").includes(x)); // the sentence names a file or two itself
      body.append(h(`<div class="shnote err" role="alert">${IC.info}<div><b>${esc(p.title)}</b><br><span>${esc(problem.message || "")}</span>${files.length ? `<ul class="syfiles">${files.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}</div></div>`));
    }
    body.append(nameField());

    // not a repository yet: starting is the one thing to do
    if (f.state === "off") {
      const remote = h(`<label class="fld"><span class="lr">Repository address<span class="hint">Optional</span></span><div class="afld-in"><input id="syRemote" spellcheck="false" autocomplete="off" placeholder="git@github.com:team/prototypes.git"></div></label>`);
      body.append(h(`<div class="setrow"><div class="tx"><b>On this computer only</b><span>Start a repository in this space's folder to share it.</span></div></div>`), remote);
      go.hidden = false;
      go.textContent = "Start sharing";
      go.onclick = () =>
        run(go, "Starting…", async () => {
          const url = remote.querySelector("input").value.trim();
          status = await api("sync/init", { method: "POST", body: url ? { remote: url } : {} });
          renderSyncBtn();
          return paint;
        });
      return;
    }

    // a repository: what's here, what's the team's, where it goes
    body.append(h(`<div class="setrow"><div class="tx"><b>On this computer</b><span>${esc(f.here)}</span></div>${st.branch ? `<span class="tagro" title="The branch git is on">${esc(st.branch)}</span>` : ""}</div>`));
    if (st.remote) {
      const team = h(`<div class="setrow"><div class="tx"><b>From the team</b><span>${esc(f.team)} · ${st.lastFetch ? `checked ${esc(timeAgo(st.lastFetch))}` : "not checked yet"}</span></div><button type="button" class="dbtn sm">Check now</button></div>`);
      const chk = team.querySelector("button");
      chk.onclick = () =>
        run(chk, "Checking…", async () => {
          status = await api("sync/fetch", { method: "POST", body: {} });
          renderSyncBtn();
          return paint;
        });
      body.append(team);
    }
    const repo = h(
      st.remote
        ? `<div class="setrow"><div class="tx"><b>Repository</b><span class="syaddr" title="${esc(st.remote)}">${esc(st.remote)}</span></div><button type="button" class="ghbtn sm" data-a="change">Change</button></div>`
        : `<label class="fld"><span class="lr">Repository address<span class="hint">Until there is one, changes are saved on this computer</span></span><div class="u-row"><div class="afld-in u-grow"><input id="syRemote" spellcheck="false" autocomplete="off" placeholder="git@github.com:team/prototypes.git"></div><button type="button" class="dbtn" data-a="add">Add</button></div></label>`,
    );
    const setRemote = (btn, inp) =>
      run(btn, "Saving…", async () => {
        const url = inp.value.trim();
        if (!url) return () => inp.focus();
        status = await api("sync/remote", { method: "POST", body: { url } });
        renderSyncBtn();
        return paint;
      });
    const add = repo.querySelector('[data-a="add"]');
    if (add) {
      const inp = repo.querySelector("input");
      add.onclick = () => setRemote(add, inp);
      inp.addEventListener("keydown", (e) => e.key === "Enter" && (e.preventDefault(), add.click()));
    }
    const change = repo.querySelector('[data-a="change"]');
    if (change)
      change.onclick = () => {
        const row = h(`<div class="fld"><span class="lr">Repository address</span><div class="u-row"><div class="afld-in u-grow"><input spellcheck="false" autocomplete="off" aria-label="Repository address" value="${esc(st.remote)}"></div><button type="button" class="dbtn">Save</button></div></div>`);
        repo.replaceWith(row);
        const inp = row.querySelector("input");
        const ok = row.querySelector("button");
        ok.onclick = () => setRemote(ok, inp);
        inp.addEventListener("keydown", (e) => e.key === "Enter" && (e.preventDefault(), ok.click()));
        inp.focus();
        inp.select();
      };
    body.append(repo);

    if (f.state === "blocked") {
      body.append(h(`<div class="shnote err">${IC.info}<div><b>A merge is open in this repository</b><br><span>Finish it or abort it in git, then sync.</span></div></div>`));
      return;
    }
    const changed = Number(st.changed) || 0;
    let note = null;
    if (changed) {
      note = h(`<label class="fld"><span class="lr">What changed<span class="hint">Optional</span></span><div class="afld-in"><input id="syMsg" maxlength="200" placeholder="Roomier project cards"></div></label>`);
      body.append(note);
    }
    go.hidden = false;
    go.textContent = st.remote ? "Sync now" : "Save changes";
    go.disabled = !st.remote && !changed; // nothing to save and nowhere to send it
    go.onclick = () =>
      run(go, st.remote ? "Syncing…" : "Saving…", async () => {
        const message = note?.querySelector("input").value.trim();
        const r = await api("sync", { method: "POST", body: message ? { message } : {} });
        if (r.status) status = r.status;
        renderSyncBtn();
        if (!r.ok) return () => paint(r);
        return () => (closeModal(), toast(r.message || "Synced"));
      });
  };

  await refreshSync();
  paint();
}

// Open a team's space: clone its repository into a folder and open that as the space.
export function openClone() {
  const md = modal(
    `<div class="md-h"><div class="tt"><h2>Open a team's space</h2><p>Clones the team's repository to this computer and opens it. Sign in to git here first if the repository is private.</p></div><button type="button" class="ib32" data-a="x" aria-label="Close">${IC.x}</button></div>
    <div class="md-b u-gap16" id="clB">
      <label class="fld"><span class="lr">Repository address</span><div class="afld-in"><input id="clUrl" spellcheck="false" autocomplete="off" placeholder="git@github.com:team/prototypes.git" autofocus></div></label>
      <label class="fld"><span class="lr">Folder on this computer<span class="hint">New or empty</span></span><div class="afld-in"><input id="clDir" spellcheck="false" autocomplete="off" placeholder="~/Atelier/prototypes"></div></label>
    </div>
    <div class="md-f"><button type="button" class="ghbtn" data-a="x2">Cancel</button><button type="button" class="createbtn" data-a="go">Clone and open</button></div>`,
  );
  const url = $("clUrl");
  const dir = $("clDir");
  const body = $("clB");
  const go = md.querySelector('[data-a="go"]');
  md.querySelector('[data-a="x"]').onclick = closeModal;
  md.querySelector('[data-a="x2"]').onclick = closeModal;
  // the folder follows the address until the person types one of their own
  let own = false;
  dir.addEventListener("input", () => (own = dir.value.trim() !== ""));
  url.addEventListener("input", () => !own && (dir.value = url.value.trim() ? `~/Atelier/${repoName(url.value)}` : ""));
  for (const inp of [url, dir]) inp.addEventListener("keydown", (e) => e.key === "Enter" && (e.preventDefault(), go.click()));
  let busy = false;
  go.onclick = async () => {
    if (busy) return;
    const u = url.value.trim();
    const folder = dir.value.trim();
    if (!u) return url.focus();
    if (!folder) return dir.focus();
    busy = true;
    say(body, "");
    const undo = pendingButton(go, "Cloning…");
    try {
      await api("spaces/clone", { method: "POST", body: { url: u, folder } });
      // the server says a new space is open, and the page starts again from its Home
    } catch (e) {
      say(body, e.message);
      undo();
      busy = false;
    }
  };
}
