// Git sync: a team runs Atelier on their own computers and shares a space through git.
//
// Git is a backup and a transport for the whole space as it is on disk. Atelier's branches stay
// what they are (folders under envs/); they are not git branches. One action does it all, on
// whatever git branch the folder is on: commit Atelier's own paths, fetch, merge, push. Nothing is
// ever forced, rebased or reset: when two people changed the same file the merge is undone, both
// keep their work, and the reply says which files to talk about.
//
// Everything goes through the `git` program with execFile: an argument list, never a shell.

import { execFile } from "node:child_process";
import fs from "node:fs";
import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { StoreError } from "./store.js";

export const SYNC_LIMITS = {
  timeout: 60_000, // Guard: a git that waits on a dead network is stopped, so a request always answers
  cloneTimeout: 300_000, // a first clone of a big project takes longer
  output: 32 * 1024 * 1024, // Guard: a huge listing from git can't fill the server's memory
  files: 50, // changed paths a status lists
  message: 200, // characters in a commit's subject
};

// Guard: git must never stop to ask for a password or a passphrase, because nobody is at its
// terminal: prompts are off, and anything that would open one gets `echo` (which answers at once
// with something wrong, so git fails instead of hanging). Variables that point git at another
// repository are dropped, so it works on the space's folder and nothing else (a server started
// from a git hook inherits GIT_DIR). Messages stay in English: a few are read below.
function gitEnv() {
  const env = { ...process.env, GIT_TERMINAL_PROMPT: "0", GIT_ASKPASS: "echo", SSH_ASKPASS: "echo", SSH_ASKPASS_REQUIRE: "force", GCM_INTERACTIVE: "never", LC_ALL: "C", LANGUAGE: "C" };
  for (const k of ["GIT_DIR", "GIT_WORK_TREE", "GIT_INDEX_FILE", "GIT_COMMON_DIR", "GIT_OBJECT_DIRECTORY", "GIT_NAMESPACE", "GIT_PREFIX"]) delete env[k];
  return env;
}

const noGit = () => new StoreError("no_git", "Git isn't installed on this computer. Install it from git-scm.com, then try again.", 501);
const noIdentity = (err) => (/tell me who you are|empty ident|unable to auto-detect email/i.test(err) ? new StoreError("no_identity", 'Git doesn\'t know who you are yet. Run: git config --global user.name "Your name" and git config --global user.email you@example.com, then sync again.', 409) : null);

// Runs git and answers { code, out, err }; a failing command is a result, not a throw. What
// throws is what a person has to fix first: no git, or a git that never came back.
function git(cwd, args, { timeout = SYNC_LIMITS.timeout } = {}) {
  return new Promise((resolve, reject) => {
    // Guard: ext:: addresses run any program; no remote Atelier uses needs them, whatever a
    // repository's own config says. Paths come back as they are, not octal-quoted.
    execFile("git", ["-c", "protocol.ext.allow=never", "-c", "core.quotePath=false", ...args], { cwd, env: gitEnv(), timeout, maxBuffer: SYNC_LIMITS.output, windowsHide: true, encoding: "utf8" }, (e, out, err) => {
      if (!e) return resolve({ code: 0, out, err });
      if (e.code === "ENOENT") return reject(noGit());
      if (e.code === "ERR_CHILD_PROCESS_STDIO_MAXBUFFER") return reject(new StoreError("git_output", "Git answered with more than Atelier can read at once", 500));
      if (e.killed || e.signal) return reject(new StoreError("git_slow", "Git took too long and was stopped. Check your connection, then try again.", 504));
      if (typeof e.code === "number") return resolve({ code: e.code, out: String(out || ""), err: String(err || "") });
      reject(new StoreError("git_failed", "Git couldn't be started on this computer", 500));
    });
  });
}

let hasGit = null; // { ok, at }: asked once a minute at most
export async function gitAvailable() {
  if (hasGit && Date.now() - hasGit.at < 60_000) return hasGit.ok;
  const ok = await git(os.tmpdir(), ["--version"]).then((r) => r.code === 0, () => false);
  hasGit = { ok, at: Date.now() };
  return ok;
}

// the name git has for the person at this computer, for this folder (null when it has none)
export async function gitUserName(folder) {
  const r = await git(folder, ["config", "--get", "user.name"]).catch(() => null);
  return r && r.code === 0 ? r.out.trim().slice(0, 80) || null : null;
}

// ---------- addresses ----------

const badRemote = (m) => new StoreError("bad_remote", m);
const HOST = /^(\[[0-9a-f:.]+\]|[a-z0-9]([a-z0-9.-]*[a-z0-9])?)$/i;
const USER = /^[a-z0-9_][a-z0-9._-]*$/i;

// Guard: an address is handed to git, and git runs programs for some kinds of address: ext::
// starts any command, a leading - is read as an option (ssh's -oProxyCommand), file:// and the
// other transports aren't needed. Only four plain shapes get through: https://, ssh://,
// git@host:path and a full local path. An address with a password or token in it is refused too:
// git would store it in the repository's config, in plain text, where it gets copied and shared.
export function checkRemote(v) {
  const u = String(v ?? "").trim();
  if (!u) throw badRemote("Give the repository's address");
  if (u.length > 2000 || /[\u0000-\u001f\u007f]/.test(u) || u.startsWith("-")) throw badRemote("That isn't a repository address");
  const how = "Use an https:// or ssh:// address, git@host:path, or a folder's full path";
  const secret = "Leave the password or token out of the address, and sign in to git on this computer instead";
  let m;
  if ((m = /^(https|ssh):\/\/([^/?#]*)(\/[^?#\s]*)?$/i.exec(u))) {
    const at = m[2].lastIndexOf("@");
    const info = at >= 0 ? m[2].slice(0, at) : "";
    const host = m[2].slice(at + 1).replace(/:\d{1,5}$/, "");
    const https = m[1].toLowerCase() === "https";
    // over https a "user" is often the token itself; over ssh it is only the account name (git@)
    if (info && (https || info.includes(":"))) throw badRemote(secret);
    if (!HOST.test(host) || (info && !USER.test(info)) || !m[3] || m[3].length < 2) throw badRemote(how);
    return u;
  }
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(u) || /^[a-z0-9+.-]+::/i.test(u)) throw badRemote(how); // file://, git://, http://, ext::, fd::
  if ((m = /^([^@/\s:]+)@([^:/\s]+):([^\s]+)$/.exec(u))) {
    if (!USER.test(m[1]) || !HOST.test(m[2]) || m[3].startsWith("-") || m[3].startsWith("//")) throw badRemote(how);
    return u;
  }
  if (path.isAbsolute(u)) return u;
  throw badRemote(how);
}

// A remote's address as it may be shown: any password or token is taken out. An origin set
// outside Atelier can carry one (https://user:token@host/…), and a status goes to the browser.
export function safeRemote(v) {
  return String(v || "").trim().replace(/^([a-z][a-z0-9+.-]*:\/\/)([^/@]*)@/i, (all, scheme, info) => (/^https?:/i.test(scheme) || !USER.test(info.split(":")[0]) ? scheme : `${scheme}${info.split(":")[0]}@`));
}

// What a failed fetch, push or clone means, in words a person can act on.
function remoteProblem(err) {
  const t = String(err || "");
  if (/authentication failed|could not read (username|password)|terminal prompts disabled|permission denied|access denied|invalid (username|credentials)|\b40[13]\b|host key verification failed|logon failed/i.test(t)) return { reason: "auth", message: "Couldn't reach the remote: sign in to git on this computer first" };
  if (/repository not found|does not appear to be a git repository|not found|does not exist|no such file or directory|\b404\b/i.test(t)) return { reason: "not_found", message: "Couldn't find that repository: check its address, and that you have access to it" };
  if (/could not resolve host|couldn't connect|failed to connect|connection (refused|timed out|reset)|network is unreachable|unable to access|timed out|could not read from remote/i.test(t)) return { reason: "offline", message: "Couldn't reach the remote: check your connection, then try again" };
  return { reason: "remote", message: `Git couldn't reach the remote: ${lastLine(t) || "it gave no reason"}` };
}
// Guard: git quotes the address it was given when it fails (older versions in full), and an origin
// set by hand can hold a password: it is cut out of anything of git's that goes into a message.
export const scrub = (t) => String(t || "").replace(/:\/\/[^/@\s]*@/g, "://");
// git's last word on a failure, for a message
const lastLine = (t) => scrub(t).split("\n").map((l) => l.replace(/^(fatal|error|hint|remote):\s*/i, "").trim()).filter(Boolean).pop()?.slice(0, 300) || "";

// ---------- the space in its repository ----------

const posix = (p) => p.split(path.sep).join("/");
const realOf = (p) => fsp.realpath(p).catch(() => path.resolve(p));

// Where a space sits in a repository: the work tree's top, the space's folder inside it, and
// where git keeps the time of the last fetch. null when the folder isn't in a work tree.
async function repoOf(store) {
  const home = await realOf(store.home);
  const r = await git(home, ["rev-parse", "--show-toplevel", "--show-prefix", "--git-path", "FETCH_HEAD"]);
  if (r.code !== 0) {
    if (/dubious ownership/i.test(r.err)) throw new StoreError("git_owner", "Git won't work in this folder because another account owns it. Run: git config --global --add safe.directory " + home, 409);
    return null;
  }
  const [top, prefix, fetchHead] = r.out.split("\n");
  return { home, top, prefix: prefix || "", fetchHead: path.resolve(home, fetchHead || ".git/FETCH_HEAD") };
}
async function needRepo(store) {
  if (!(await gitAvailable())) throw noGit();
  const repo = await repoOf(store);
  if (!repo) throw new StoreError("no_repo", "This space isn't a repository yet", 409);
  return repo;
}

// a path git names (from the top of the work tree) as the space sees it
const inSpace = (repo, p) => (p.startsWith(repo.prefix) ? p.slice(repo.prefix.length) : path.posix.relative(repo.prefix || ".", p));

// The paths Atelier manages, relative to the space's folder. Guard: only these are ever staged or
// committed, so a sync never sweeps up the rest of someone's repository: the shared part of the
// store (never .workshop/, which is one computer's state) and each linked prototype's own folder.
// In a linked folder dot files and node_modules stay out, as they do everywhere else in Atelier:
// a .env beside a prototype must not be pushed by a button.
async function managed(store, repo) {
  const root = posix(path.relative(repo.home, await realOf(store.root)));
  const at = (name) => (root ? `${root}/${name}` : name);
  const own = ["workshop.json", "envs", "canvas", "recipes", "comments", "activity.jsonl", ".gitignore", ".gitattributes"];
  const specs = new Set(own.map(at));
  // Guard: a file being written right now (Atelier writes to a .tmp, then renames) and a version
  // being swapped in are not the space's state; a sync at that moment leaves them out
  const excludes = new Set([":(exclude,glob)**/*.tmp", `:(exclude,glob)${at("envs")}/*.restore-*/**`, `:(exclude,glob)${at("envs")}/*.old-*/**`]);
  const skipName = (n) => n.startsWith(".") || n === "node_modules";
  const folder = (dir) => {
    specs.add(dir);
    for (const skip of [".*", ".*/**", "node_modules", "node_modules/**"]) excludes.add(`:(exclude,glob)${dir}/**/${skip}`);
  };
  for (const link of store.links.values()) {
    const dir = posix(path.relative(repo.home, await realOf(link.dir)));
    if (dir.startsWith("..")) continue;
    // a loose page at the top of the folder is one file; any other prototype is its folder
    if (link.entry) specs.add(dir ? `${dir}/${link.entry}` : link.entry);
    else if (dir) folder(dir);
    else {
      // the space's folder is itself the prototype: what's in it, one by one, so the rules above
      // never reach Atelier's own data beside it
      const files = (await git(repo.home, ["ls-files", "-z"])).out.split("\0").filter(Boolean);
      const dirs = new Set(files.filter((f) => f.includes("/")).map((f) => f.split("/")[0])); // a folder that was deleted is still one to git
      for (const n of new Set([...(await fsp.readdir(repo.home).catch(() => [])), ...files.map((f) => f.split("/")[0])])) {
        if (skipName(n) || (!root && own.includes(n))) continue;
        const st = await fsp.stat(path.join(repo.home, n)).catch(() => null);
        if (st ? st.isDirectory() : dirs.has(n)) folder(n);
        else specs.add(n);
      }
    }
  }
  const uniq = [...specs];
  // git stops on a path it has never heard of: keep the ones that are on disk or already tracked
  const tracked = await known(repo, uniq);
  let have = uniq.filter((s) => tracked.has(s) || fs.existsSync(path.join(repo.home, s)));
  // … and on one it was told to ignore: a prototype in an ignored folder (dist/) stays out
  const ig = have.length ? await git(repo.home, ["check-ignore", "--", ...have]) : { out: "" };
  const ignored = new Set(ig.out.split("\n").filter(Boolean));
  if (ignored.has(at("envs")) || ignored.has(at("workshop.json"))) throw new StoreError("ignored", `Git is told to ignore ${root || "this space's folders"}, so there is nothing to share. Take it out of .gitignore, then sync again.`, 409);
  have = have.filter((s) => !ignored.has(s));
  return { specs: have, excludes: [...excludes], all: [...have, ...excludes], root };
}
// which of these paths git has files for (in its index)
async function known(repo, specs) {
  const out = new Set();
  const ls = await git(repo.home, ["ls-files", "-z", "--", ...specs]);
  for (const f of ls.out.split("\0").filter(Boolean)) for (const s of specs) if (f === s || f.startsWith(`${s}/`)) out.add(s);
  return out;
}

// changed paths from `git status --porcelain -z` (a rename is two names: the new one counts)
function statusPaths(out) {
  const parts = out.split("\0");
  const files = [];
  for (let i = 0; i < parts.length; i++) {
    const e = parts[i];
    if (e.length < 4) continue;
    files.push(e.slice(3));
    if (/[RC]/.test(e.slice(0, 2))) i++;
  }
  return files;
}

async function branchOf(repo) {
  const r = await git(repo.home, ["symbolic-ref", "--short", "-q", "HEAD"]);
  return r.code === 0 ? r.out.trim() || null : null;
}
// Guard: a remote's name is passed to git as an argument; one from a hand-edited config that
// starts with - would be read as an option
const REMOTE_NAME = /^[A-Za-z0-9_][A-Za-z0-9._/-]{0,99}$/;

// Where this branch syncs with: its upstream when it has one, otherwise origin. `ref` is the
// remote's copy of the branch as last fetched (null until there is one).
async function trackingOf(repo, branch) {
  if (!branch) return null;
  const cfg = async (k) => {
    const r = await git(repo.home, ["config", "--get", k]);
    return r.code === 0 ? r.out.trim() : "";
  };
  let name = await cfg(`branch.${branch}.remote`);
  const merge = name && name !== "." ? await cfg(`branch.${branch}.merge`) : "";
  const configured = !!merge && REMOTE_NAME.test(name);
  if (!configured) name = "origin";
  const url = await git(repo.home, ["remote", "get-url", "--", name]);
  if (url.code !== 0) return null;
  const theirs = configured ? merge.replace(/^refs\/heads\//, "") : branch;
  const ref = `refs/remotes/${name}/${theirs}`;
  const has = (await git(repo.home, ["rev-parse", "-q", "--verify", `${ref}^{commit}`])).code === 0;
  return { name, url: url.out.trim(), configured, theirs, ref: has ? ref : null, label: `${name}/${theirs}` };
}

async function aheadBehind(repo, ref) {
  const head = (await git(repo.home, ["rev-parse", "-q", "--verify", "HEAD^{commit}"])).code === 0;
  if (!head) return { head, ahead: 0, behind: 0 };
  if (!ref) return { head, ahead: Number((await git(repo.home, ["rev-list", "--count", "HEAD"])).out) || 0, behind: 0 }; // nothing sent yet: all of it is ahead
  const r = await git(repo.home, ["rev-list", "--left-right", "--count", `HEAD...${ref}`]);
  const [a, b] = r.out.trim().split(/\s+/).map(Number);
  return { head, ahead: a || 0, behind: b || 0 };
}

const merging = async (repo) => (await git(repo.home, ["rev-parse", "-q", "--verify", "MERGE_HEAD"])).code === 0;

// Where a space stands: is there git, is the folder in a repository, which branch and remote,
// how many commits to send and to pick up (as of the last fetch), and what Atelier has changed
// since the last commit. Never throws for an ordinary state: no git and no repository are answers.
export async function syncStatus(store) {
  const st = { git: false, repo: false, top: null, branch: null, remote: null, upstream: null, ahead: 0, behind: 0, changed: 0, files: [], conflicted: false, lastFetch: null };
  if (!(await gitAvailable())) return st;
  st.git = true;
  const repo = await repoOf(store);
  if (!repo) return st;
  st.repo = true;
  st.top = repo.top;
  st.branch = await branchOf(repo);
  const [track, m, unmerged, fetched] = await Promise.all([
    trackingOf(repo, st.branch),
    managed(store, repo).catch(() => null), // an ignored space has nothing to list; syncing says why
    git(repo.home, ["ls-files", "--unmerged", "-z"]),
    fsp.stat(repo.fetchHead).catch(() => null),
  ]);
  if (track) {
    st.remote = safeRemote(track.url);
    st.upstream = track.ref ? track.label : null;
    const ab = await aheadBehind(repo, track.ref);
    st.ahead = ab.ahead;
    st.behind = ab.behind;
  }
  if (m && m.specs.length) {
    const s = await git(repo.home, ["status", "--porcelain=v1", "-z", "--untracked-files=all", "--", ...m.all]);
    const files = statusPaths(s.out).map((p) => inSpace(repo, p));
    st.changed = files.length;
    st.files = files.slice(0, SYNC_LIMITS.files);
  }
  st.conflicted = !!unmerged.out || (await merging(repo));
  st.lastFetch = fetched ? fetched.mtime.toISOString() : null;
  return st;
}

// ---------- what a commit is called ----------

const listOf = (names, more) => {
  const all = more > 0 ? [...names, `${more} more`] : names;
  return all.length < 2 ? all.join("") : `${all.slice(0, -1).join(", ")} and ${all[all.length - 1]}`;
};

// "Atelier: update Libra — Fourth Age and Denser sidebar": the prototypes and branches the staged
// paths belong to, by name, read from the files themselves (a few of them); otherwise a count.
async function describe(store, m, files) {
  const ids = new Set();
  const kinds = new Set();
  const links = [...store.links].map(([id, l]) => [id, posix(path.relative(store.home, l.dir)), l.entry]);
  const record = async (dir, name) => JSON.parse(await fsp.readFile(path.join(dir, name), "utf8")).env;
  let read = 0,
    other = 0,
    quiet = 0;
  for (const f of files) {
    const own = !m.root ? f : f.startsWith(`${m.root}/`) ? f.slice(m.root.length + 1) : null;
    let x;
    if (own && (x = /^envs\/([^/]+)\//.exec(own))) ids.add(x[1]);
    else if (own && (x = /^(canvas|comments)\/([^/]+\.json)$/.exec(own))) {
      // Guard: a first sync can stage thousands of records; naming reads a few of them
      const env = read++ < 40 ? await record(x[1] === "canvas" ? store.canvasDir : store.commentsDir, x[2]).catch(() => null) : null;
      if (typeof env === "string") ids.add(env);
      else other++;
    } else if (own && /^recipes\//.test(own)) kinds.add("recipes");
    else if (own === "workshop.json") kinds.add("the space's settings");
    else if (own === "activity.jsonl") quiet++; // it changes with everything else: not worth a name
    else if (own === ".gitignore" || own === ".gitattributes") kinds.add("what git carries");
    else {
      const hit = own === null ? links.find(([, dir, entry]) => (entry ? f === (dir ? `${dir}/${entry}` : entry) : !dir || f.startsWith(`${dir}/`))) : null;
      if (hit) ids.add(hit[0]);
      else other++;
    }
  }
  const found = [];
  for (const id of [...ids].slice(0, 12)) {
    const meta = await store.meta(id).catch(() => null);
    const name = String(meta?.name || "").replace(/[\u0000-\u001f\u007f]+/g, " ").trim().slice(0, 60);
    if (name && !found.some((x) => x.name === name)) found.push({ name, branch: !!meta.parent });
  }
  const names = [...found.filter((x) => !x.branch), ...found.filter((x) => x.branch)].map((x) => x.name); // prototypes, then their branches
  const what = names.length ? listOf(names.slice(0, 3), names.length - 3) : kinds.size ? listOf([...kinds], 0) : other || !quiet ? `${files.length} ${files.length === 1 ? "file" : "files"}` : "the activity log";
  return `Atelier: update ${what}`.slice(0, SYNC_LIMITS.message);
}

// ---------- sync ----------

const queues = new Map(); // repository → the sync running in it
// Guard: one sync at a time in a repository. Two at once (a double click, an agent and the
// button) would trip over git's index lock halfway through.
function oneAtATime(key, run) {
  const next = (queues.get(key) || Promise.resolve()).then(run, run);
  const settled = next.catch(() => {});
  queues.set(key, settled);
  settled.then(() => queues.get(key) === settled && queues.delete(key));
  return next;
}

// Commit what Atelier changed, pick up what the team sent, send ours. Answers
// { ok, committed, pulled, pushed, conflicts, message } and, when it stopped short, a `reason`.
// `incoming` lists what a pull changed (as the space sees the paths), so open canvases can refresh.
export async function syncNow(store, { message = null } = {}) {
  const repo = await needRepo(store);
  return oneAtATime(repo.top, () => syncRun(store, repo, message));
}

async function syncRun(store, repo, message) {
  const out = { ok: true, committed: false, pulled: false, pushed: false, conflicts: [], incoming: [], reason: null, message: "" };
  const stop = (reason, text, extra = {}) => ({ ...out, ok: false, reason, message: text, ...extra });
  const g = (...args) => git(repo.home, args);

  if (await merging(repo)) throw new StoreError("merge_open", "A merge is under way in this repository. Finish it or undo it in git, then sync again.", 409);
  const branch = await branchOf(repo);
  if (!branch) throw new StoreError("no_branch", "This repository isn't on a branch. Check one out in git, then sync again.", 409);

  // (a) stage Atelier's own paths, and nothing else
  await store.gitRules();
  const m = await managed(store, repo);
  if (m.specs.length) {
    const add = await g("add", "-A", "--", ...m.all);
    if (add.code !== 0) throw new StoreError("git_failed", `Git couldn't take the changes: ${lastLine(add.err)}`, 500);
    // (b) commit them, as the person git knows, with a plain message and no trailers. Naming the
    // paths commits only those: something else the person staged stays staged, and theirs.
    const staged = (await g("diff", "--cached", "--name-only", "-z", "--", ...m.all)).out.split("\0").filter(Boolean).map((p) => inSpace(repo, p));
    if (staged.length) {
      const said = String(typeof message === "string" ? message : "").replace(/[\u0000-\u001f\u007f]+/g, " ").trim().slice(0, SYNC_LIMITS.message);
      // (a folder with nothing git knows of, an empty comments/, would stop the commit)
      const have = await known(repo, m.specs);
      const c = await g("commit", "-q", "-m", said || (await describe(store, m, staged)), "--", ...m.specs.filter((x) => have.has(x) || staged.some((f) => f === x || f.startsWith(`${x}/`))), ...m.excludes);
      if (c.code !== 0) {
        if (noIdentity(c.err)) throw noIdentity(c.err);
        throw new StoreError("commit_failed", `Git wouldn't save the changes: ${lastLine(c.err || c.out)}`, 409);
      }
      out.committed = true;
    }
  }

  // (c) pick up the team's work: fetch, then merge (never a rebase, whatever pull.rebase says)
  let track = await trackingOf(repo, branch);
  if (!track) return { ...out, message: out.committed ? "Saved on this computer. Add a remote to share it with the team." : "Nothing new. Add a remote to share this space with the team." };
  for (let round = 0; ; round++) {
    const f = await g("fetch", "--quiet", "--", track.name);
    if (f.code !== 0) {
      const p = remoteProblem(f.err);
      return stop(p.reason, out.committed ? `${p.message}. Your changes are saved on this computer.` : p.message);
    }
    track = (await trackingOf(repo, branch)) || track;
    let ab = await aheadBehind(repo, track.ref);
    if (track.ref && (ab.behind > 0 || !ab.head)) {
      const before = ab.head ? (await g("rev-parse", "HEAD")).out.trim() : null;
      const mg = await g("merge", "--no-edit", "--", track.ref);
      if (mg.code !== 0) {
        const both = (await g("diff", "--name-only", "--diff-filter=U", "-z")).out.split("\0").filter(Boolean);
        if (both.length || (await merging(repo))) {
          // who else changed them, so there is someone to talk to (their commits, not ours)
          const who = both.length ? (await g("log", "--format=%an", `HEAD..${track.ref}`, "--", ...both.map((p) => `:(top)${p}`))).out.split("\n").filter(Boolean) : [];
          const ab2 = await g("merge", "--abort");
          if (ab2.code !== 0) throw new StoreError("merge_stuck", `Git couldn't undo the merge: ${lastLine(ab2.err)}. Run git merge --abort in ${repo.top}.`, 500);
          const files = both.map((p) => inSpace(repo, p));
          const by = [...new Set(who)].slice(0, 3);
          return stop("conflict", `You and ${by.length ? listOf(by, 0) : "someone else"} both changed ${files.length === 1 ? "the same file" : `the same ${files.length} files`}: ${files.slice(0, 5).join(", ")}${files.length > 5 ? ` and ${files.length - 5} more` : ""}. Nothing was lost: your work is saved on this computer, theirs is on the remote, and the two weren't mixed. Talk it over, settle those files in git (git pull shows both versions), then sync again.`, { conflicts: files });
        }
        if (/would be overwritten by merge/i.test(mg.err)) {
          const files = mg.err.split("\n").filter((l) => /^\s+\S/.test(l)).map((l) => inSpace(repo, l.trim()));
          return stop("dirty", `The team's update changes ${files.length === 1 ? "a file" : "files"} you have unsaved git changes in: ${files.slice(0, 5).join(", ") || "see git status"}. Commit or put them aside in git, then sync again. Nothing was changed.`, { conflicts: files });
        }
        if (noIdentity(mg.err)) throw noIdentity(mg.err); // joining two histories is a commit too
        if (/unrelated histories/i.test(mg.err)) return stop("unrelated", "This space and the remote don't share a history, so they can't be joined. Clone the remote into a new folder instead, and bring your work across.");
        return stop("merge", `Git couldn't bring in the team's changes: ${lastLine(mg.err || mg.out)}`);
      }
      out.pulled = true;
      const changed = before ? await g("diff", "--name-only", "-z", before, "HEAD") : await g("ls-files", "-z", "--full-name");
      out.incoming = [...new Set([...out.incoming, ...changed.out.split("\0").filter(Boolean).map((p) => inSpace(repo, p))])].slice(0, 2000);
      ab = await aheadBehind(repo, track.ref);
    }

    // (d) send ours. A first push names origin and the branch and remembers them; nothing is forced.
    if (!ab.head) return { ...out, message: "Nothing to share yet" };
    if (ab.ahead === 0 && track.ref) break;
    const p = track.configured ? await g("push", "--quiet", "--", track.name, `HEAD:refs/heads/${track.theirs}`) : await g("push", "--quiet", "-u", "--", track.name, `${branch}:refs/heads/${branch}`);
    if (p.code === 0) {
      out.pushed = true;
      break;
    }
    // someone sent theirs between our fetch and our push: go round once more
    if (/\[rejected\]|non-fast-forward|fetch first/i.test(p.err)) {
      if (round < 1) continue;
      return stop("rejected", "Someone else synced at the same moment. Sync again to pick up their work.");
    }
    const prob = remoteProblem(p.err);
    return stop(prob.reason, `${prob.message}. Your changes are saved on this computer and haven't been sent.`);
  }
  const did = [out.pushed && "sent your changes", out.pulled && "picked up the team's"].filter(Boolean);
  return { ...out, message: did.length ? `Synced: ${did.join(" and ")}` : out.committed ? "Saved. Everything is up to date." : "Everything is up to date" };
}

// Fetch only: see what the team has sent without changing anything here. Answers the new status.
export async function syncFetch(store) {
  const repo = await needRepo(store);
  const track = await trackingOf(repo, await branchOf(repo));
  if (!track) throw new StoreError("no_remote", "This space has no remote yet. Add one to share it with the team.", 409);
  const f = await git(repo.home, ["fetch", "--quiet", "--", track.name]);
  if (f.code !== 0) {
    const p = remoteProblem(f.err);
    throw new StoreError(`remote_${p.reason}`, p.message, 502);
  }
  return syncStatus(store);
}

// Makes the space's folder a repository when it isn't in one, writes the rules for what git may
// carry, and sets the remote when one is given. Answers the status.
export async function syncInit(store, { remote = null } = {}) {
  if (!(await gitAvailable())) throw noGit();
  const url = remote ? checkRemote(remote) : null; // before anything is made
  if (!(await repoOf(store))) {
    const r = await git(await realOf(store.home), ["init", "--quiet"]);
    if (r.code !== 0) throw new StoreError("git_failed", `Git couldn't start a repository here: ${lastLine(r.err)}`, 500);
  }
  await store.gitRules();
  return url ? setRemote(store, url) : syncStatus(store);
}

// Adds origin, or points it somewhere else. Answers the status.
export async function setRemote(store, url) {
  const to = checkRemote(url);
  const repo = await needRepo(store);
  const has = (await git(repo.home, ["remote", "get-url", "--", "origin"])).code === 0;
  const r = await git(repo.home, has ? ["remote", "set-url", "--", "origin", to] : ["remote", "add", "--", "origin", to]);
  if (r.code !== 0) throw new StoreError("git_failed", `Git couldn't set the remote: ${lastLine(r.err)}`, 500);
  return syncStatus(store);
}

// ---------- joining: clone a teammate's space ----------

// Clones a repository into a folder that doesn't exist yet or is empty, and answers
// { folder, space }: `space` is the folder to open (see spaceIn).
export async function cloneSpace(url, folder) {
  const from = checkRemote(url);
  const raw = String(folder || "").trim().replace(/^~(?=$|[\\/])/, os.homedir());
  if (!raw || !path.isAbsolute(raw)) throw new StoreError("bad_folder", "Give the new folder's full path, e.g. /Users/you/Projects/app");
  const dest = path.resolve(raw);
  // Guard: a clone only ever fills a new or empty folder; it never lands on top of someone's files
  const there = await fsp.readdir(dest).catch((e) => (e.code === "ENOENT" ? null : e));
  if (there instanceof Error) throw new StoreError("bad_folder", `${dest} isn't a folder`);
  if (there && there.length) throw new StoreError("bad_folder", `${dest} already has files in it. Pick a new or empty folder.`, 409);
  if (!(await gitAvailable())) throw noGit();
  await fsp.mkdir(path.dirname(dest), { recursive: true });
  const r = await git(path.dirname(dest), ["clone", "--quiet", "--", from, dest], { timeout: SYNC_LIMITS.cloneTimeout });
  if (r.code !== 0) {
    if (!there) await fsp.rmdir(dest).catch(() => {}); // only if it's empty: git clears up what it made
    const p = remoteProblem(r.err);
    throw new StoreError(`remote_${p.reason}`, p.message, 502);
  }
  return { folder: dest, space: await spaceIn(dest) };
}

// The space inside a clone: the folder itself when it is one (workshop.json, or .atelier), else
// the first folder a few levels down that is (a workspace kept inside a bigger repository), else
// the clone's top, to be connected like any project folder.
export async function spaceIn(folder) {
  const isSpace = (dir) => fs.existsSync(path.join(dir, "workshop.json")) || fs.existsSync(path.join(dir, ".atelier", "workshop.json"));
  let level = [folder];
  for (let depth = 0; depth < 4 && level.length; depth++) {
    const hit = level.find(isSpace);
    if (hit) return hit;
    const next = [];
    for (const dir of level) {
      for (const e of await fsp.readdir(dir, { withFileTypes: true }).catch(() => [])) {
        if (e.isDirectory() && !e.name.startsWith(".") && e.name !== "node_modules" && next.length < 2000) next.push(path.join(dir, e.name)); // Guard: a big repository still answers quickly
      }
    }
    level = next.sort();
  }
  return folder;
}
