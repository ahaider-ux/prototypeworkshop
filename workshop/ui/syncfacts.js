// What a space's git status means to a person, in the words the app uses. Pure: no DOM, no
// imports, tested in Node (test/syncfacts.test.js). The status object is GET /api/sync's.
//
// A space is a folder in a git repository the team shares. Sync saves this computer's changes,
// picks up the team's and sends this computer's. Nothing here reaches the network: "from the team"
// is as of the last time git fetched, and says so.

const n = (count, one, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;

// state: where the space stands, one word the UI switches on
//   unknown  not asked yet            nogit    git isn't installed
//   off      the folder isn't a repository yet
//   blocked  a merge is open in the repository: sync waits until it's finished
//   local    a repository with no remote: sync saves on this computer only
//   clean | send | get | both        with a remote: nothing to do, changes to send, to pick up, both
export function syncFacts(st) {
  if (!st) return { state: "unknown", count: 0, tip: "Sync with the team", here: "", team: "" };
  if (!st.git) return { state: "nogit", count: 0, tip: "Git isn't installed on this computer", here: "", team: "" };
  if (!st.repo) return { state: "off", count: 0, tip: "This space is on this computer only", here: "", team: "" };
  const changed = Math.max(0, Number(st.changed) || 0);
  const ahead = Math.max(0, Number(st.ahead) || 0);
  const behind = st.remote ? Math.max(0, Number(st.behind) || 0) : 0;
  // on this computer: files that differ from the last save, and saves that were never sent
  const here = [changed ? `${n(changed, "file")} changed` : "", ahead && st.remote ? `${n(ahead, "saved change")} not sent` : ""].filter(Boolean).join(" · ") || "Nothing new";
  const team = !st.remote ? "" : behind ? `${n(behind, "update")} to pick up` : "Nothing new";
  const send = changed + (st.remote ? ahead : 0);
  const count = send + behind;
  if (st.conflicted) return { state: "blocked", count, tip: "A merge is open in this repository", here, team };
  if (!st.remote) return { state: "local", count: changed, tip: changed ? `${n(changed, "file")} changed · no remote yet` : "Saved on this computer · no remote yet", here, team };
  const state = send && behind ? "both" : send ? "send" : behind ? "get" : "clean";
  const tip = state === "clean" ? "Up to date with the team" : [send ? `${n(send, "change")} to send` : "", behind ? `${n(behind, "update")} to pick up` : ""].filter(Boolean).join(" · ");
  return { state, count, tip, here, team };
}

// the count on the header's button: nothing at zero, capped so the button keeps its width
export const syncCount = (count) => (count > 99 ? "99+" : count > 0 ? String(count) : "");

// A folder name for a clone, from the repository's address: the last part, without ".git".
// Only letters, digits, dots, dashes and underscores survive, so it is safe as one path segment.
export function repoName(url) {
  const last = String(url || "").trim().replace(/[\\/]+$/, "").split(/[\\/:]/).pop() || "";
  const name = last.replace(/\.git$/i, "").replace(/[^\w.-]+/g, "-").replace(/^[-.]+|[-.]+$/g, "");
  return name || "space";
}

// What a sync that didn't go through asks of the person: a title for the notice, and whether
// trying again is the next step (a conflict or an outside change needs something done first).
export function syncProblem(r) {
  const titles = {
    conflict: "You and a teammate changed the same thing",
    dirty: "Other files in this folder have unsaved changes",
    unrelated: "This space and the remote don't share a history",
    auth: "Git isn't signed in on this computer",
    offline: "Couldn't reach the remote",
    not_found: "The remote wasn't found",
    remote: "The remote refused",
    rejected: "A teammate synced at the same moment",
    merge: "Git couldn't combine the changes",
  };
  const reason = r?.reason || "";
  return { title: titles[reason] || "Sync didn't finish", retry: reason === "rejected" || reason === "offline", files: Array.isArray(r?.conflicts) ? r.conflicts.slice(0, 12) : [] };
}
