// Git sync, against real git: a bare repository stands in for the team's remote and two folders
// for two people's computers.

import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import fsp from "node:fs/promises";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { execFileSync, execFile } from "node:child_process";
import { fileURLToPath } from "node:url";
import { Store } from "../src/store.js";
import { spaceRoots } from "../src/spaces.js";
import { startServer } from "../src/server.js";
import { callTool } from "../src/mcp.js";
import { gitAvailable, syncStatus, syncNow, syncInit, syncFetch, setRemote, cloneSpace, spaceIn, checkRemote, safeRemote, scrub, SYNC_LIMITS } from "../src/sync.js";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const BIN = path.join(HERE, "..", "bin", "workshop.js");
const HTML = "<!doctype html><html><head><title>Sample app</title></head><body><main class=\"m\"><button class=\"b on\">Go</button></main></body></html>";
const H = { "content-type": "application/json", "x-workshop": "1" };

let git = true;
try {
  execFileSync("git", ["--version"], { stdio: "ignore" });
} catch {
  git = false;
}
const opts = { skip: git ? false : "git isn't installed on this computer" };

// This computer's own git settings stay out of the tests (signing, hooks, a default branch name):
// git reads this file instead, and each test repository names its own person.
const BASE = fs.mkdtempSync(path.join(os.tmpdir(), "atelier-sync-"));
fs.writeFileSync(path.join(BASE, "gitconfig"), "[init]\n\tdefaultBranch = main\n[user]\n\tuseConfigOnly = true\n");
process.env.GIT_CONFIG_GLOBAL = path.join(BASE, "gitconfig");
process.env.GIT_CONFIG_NOSYSTEM = "1";
process.env.GIT_CEILING_DIRECTORIES = BASE; // a temp folder inside some repository still counts as outside one
process.env.NO_PROXY = process.env.no_proxy = [process.env.NO_PROXY, "127.0.0.1", "localhost"].filter(Boolean).join(","); // the stand-in remote is on this computer
process.on("exit", () => fs.rmSync(BASE, { recursive: true, force: true }));

let n = 0;
const tmp = async (name = "d") => {
  const d = path.join(BASE, `${name}-${++n}`);
  await fsp.mkdir(d, { recursive: true });
  return d;
};
const sh = (cwd, ...args) => execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trimEnd();
const person = (dir, name) => (sh(dir, "config", "user.name", name), sh(dir, "config", "user.email", `${name.toLowerCase()}@example.com`));
const committed = (dir) => sh(dir, "ls-files").split("\n").filter(Boolean);

async function remote() {
  const dir = await tmp("remote.git");
  sh(dir, "init", "--bare", "--quiet");
  return dir;
}
// Ada starts a space and shares it; Ben clones it. Both are Atelier workspaces of their own.
async function team() {
  const origin = await remote();
  const a = await Store.open(await tmp("ada"));
  await syncInit(a, { remote: origin });
  person(a.home, "Ada");
  const env = await a.createEnv({ html: HTML });
  const first = await syncNow(a);
  assert.equal(first.ok, true, first.message);
  const made = await cloneSpace(origin, path.join(await tmp("ben"), "space"));
  const b = await Store.open(made.space);
  person(b.home, "Ben");
  return { origin, a, b, env };
}

test("status: no repository is an answer, not an error", opts, async () => {
  assert.equal(await gitAvailable(), true);
  const s = await Store.open(await tmp());
  const st = await syncStatus(s);
  assert.deepEqual(st, { git: true, repo: false, top: null, branch: null, remote: null, upstream: null, ahead: 0, behind: 0, changed: 0, files: [], conflicted: false, lastFetch: null });
  await assert.rejects(() => syncNow(s), (e) => e.code === "no_repo" && /isn't a repository yet/.test(e.message));
  await assert.rejects(() => setRemote(s, "https://example.com/team/space.git"), (e) => e.code === "no_repo");
});

test("init makes the folder a repository, writes the rules and sets the remote", opts, async () => {
  const origin = await remote();
  const s = await Store.open(await tmp());
  const st = await syncInit(s, { remote: origin });
  assert.equal(st.repo, true);
  assert.equal(st.top, await fsp.realpath(s.home));
  assert.equal(st.branch, "main");
  assert.equal(st.remote, origin);
  assert.equal(st.upstream, null);
  assert.ok(st.changed > 0 && st.files.includes("workshop.json"), "everything is new");
  assert.match(await fsp.readFile(path.join(s.home, ".gitignore"), "utf8"), /^\.workshop\/$/m);
  assert.match(await fsp.readFile(path.join(s.home, ".gitattributes"), "utf8"), /^activity\.jsonl merge=union$/m);
  // again: nothing is made twice, and the remote can be changed
  const again = await syncInit(s);
  assert.equal(again.remote, origin);
  assert.equal((await fsp.readFile(path.join(s.home, ".gitignore"), "utf8")).match(/\.workshop\//g).length, 1);
  const other = await remote();
  assert.equal((await setRemote(s, other)).remote, other);
  assert.equal(sh(s.home, "remote", "get-url", "origin"), other);
  await assert.rejects(() => syncInit(s, { remote: "ext::sh -c evil" }), (e) => e.code === "bad_remote");
});

test("sync commits what Atelier changed as the person, names it, and pushes", opts, async () => {
  const origin = await remote();
  const s = await Store.open(await tmp());
  await syncInit(s, { remote: origin });
  // git has no name for this person yet: say how to fix that, and change nothing
  await s.createEnv({ name: "Libra — Fourth Age", html: HTML });
  await assert.rejects(() => syncNow(s), (e) => e.code === "no_identity" && /git config --global user\.name/.test(e.message));
  person(s.home, "Ada");
  await s.addTask({ env: "libra-fourth-age", prompt: "Make it bigger" }); // this computer's own
  // a file caught halfway through being written, and a version halfway through being swapped in
  const half = [path.join(s.envsDir, "libra-fourth-age", `index.html.${process.pid}.a1b2c3.tmp`), path.join(s.envsDir, "libra-fourth-age.old-a1b2c3", "index.html")];
  for (const f of half) (await fsp.mkdir(path.dirname(f), { recursive: true }), await fsp.writeFile(f, "half"));
  const r = await syncNow(s);
  assert.deepEqual({ ok: r.ok, committed: r.committed, pulled: r.pulled, pushed: r.pushed, conflicts: r.conflicts, reason: r.reason }, { ok: true, committed: true, pulled: false, pushed: true, conflicts: [], reason: null });
  assert.match(r.message, /sent your changes/);
  assert.equal(sh(s.home, "log", "-1", "--format=%an <%ae>|%s|%b"), "Ada <ada@example.com>|Atelier: update Libra — Fourth Age|", "the person's own identity, a plain subject, no body and no trailers");
  assert.equal(sh(origin, "log", "-1", "--format=%s", "main"), "Atelier: update Libra — Fourth Age");
  assert.equal(sh(s.home, "rev-parse", "--abbrev-ref", "@{upstream}"), "origin/main", "the first push remembers where it went");
  // this computer's state is never committed, and git wouldn't take it from a person's own `git add` either
  const files = committed(s.home);
  assert.ok(files.includes("envs/libra-fourth-age/index.html") && files.includes("workshop.json") && files.includes(".gitattributes"));
  assert.ok(fs.readdirSync(path.join(s.home, ".workshop", "tasks")).length > 0);
  assert.deepEqual(files.filter((f) => f.startsWith(".workshop")), []);
  assert.deepEqual(files.filter((f) => /\.tmp$|\.old-/.test(f)), [], "nor is a write that was under way");
  await fsp.rm(half[0]);
  await fsp.rm(path.dirname(half[1]), { recursive: true });
  assert.equal(sh(s.home, "status", "--porcelain", "--untracked-files=all"), "");
  const st = await syncStatus(s);
  assert.deepEqual([st.upstream, st.ahead, st.behind, st.changed, st.conflicted], ["origin/main", 0, 0, 0, false]);
  assert.ok(st.lastFetch);

  // a branch and a comment, with the person's own words for the commit
  const br = await s.branchEnv("libra-fourth-age", { name: "Denser sidebar", author: "Ada" });
  await s.setStyle(br.id, "button.b", { padding: "2px" });
  const before = await syncStatus(s);
  assert.ok(before.changed >= 2 && before.files.some((f) => f.startsWith(`envs/${br.id}/`)), "what will be sent is listed, as the space sees the paths");
  const named = await syncNow(s, { message: "  Denser sidebar,\nfirst try  " });
  assert.equal(named.committed && named.pushed, true);
  assert.equal(sh(s.home, "log", "-1", "--format=%s|%b"), "Denser sidebar, first try|");
  // nothing to do is fine
  const idle = await syncNow(s);
  assert.deepEqual([idle.ok, idle.committed, idle.pulled, idle.pushed, idle.message], [true, false, false, false, "Everything is up to date"]);
  // and a branch is named in the commit like a prototype is
  await s.setStyle(br.id, "button.b", { padding: "4px" });
  await s.addComment({ env: "libra-fourth-age", x: 10, y: 10, text: "Tighter?", author: "Ada" });
  await syncNow(s);
  assert.equal(sh(s.home, "log", "-1", "--format=%s"), "Atelier: update Libra — Fourth Age and Denser sidebar", "prototypes first, then their branches");
});

test("without a remote a sync still saves on this computer", opts, async () => {
  const s = await Store.open(await tmp());
  await syncInit(s);
  person(s.home, "Ada");
  await s.createEnv({ html: HTML });
  const r = await syncNow(s);
  assert.deepEqual([r.ok, r.committed, r.pushed], [true, true, false]);
  assert.match(r.message, /Add a remote/);
  await assert.rejects(() => syncFetch(s), (e) => e.code === "no_remote");
});

test("a teammate clones the space and gets the branch and the comment; work flows both ways", opts, async () => {
  const { a, b, env } = await team();
  assert.deepEqual((await b.listEnvs()).map((e) => e.id), [env.id]);
  const br = await a.branchEnv(env.id, { name: "Denser", author: "Ada" });
  await a.setStyle(br.id, "button.b", { padding: "2px" });
  const c = await a.addComment({ env: br.id, x: 40, y: 60, text: "Is this too tight?", author: "Ada" });
  assert.equal((await syncNow(a)).pushed, true);

  const got = await syncNow(b);
  assert.deepEqual([got.ok, got.committed, got.pulled, got.pushed], [true, false, true, false], got.message);
  assert.ok(got.incoming.includes(`envs/${br.id}/env.json`) && got.incoming.includes(`comments/${c.id}.json`), "what the pull changed is listed, for the canvases to refresh");
  const theirs = await b.getEnv(br.id);
  assert.deepEqual([theirs.name, theirs.parent, theirs.author], ["Denser", env.id, "Ada"], "Atelier's branch arrives as a branch (a folder), not a git branch");
  assert.match(await b.getOverrides(br.id), /padding: 2px/);
  assert.deepEqual((await b.records("comments")).map((x) => [x.id, x.text, x.author]), [[c.id, "Is this too tight?", "Ada"]]);
  assert.ok((await b.activity()).some((e) => e.by === "Ada" && /Is this too tight/.test(e.text)), "and so does what Ada did");
  assert.equal(sh(b.home, "branch", "--list").replace(/^\* /, ""), "main", "git has the one branch it had");

  // Ben replies; Ada picks it up
  await b.addComment({ env: br.id, parent: c.id, text: "A little. Try 4px.", author: "Ben" });
  const sent = await syncNow(b);
  assert.deepEqual([sent.committed, sent.pushed], [true, true]);
  const back = await syncNow(a);
  assert.equal(back.pulled, true);
  assert.deepEqual((await a.records("comments")).map((x) => x.author), ["Ada", "Ben"]);
});

test("both added to the activity log: git keeps both sides' lines", opts, async () => {
  const { a, b, env } = await team();
  await a.log({ kind: "message", text: "Ada: leave the sidebar alone today", env: env.id, by: "Ada" });
  await b.log({ kind: "message", text: "Ben: starting on the header", env: env.id, by: "Ben" });
  assert.equal((await syncNow(a)).pushed, true);
  const r = await syncNow(b);
  assert.deepEqual([r.ok, r.pulled, r.pushed, r.conflicts], [true, true, true, []], r.message);
  assert.equal((await syncNow(a)).pulled, true);
  for (const s of [a, b]) {
    const said = (await s.activity()).filter((e) => e.kind === "message").map((e) => e.by);
    assert.deepEqual(said.sort(), ["Ada", "Ben"], "nobody's line was dropped");
    const at = (await s.activity()).map((e) => e.at);
    assert.deepEqual(at, [...at].sort(), "and the log reads in order of time");
  }
  assert.doesNotMatch(await fsp.readFile(b.activityFile, "utf8"), /^[<=>]{7}/m, "no conflict markers");
});

test("both changed the same file: the merge is undone, nothing is lost, and the reply says which file", opts, async () => {
  const { a, b, env } = await team();
  await a.writeFile(env.id, "index.html", HTML.replace("Go", "Start"));
  await b.writeFile(env.id, "index.html", HTML.replace("Go", "Begin"));
  await b.addComment({ env: env.id, x: 1, y: 1, text: "Mine", author: "Ben" });
  assert.equal((await syncNow(a)).pushed, true);
  const r = await syncNow(b);
  assert.deepEqual([r.ok, r.reason, r.committed, r.pulled, r.pushed], [false, "conflict", true, false, false]);
  assert.deepEqual(r.conflicts, [`envs/${env.id}/index.html`]);
  assert.match(r.message, /You and Ada both changed the same file: envs\/sample-app\/index\.html\. Nothing was lost/);
  // Ben's folder is exactly as he left it, with his work committed and no merge half done
  assert.match((await b.readFile(env.id, "index.html")).toString(), /Begin/);
  assert.equal((await b.records("comments")).length, 1);
  assert.equal(sh(b.home, "status", "--porcelain"), "");
  assert.throws(() => sh(b.home, "rev-parse", "-q", "--verify", "MERGE_HEAD"));
  const st = await syncStatus(b);
  assert.deepEqual([st.ahead, st.behind, st.conflicted], [1, 1, false]);
  // Ada's is untouched, on her computer and on the remote
  assert.match((await a.readFile(env.id, "index.html")).toString(), /Start/);
  assert.equal(sh(a.home, "rev-parse", "HEAD"), sh(a.home, "rev-parse", "origin/main"));
  // asking again changes nothing and says the same
  const again = await syncNow(b);
  assert.deepEqual([again.ok, again.committed, again.conflicts], [false, false, r.conflicts]);
  // once Ben takes Ada's version of that file, his comment goes through
  sh(b.home, "merge", "-X", "theirs", "--no-edit", "origin/main");
  const done = await syncNow(b);
  assert.deepEqual([done.ok, done.pushed], [true, true], done.message);
  assert.match((await b.readFile(env.id, "index.html")).toString(), /Start/);
});

test("a folder started on its own can't be joined to a remote that has a history: say so, change nothing", opts, async () => {
  const { origin } = await team();
  const s = await Store.open(await tmp("carl"));
  await syncInit(s, { remote: origin });
  person(s.home, "Carl");
  const mine = await s.createEnv({ name: "Carl's own", html: HTML });
  const r = await syncNow(s);
  assert.deepEqual([r.ok, r.reason, r.committed, r.pulled, r.pushed], [false, "unrelated", true, false, false]);
  assert.match(r.message, /don't share a history/);
  assert.deepEqual((await s.listEnvs()).map((e) => e.id), [mine.id], "his work is where it was");
  assert.equal(sh(s.home, "status", "--porcelain"), "");
  assert.equal(sh(origin, "rev-list", "--count", "main"), "1", "and the team's remote is untouched");
});

test("a merge someone left open is theirs to finish", opts, async () => {
  const { a, b, env } = await team();
  await a.writeFile(env.id, "index.html", HTML.replace("Go", "Start"));
  await b.writeFile(env.id, "index.html", HTML.replace("Go", "Begin"));
  await syncNow(a);
  sh(b.home, "add", "-A");
  sh(b.home, "commit", "-q", "-m", "mine");
  sh(b.home, "fetch", "-q");
  assert.throws(() => sh(b.home, "merge", "--no-edit", "origin/main"));
  assert.equal((await syncStatus(b)).conflicted, true);
  await assert.rejects(() => syncNow(b), (e) => e.code === "merge_open" && e.status === 409);
  assert.doesNotThrow(() => sh(b.home, "rev-parse", "-q", "--verify", "MERGE_HEAD"), "Atelier didn't undo a merge it didn't start");
});

test("in a project's repository only Atelier's paths are staged: the rest is left alone", opts, async () => {
  const origin = await remote();
  const proj = await tmp("project");
  sh(proj, "init", "--quiet");
  person(proj, "Ada");
  await fsp.writeFile(path.join(proj, "README.md"), "# Project\n");
  await fsp.mkdir(path.join(proj, "site", ".cache"), { recursive: true });
  await fsp.mkdir(path.join(proj, "site", "node_modules", "x"), { recursive: true });
  await fsp.writeFile(path.join(proj, "site", "index.html"), HTML);
  sh(proj, "add", "README.md");
  sh(proj, "commit", "-q", "-m", "Start");
  sh(proj, "remote", "add", "origin", origin);
  sh(proj, "push", "-q", "-u", "origin", "main");

  const s = await Store.open(spaceRoots(proj).root); // a connected folder: data in .atelier, the prototype linked in place
  const found = await s.findPrototypes({ author: "Ada" });
  assert.equal(found.added.length, 1);
  // the person's own unfinished work, and things that must never be pushed by a button
  await fsp.writeFile(path.join(proj, "README.md"), "# Project\n\nhalf a sentence\n");
  await fsp.writeFile(path.join(proj, "notes.txt"), "private\n");
  await fsp.writeFile(path.join(proj, "staged.txt"), "staged by hand\n");
  sh(proj, "add", "staged.txt");
  await fsp.writeFile(path.join(proj, "site", ".env"), "TOKEN=secret\n");
  await fsp.writeFile(path.join(proj, "site", ".cache", "x"), "x\n");
  await fsp.writeFile(path.join(proj, "site", "node_modules", "x", "index.js"), "x\n");
  await s.addTask({ env: found.added[0].id, prompt: "x" });

  const st = await syncStatus(s);
  assert.ok(st.files.includes("site/index.html") && st.files.includes(".atelier/workshop.json"));
  assert.deepEqual(st.files.filter((f) => /README|notes|staged|\.env|\.cache|node_modules|\.workshop/.test(f)), [], "the status lists only what a sync would take");
  const r = await syncNow(s);
  assert.deepEqual([r.ok, r.committed, r.pushed], [true, true, true], r.message);
  const taken = sh(proj, "show", "--name-only", "--format=", "HEAD").split("\n").filter(Boolean);
  assert.ok(taken.includes("site/index.html") && taken.includes(".atelier/workshop.json") && taken.includes(".atelier/.gitattributes"));
  assert.deepEqual(taken.filter((f) => !f.startsWith(".atelier/") && !f.startsWith("site/")), []);
  assert.deepEqual(taken.filter((f) => /\.env|\.cache|node_modules|\.workshop/.test(f)), [], "no dot files, no node_modules, none of this computer's state");
  assert.equal(sh(proj, "status", "--porcelain", "--untracked-files=all").split("\n").sort().join("\n"), [" M README.md", "?? notes.txt", "?? site/.cache/x", "?? site/.env", "?? site/node_modules/x/index.js", "A  staged.txt"].sort().join("\n"), "everything else is exactly where the person left it, staged or not");

  // a teammate's clone has the prototype linked in the same place
  const made = await cloneSpace(origin, path.join(await tmp("ben"), "project"));
  assert.equal(made.space, made.folder);
  const b = await Store.open(spaceRoots(made.space).root);
  const envs = await b.listEnvs();
  assert.deepEqual(envs.map((e) => [e.id, e.linked, path.relative(b.home, e.folder)]), [[found.added[0].id, true, "site"]]);

  // a change on the remote to a file the person has open and unsaved in git: stop, touch nothing
  person(b.home, "Ben");
  await fsp.writeFile(path.join(b.home, "README.md"), "# Project\n\nBen's line\n");
  sh(b.home, "commit", "-q", "-am", "Readme");
  sh(b.home, "push", "-q");
  const blocked = await syncNow(s);
  assert.deepEqual([blocked.ok, blocked.reason, blocked.conflicts], [false, "dirty", ["README.md"]]);
  assert.match(blocked.message, /README\.md/);
  assert.equal(await fsp.readFile(path.join(proj, "README.md"), "utf8"), "# Project\n\nhalf a sentence\n");
});

test("a space git is told to ignore says so instead of syncing nothing", opts, async () => {
  const proj = await tmp("project");
  sh(proj, "init", "--quiet");
  person(proj, "Ada");
  await fsp.writeFile(path.join(proj, ".gitignore"), ".atelier\n");
  const s = await Store.open(spaceRoots(proj).root);
  assert.equal((await syncStatus(s)).changed, 0);
  await assert.rejects(() => syncNow(s), (e) => e.code === "ignored" && /\.atelier/.test(e.message));
});

test("guards: only plain addresses reach git, and none with a password in it", opts, () => {
  for (const ok of ["https://github.com/team/space.git", "https://git.example.com:8443/team/space", "ssh://git@github.com/team/space.git", "ssh://git.example.com:2222/team/space.git", "git@github.com:team/space.git", "org-123@github.example.com:team/space.git", path.join(BASE, "some folder", "space.git")]) assert.equal(checkRemote(`  ${ok} `), ok);
  const no = [
    "", "   ", "ext::sh -c 'touch /tmp/pwned'", "fd::17", "-oProxyCommand=evil", "--upload-pack=evil", "file:///etc", "file:///srv/repo.git?x=1", "git://example.com/x.git", "http://example.com/x.git",
    "ftp://example.com/x", "ssh://-oProxyCommand=evil/x", "ssh://git@-oProxyCommand=evil/x", "-evil@host:path", "git@-host:path", "git@host:-path", "relative/path", "./here", "https://example.com", "https://exa mple.com/x",
    "https://example.com/x\nsecond line", "https://example.com/x?token=abc",
  ];
  for (const bad of no) assert.throws(() => checkRemote(bad), (e) => e.code === "bad_remote", `should refuse ${JSON.stringify(bad)}`);
  for (const secret of ["https://ada:hunter2@github.com/team/space.git", "https://ghp_token@github.com/team/space.git", "ssh://git:hunter2@github.com/team/space.git"]) assert.throws(() => checkRemote(secret), /Leave the password or token out/, secret);
});

test("guards: a password in a remote set by hand never reaches the status", opts, async () => {
  assert.equal(safeRemote("https://ada:hunter2@github.com/team/space.git"), "https://github.com/team/space.git");
  assert.equal(safeRemote("https://ghp_token@github.com/team/space.git"), "https://github.com/team/space.git");
  assert.equal(safeRemote("ssh://git:hunter2@github.com/team/space.git"), "ssh://git@github.com/team/space.git");
  assert.equal(safeRemote("git@github.com:team/space.git"), "git@github.com:team/space.git");
  assert.equal(scrub("fatal: unable to access 'https://ada:hunter2@example.com/team/space.git/': The requested URL returned error: 500"), "fatal: unable to access 'https://example.com/team/space.git/': The requested URL returned error: 500", "nor an error message, when git quotes the address");
  const s = await Store.open(await tmp());
  await syncInit(s);
  sh(s.home, "remote", "add", "origin", "https://ada:hunter2@example.invalid/team/space.git");
  const st = await syncStatus(s);
  assert.equal(st.remote, "https://example.invalid/team/space.git");
  assert.doesNotMatch(JSON.stringify(st), /hunter2|ada:/);
});

test("guards: git works on the space's folder, whatever repository a parent process points at", opts, async () => {
  const { a } = await team();
  const elsewhere = await tmp("elsewhere");
  sh(elsewhere, "init", "--quiet");
  process.env.GIT_DIR = path.join(elsewhere, ".git");
  process.env.GIT_WORK_TREE = elsewhere;
  try {
    const st = await syncStatus(a);
    assert.equal(st.top, await fsp.realpath(a.home));
    assert.equal(st.upstream, "origin/main");
  } finally {
    delete process.env.GIT_DIR;
    delete process.env.GIT_WORK_TREE;
  }
});

test("guards: a remote that wants a password fails at once with what to do, and one that never answers is stopped", opts, async () => {
  const s = await Store.open(await tmp());
  await syncInit(s);
  person(s.home, "Ada");
  await s.createEnv({ html: HTML });
  const hung = [];
  const srv = http.createServer((req, res) => {
    if (req.url.startsWith("/locked/")) return res.writeHead(401, { "www-authenticate": 'Basic realm="git"' }).end("no");
    hung.push(res); // never answers
  });
  await new Promise((r) => srv.listen(0, "127.0.0.1", r));
  const at = `http://127.0.0.1:${srv.address().port}`;
  const keep = SYNC_LIMITS.timeout;
  // a program this computer would open to ask for a password (an editor's, a keychain's window):
  // nobody is there to answer it, so git must not be allowed to start it
  const asked = path.join(await tmp("askpass"), "asked");
  const prompt = path.join(path.dirname(asked), "askpass.sh");
  await fsp.writeFile(prompt, `#!/bin/sh\necho x >> "${asked}"\necho nobody\n`, { mode: 0o755 });
  const had = process.env.GIT_ASKPASS;
  process.env.GIT_ASKPASS = prompt;
  try {
    // (set by hand: Atelier itself only takes https and ssh addresses)
    sh(s.home, "remote", "add", "origin", `${at}/locked/space.git`);
    const t0 = Date.now();
    await assert.rejects(() => syncFetch(s), (e) => e.code === "remote_auth" && e.message === "Couldn't reach the remote: sign in to git on this computer first");
    if (process.platform !== "win32") assert.equal(fs.existsSync(asked), false, "no password prompt was opened");
    const r = await syncNow(s);
    assert.deepEqual([r.ok, r.reason, r.committed, r.pushed], [false, "auth", true, false]);
    assert.match(r.message, /sign in to git on this computer first\. Your changes are saved on this computer\./);
    assert.ok(Date.now() - t0 < 20_000, "git didn't sit waiting for someone to type a password");

    sh(s.home, "remote", "set-url", "origin", `${at}/silent/space.git`);
    SYNC_LIMITS.timeout = 1500;
    const t1 = Date.now();
    await assert.rejects(() => syncFetch(s), (e) => e.code === "git_slow" && /took too long/.test(e.message));
    assert.ok(Date.now() - t1 < 10_000);
  } finally {
    SYNC_LIMITS.timeout = keep;
    if (had === undefined) delete process.env.GIT_ASKPASS;
    else process.env.GIT_ASKPASS = had;
    for (const res of hung) res.destroy();
    srv.closeAllConnections?.();
    await new Promise((r) => srv.close(r));
  }
});

test("clone: only into a new or empty folder, from a plain address, and it finds the space inside", opts, async () => {
  const { origin } = await team();
  const full = await tmp("full");
  await fsp.writeFile(path.join(full, "mine.txt"), "keep me");
  await assert.rejects(() => cloneSpace(origin, full), (e) => e.code === "bad_folder" && /already has files/.test(e.message));
  assert.deepEqual(await fsp.readdir(full), ["mine.txt"]);
  await assert.rejects(() => cloneSpace(origin, "relative/folder"), (e) => e.code === "bad_folder");
  await assert.rejects(() => cloneSpace("ext::sh -c evil", path.join(full, "x")), (e) => e.code === "bad_remote");
  const gone = path.join(await tmp("none"), "x");
  await assert.rejects(() => cloneSpace(path.join(BASE, "no-such-repo.git"), gone), (e) => e.code === "remote_not_found" && /Couldn't find that repository/.test(e.message));
  assert.equal(fs.existsSync(gone), false, "a failed clone leaves no folder behind");
  const empty = await tmp("empty");
  const made = await cloneSpace(origin, empty);
  assert.deepEqual([made.folder, made.space], [empty, empty]);
  assert.ok(fs.existsSync(path.join(empty, "workshop.json")));

  // a workspace kept inside a bigger repository (as Atelier's own is) is found a few levels down
  const big = await tmp("big");
  await fsp.mkdir(path.join(big, "tools", "atelier", "workspace", "envs"), { recursive: true });
  await fsp.writeFile(path.join(big, "tools", "atelier", "workspace", "workshop.json"), "{}");
  assert.equal(await spaceIn(big), path.join(big, "tools", "atelier", "workspace"));
  const plain = await tmp("plain");
  assert.equal(await spaceIn(plain), plain);
});

// ---------- the API ----------

async function listen(srv) {
  const seen = [];
  const ctl = new AbortController();
  const done = fetch(`${srv.url}/api/events`, { signal: ctl.signal }).then(async (r) => {
    const rd = r.body.getReader();
    const dec = new TextDecoder();
    for (;;) {
      const { value, done } = await rd.read();
      if (done) break;
      seen.push(dec.decode(value));
    }
  }).catch(() => {});
  await new Promise((r) => setTimeout(r, 150));
  return { all: () => seen.join(""), stop: () => (ctl.abort(), done) };
}

test("API: status, init, remote, fetch and sync; a pull refreshes every open canvas", opts, async () => {
  const origin = await remote();
  const home = await tmp("ada");
  const srv = await startServer({ workspace: home, port: 0, quiet: true, agent: false, me: path.join(await tmp("me"), "me.json") });
  const u = srv.url;
  const post = async (route, body = {}) => {
    const r = await fetch(`${u}/api/${route}`, { method: "POST", headers: H, body: JSON.stringify(body) });
    return { status: r.status, body: await r.json() };
  };
  let ev;
  try {
    // every sync route needs the header, reads included
    assert.equal((await fetch(`${u}/api/sync`)).status, 403);
    assert.equal((await fetch(`${u}/api/sync`, { method: "POST", body: "{}" })).status, 403);
    assert.equal((await fetch(`${u}/api/sync/init`, { method: "POST", body: "{}" })).status, 403);
    const none = await (await fetch(`${u}/api/sync`, { headers: H })).json();
    assert.deepEqual([none.git, none.repo], [true, false]);
    const early = await post("sync");
    assert.deepEqual([early.status, early.body.error, early.body.message], [409, "no_repo", "This space isn't a repository yet"]);
    assert.deepEqual([(await post("sync/remote", { url: origin })).status, (await post("sync/fetch")).status], [409, 409]);

    const bad = await post("sync/init", { remote: "https://ada:hunter2@example.com/x.git" });
    assert.deepEqual([bad.status, bad.body.error], [400, "bad_remote"]);
    assert.equal(fs.existsSync(path.join(home, ".git")), false, "a refused address makes nothing");
    const init = await post("sync/init");
    assert.deepEqual([init.status, init.body.repo, init.body.remote, init.body.branch], [200, true, null, "main"]);
    person(home, "Ada");
    const rem = await post("sync/remote", { url: origin });
    assert.deepEqual([rem.status, rem.body.remote], [200, origin]);
    assert.equal((await post("sync/remote", { url: "ext::sh -c evil" })).status, 400);

    const env = await (await fetch(`${u}/api/envs`, { method: "POST", headers: H, body: JSON.stringify({ html: HTML }) })).json();
    const first = await post("sync", { message: "First" });
    assert.equal(first.status, 200);
    assert.deepEqual([first.body.ok, first.body.committed, first.body.pushed, first.body.conflicts, first.body.reason], [true, true, true, [], null]);
    assert.deepEqual([first.body.status.ahead, first.body.status.changed, first.body.status.upstream], [0, 0, "origin/main"]);
    assert.equal(first.body.incoming, undefined);
    assert.equal(sh(home, "log", "-1", "--format=%s"), "First");

    // Ben, on another computer, adds a branch, a comment and a recipe
    const b = await Store.open((await cloneSpace(origin, path.join(await tmp("ben"), "space"))).space);
    person(b.home, "Ben");
    const br = await b.branchEnv(env.id, { name: "Ben's try", author: "Ben" });
    await b.writeFile(env.id, "index.html", HTML.replace("Go", "Begin"));
    await b.addComment({ env: env.id, x: 5, y: 5, text: "Look at this", author: "Ben" });
    await b.addRecipe({ name: "Ben's recipe", prompt: "Do the thing" }, "Ben");
    assert.equal((await syncNow(b)).pushed, true);

    const fetched = await post("sync/fetch");
    assert.deepEqual([fetched.status, fetched.body.behind, fetched.body.ahead], [200, 1, 0]);
    ev = await listen(srv);
    const got = await post("sync");
    assert.deepEqual([got.body.ok, got.body.pulled, got.body.status.behind], [true, true, 0], got.body.message);
    await new Promise((r) => setTimeout(r, 500));
    const all = ev.all();
    for (const kind of ["envs", "canvas", "comments", "recipes", "activity"]) assert.match(all, new RegExp(`"kind":"${kind}"`), `open canvases hear about ${kind}`);
    assert.match(all, new RegExp(`"kind":"env","id":"${env.id}","files":\\[[^\\]]*"index\\.html"`), "and reload the boards of a prototype whose files changed");
    const ws = await (await fetch(`${u}/api/workspace`)).json();
    assert.ok(ws.envs.some((e) => e.id === br.id && e.author === "Ben"));
    assert.deepEqual((await (await fetch(`${u}/api/comments`)).json()).map((c) => c.author), ["Ben"]);
    assert.ok((await (await fetch(`${u}/api/recipes`)).json()).some((r) => r.name === "Ben's recipe"));
  } finally {
    await ev?.stop();
    await srv.close();
  }
});

test("API: a prototype a teammate linked in the project is there, and served, as soon as the sync answers", opts, async () => {
  const origin = await remote();
  const proj = await tmp("project");
  sh(proj, "init", "--quiet");
  person(proj, "Ada");
  await fsp.mkdir(path.join(proj, "site"));
  await fsp.writeFile(path.join(proj, "site", "index.html"), HTML);
  sh(proj, "remote", "add", "origin", origin);
  const a = await Store.open(spaceRoots(proj).root);
  await a.findPrototypes({ author: "Ada" });
  assert.equal((await syncNow(a)).pushed, true);
  const srv = await startServer({ workspace: a.root, port: 0, quiet: true, agent: false, me: path.join(await tmp("me"), "me.json") });
  try {
    // Ben adds a page to the project and links it
    const b = await Store.open(spaceRoots((await cloneSpace(origin, path.join(await tmp("ben"), "project"))).space).root);
    person(b.home, "Ben");
    await fsp.mkdir(path.join(b.home, "docs"));
    await fsp.writeFile(path.join(b.home, "docs", "index.html"), HTML.replace("Sample app", "Docs"));
    const added = (await b.findPrototypes({ author: "Ben" })).added;
    assert.deepEqual(added.map((e) => e.name), ["Docs"]);
    assert.equal((await syncNow(b)).pushed, true);

    const r = await (await fetch(`${srv.url}/api/sync`, { method: "POST", headers: H, body: "{}" })).json();
    assert.deepEqual([r.ok, r.pulled], [true, true], r.message);
    const ws = await (await fetch(`${srv.url}/api/workspace`)).json();
    const docs = ws.envs.find((e) => e.id === added[0].id);
    assert.deepEqual([docs?.linked, docs && path.relative(proj, docs.folder)], [true, "docs"], "linked in place on this computer too");
    assert.match(await (await fetch(`${srv.url}/env/${added[0].id}/`)).text(), /<title>Docs<\/title>/);
  } finally {
    await srv.close();
  }
});

test("API: a conflict is an answer the canvas can show, not a server error", opts, async () => {
  const { a, b, env } = await team();
  const srv = await startServer({ workspace: b.root, port: 0, quiet: true, agent: false, me: path.join(await tmp("me"), "me.json") });
  try {
    await a.writeFile(env.id, "index.html", HTML.replace("Go", "Start"));
    await syncNow(a);
    await fetch(`${srv.url}/api/envs/${env.id}/files/index.html`, { method: "PUT", headers: H, body: JSON.stringify({ content: HTML.replace("Go", "Begin") }) });
    const r = await fetch(`${srv.url}/api/sync`, { method: "POST", headers: H, body: "{}" });
    const j = await r.json();
    assert.equal(r.status, 200);
    assert.deepEqual([j.ok, j.reason, j.conflicts, j.status.conflicted, j.status.ahead, j.status.behind], [false, "conflict", [`envs/${env.id}/index.html`], false, 1, 1]);
    assert.match(j.message, /Nothing was lost/);
  } finally {
    await srv.close();
  }
});

test("API: cloning a teammate's repository opens it as a space", opts, async () => {
  const { origin, a, env } = await team();
  await a.addComment({ env: env.id, x: 1, y: 1, text: "Welcome", author: "Ada" });
  await syncNow(a);
  const spaces = path.join(await tmp("atelier-home"), "spaces.json");
  const srv = await startServer({ workspace: await tmp("first"), port: 0, quiet: true, agent: false, spaces, me: path.join(await tmp("me"), "me.json") });
  try {
    const dest = path.join(await tmp("joined"), "team-space");
    assert.equal((await fetch(`${srv.url}/api/spaces/clone`, { method: "POST", body: JSON.stringify({ url: origin, folder: dest }) })).status, 403);
    const no = await fetch(`${srv.url}/api/spaces/clone`, { method: "POST", headers: H, body: JSON.stringify({ url: "ext::sh -c evil", folder: dest }) });
    assert.deepEqual([no.status, (await no.json()).error], [400, "bad_remote"]);
    assert.equal(fs.existsSync(dest), false);
    const r = await fetch(`${srv.url}/api/spaces/clone`, { method: "POST", headers: H, body: JSON.stringify({ url: origin, folder: dest }) });
    const j = await r.json();
    assert.equal(r.status, 201, JSON.stringify(j));
    assert.deepEqual([j.folder, j.space, j.current, j.added, j.skipped], [dest, dest, dest, [], []]);
    assert.ok(j.spaces.some((x) => x.path === dest && x.current));
    const ws = await (await fetch(`${srv.url}/api/workspace`)).json();
    assert.deepEqual([ws.home, ws.envs.map((e) => e.id)], [dest, [env.id]]);
    assert.deepEqual((await (await fetch(`${srv.url}/api/comments`)).json()).map((c) => c.text), ["Welcome"]);
    const st = await (await fetch(`${srv.url}/api/sync`, { headers: H })).json();
    assert.deepEqual([st.repo, st.remote, st.upstream], [true, origin, "origin/main"]);
  } finally {
    await srv.close();
  }
});

// ---------- agents and the command line ----------

test("MCP: sync_status and sync_space do what the button does", opts, async () => {
  const { a, b, env } = await team();
  const read = (r) => JSON.parse(r.content[0].text);
  await b.setStyle(env.id, "button.b", { padding: "2px" });
  const st = read(await callTool(b, "sync_status", {}));
  assert.deepEqual([st.repo, st.branch, st.changed], [true, "main", 1]);
  const r = read(await callTool(b, "sync_space", { message: "Tighter button" }));
  assert.deepEqual([r.ok, r.committed, r.pushed, r.pulledFiles], [true, true, true, 0]);
  assert.equal(sh(b.home, "log", "-1", "--format=%an|%s|%b"), "Ben|Tighter button|", "committed as the designer, with no word of an agent");
  const got = read(await callTool(a, "sync_space", {}));
  assert.deepEqual([got.pulled, got.pulledFiles], [true, 1]);
});

test("command line: workshop sync and workshop clone", opts, async () => {
  const { origin, a, env } = await team();
  const run = (args, cwd) => new Promise((resolve) => execFile(process.execPath, [BIN, ...args], { cwd, env: { ...process.env, ATELIER_HOME: path.join(BASE, "cli-home") } }, (e, out, err) => resolve({ code: e ? e.code : 0, out, err })));
  await a.setStyle(env.id, "button.b", { padding: "2px" });
  const s = await run(["sync", "--workspace", a.root]);
  assert.equal(s.code, 0, s.err);
  assert.match(s.out, /branch main/);
  assert.match(s.out, /1 changed in Atelier/);
  assert.match(s.out, /Synced: sent your changes/);
  const where = await tmp("cli");
  const c = await run(["clone", origin], where);
  assert.equal(c.code, 0, c.err);
  const name = path.basename(origin).replace(/\.git$/, "");
  assert.match(c.out, /1 prototype/);
  assert.match(await fsp.readFile(path.join(where, name, "envs", env.id, "overrides.css"), "utf8"), /padding: 2px/);
  assert.equal(JSON.parse(await fsp.readFile(path.join(BASE, "cli-home", "spaces.json"), "utf8")).current, path.join(where, name));
  const none = await run(["sync", "--workspace", await tmp("bare")]);
  assert.equal(none.code, 1);
  assert.match(none.err, /isn't a repository yet/);
  assert.match((await run(["help"])).out, /workshop sync[\s\S]*workshop clone <url> \[folder\]/);
});
