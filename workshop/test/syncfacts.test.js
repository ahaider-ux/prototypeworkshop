import { test } from "node:test";
import assert from "node:assert/strict";
import { syncFacts, syncCount, repoName, syncProblem } from "../ui/syncfacts.js";

const base = { git: true, repo: true, top: "/w", branch: "main", remote: "git@host:team/space.git", upstream: "origin/main", ahead: 0, behind: 0, changed: 0, files: [], conflicted: false, lastFetch: null };

test("sync facts: each state a space can be in", () => {
  assert.equal(syncFacts(null).state, "unknown");
  assert.equal(syncFacts({ git: false }).state, "nogit");
  assert.equal(syncFacts({ git: true, repo: false }).state, "off");
  assert.equal(syncFacts({ ...base, remote: null, upstream: null }).state, "local");
  assert.equal(syncFacts(base).state, "clean");
  assert.equal(syncFacts({ ...base, changed: 2 }).state, "send");
  assert.equal(syncFacts({ ...base, ahead: 1 }).state, "send");
  assert.equal(syncFacts({ ...base, behind: 3 }).state, "get");
  assert.equal(syncFacts({ ...base, changed: 1, behind: 3 }).state, "both");
  assert.equal(syncFacts({ ...base, changed: 1, conflicted: true }).state, "blocked");
});

test("sync facts: the words say what is where, in the singular and the plural", () => {
  const f = syncFacts({ ...base, changed: 1, ahead: 2, behind: 1 });
  assert.equal(f.here, "1 file changed · 2 saved changes not sent");
  assert.equal(f.team, "1 update to pick up");
  assert.equal(f.tip, "3 changes to send · 1 update to pick up");
  assert.equal(f.count, 4);
  assert.equal(syncFacts(base).here, "Nothing new");
  assert.equal(syncFacts(base).team, "Nothing new");
  assert.equal(syncFacts(base).tip, "Up to date with the team");
});

// Without a remote every local commit counts as "ahead": none of it is waiting to be sent
// anywhere, so it is not counted or said.
test("sync facts: a space with no remote counts only what changed here", () => {
  const f = syncFacts({ ...base, remote: null, upstream: null, ahead: 14, behind: 5, changed: 2 });
  assert.equal(f.count, 2);
  assert.equal(f.here, "2 files changed");
  assert.equal(f.team, "");
  assert.equal(f.tip, "2 files changed · no remote yet");
});

test("sync facts: junk in a status never throws or goes negative", () => {
  for (const junk of [{ git: true, repo: true }, { ...base, changed: -4, ahead: "x", behind: null }, { ...base, changed: NaN }]) {
    const f = syncFacts(junk);
    assert.ok(f.count >= 0 && Number.isFinite(f.count), JSON.stringify(junk));
    assert.equal(typeof f.tip, "string");
  }
});

test("sync facts: the button's count", () => {
  assert.equal(syncCount(0), "");
  assert.equal(syncCount(7), "7");
  assert.equal(syncCount(250), "99+");
});

test("sync facts: a clone's folder name comes from the address, as one safe path segment", () => {
  assert.equal(repoName("git@github.com:team/prototypes.git"), "prototypes");
  assert.equal(repoName("https://example.com/team/Atelier-space/"), "Atelier-space");
  assert.equal(repoName("/srv/git/space.git"), "space");
  assert.equal(repoName("https://example.com/a/..%2F..%2Fetc"), "2F..-2Fetc");
  assert.equal(repoName("https://example.com/a/.."), "space");
  assert.equal(repoName(""), "space");
  for (const u of ["git@h:a/b c.git", "https://h/a/b?x=1", "C:\\repos\\team space"]) assert.match(repoName(u), /^[\w.-]+$/, u);
});

test("sync facts: a sync that didn't go through says what happened", () => {
  assert.deepEqual(syncProblem({ reason: "conflict", conflicts: ["envs/a/index.html"] }), { title: "You and a teammate changed the same thing", retry: false, files: ["envs/a/index.html"] });
  assert.equal(syncProblem({ reason: "rejected" }).retry, true);
  assert.equal(syncProblem({ reason: "something new" }).title, "Sync didn't finish");
  assert.equal(syncProblem(null).files.length, 0);
  assert.equal(syncProblem({ reason: "dirty", conflicts: Array.from({ length: 40 }, (_, i) => `f${i}`) }).files.length, 12);
});
