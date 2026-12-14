// Who is at this computer. Comments, notes and the activity log are shared with the team through
// git, so they carry a real name instead of "You".
//
// The name is, in order: the one saved in ~/.atelier/me.json (or $ATELIER_HOME/me.json), the one
// git has for the space's folder (git config user.name), and otherwise "You". It stays on this
// computer and in the records the person writes; nothing else is sent anywhere.

import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { StoreError } from "./store.js";
import { gitUserName } from "./sync.js";

const KEEP_MS = 30_000; // how long an answer is reused: every request asks, so it has to be cheap

export const meFile = () => path.join(process.env.ATELIER_HOME || path.join(os.homedir(), ".atelier"), "me.json");

// Guard: a name is written into shared records and shown to the team: one short line, no control characters
export function cleanName(v) {
  const name = String(v ?? "").replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim();
  if (!name || [...name].length > 40) throw new StoreError("bad_name", "A name is 1 to 40 characters");
  return name;
}

async function savedName(file) {
  try {
    return cleanName(JSON.parse(await fsp.readFile(file, "utf8")).name);
  } catch {
    return null;
  }
}

// file: where the saved name lives. Answers { who, save, forget }: who(store) → { name, from }
// with from "saved" | "git" | "default"; save(name) writes me.json.
export function identity(file = meFile()) {
  let hit = null; // { home, at, me }
  const who = async (store) => {
    if (hit && hit.home === store.home && Date.now() - hit.at < KEEP_MS) return hit.me;
    const saved = await savedName(file);
    const fromGit = saved ? null : await gitUserName(store.home);
    // git's name is whatever someone typed into a config file: one line, cut to length
    const tidy = [...String(fromGit || "").replace(/[\u0000-\u001f\u007f]+/g, " ").trim()].slice(0, 40).join("").trim();
    const me = saved ? { name: saved, from: "saved" } : tidy ? { name: tidy, from: "git" } : { name: "You", from: "default" };
    hit = { home: store.home, at: Date.now(), me };
    return me;
  };
  const save = async (name) => {
    const clean = cleanName(name);
    await fsp.mkdir(path.dirname(file), { recursive: true });
    const tmp = `${file}.${process.pid}.tmp`;
    await fsp.writeFile(tmp, JSON.stringify({ name: clean }, null, 2) + "\n");
    await fsp.rename(tmp, file);
    hit = null;
    return { name: clean, from: "saved" };
  };
  return { who, save, forget: () => (hit = null) };
}
