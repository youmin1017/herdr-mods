// Pure decisions for the tab bar's Services button: no `herdr` imports, unit-tested
// with node. dekit (a dev process manager) runs one background "runner"
// per project; `dekit runner list` names them all, whatever started them, so a dekit
// behind `mise run`, portless or a detached `dekit up` is found too, which the
// program in front of a pane wouldn't tell.

const json = (text) => { try { return JSON.parse(text); } catch { return null; } };

/** `dekit runner list --json`: the running ones as [{ root, binary }], by root. */
export function parseRunners(stdout) {
  const list = json(stdout);
  return (Array.isArray(list) ? list : [])
    .filter((r) => r?.running && r.root)
    .map((r) => ({ root: r.root, binary: r.binary || "dekit" }))
    .sort((a, b) => (a.root < b.root ? -1 : a.root > b.root ? 1 : 0));
}

// How a task's last run went wrong. A stop someone asked for leaves it `idle`.
const failed = (t) => t.state === "backoff" || t.reason === "ready_timeout"
  || ((t.state === "exited" || t.state === "done") && (Boolean(t.exit_code) || t.signal != null));

// "up", "busy", "failed" or "off" (never started, stopped, or finished fine). A
// service is `running` until its ready check passes; a job is while it works.
function toneOf(t) {
  if (failed(t)) return "failed";
  if (t.state === "ready") return "up";
  return ["idle", "done", "exited"].includes(t.state) ? "off" : "busy";
}

/** `dekit ls --json`: [{ name, state, tone }] in dekit's order, or null when it isn't that. */
export function parseTasks(stdout) {
  const tasks = json(stdout)?.tasks;
  if (!Array.isArray(tasks)) return null;
  return tasks.map((t) => ({ name: t.label || t.path, state: stateText(t), tone: toneOf(t) }));
}

// As `dekit ls` words it: "ready", "exited (code 3)", "exited (not ready in time)";
// but a service that isn't ready yet is "starting", as dekit's docs call it.
function stateText(t) {
  if (t.state === "running" && t.kind !== "job") return "starting";
  const why = t.reason === "ready_timeout" ? "not ready in time"
    : t.reason === "kill_timeout" ? "stop timed out"
    : t.signal != null ? `signal ${t.signal}`
    : t.exit_code ? `code ${t.exit_code}` : null;
  return why ? `${t.state} (${why})` : t.state;
}

/** A runner in one line: { tone, text }. What failed goes first, then what's still
 *  starting (or a job at work), else the names of what's up. */
export function summary(tasks) {
  const of = (tone) => (tasks ?? []).filter((t) => t.tone === tone);
  const names = (list) => list.map((t) => t.name).join(", ");
  const bad = of("failed"), busy = of("busy"), up = of("up");
  if (bad.length) return { tone: "failed", text: `${names(bad)} failed` };
  if (busy.length) {
    const states = new Set(busy.map((t) => t.state));
    return { tone: "busy", text: `${names(busy)} ${states.size === 1 ? [...states][0] : "busy"}` };
  }
  if (up.length) return { tone: "up", text: names(up) };
  return { tone: "off", text: tasks ? "nothing running" : "" };
}

// Windows paths compare without case and with either slash.
function norm(path) {
  const p = String(path ?? "").replace(/\\/g, "/").replace(/\/+$/, "") || "/";
  return /^[A-Za-z]:|^\/\//.test(p) ? p.toLowerCase() : p;
}

export function within(dir, root) {
  const d = norm(dir), r = norm(root);
  return d === r || d.startsWith(r === "/" ? r : `${r}/`);
}

/** The runner whose project `dir` is in: the nearest root at or above it. */
export function ownerOf(dir, runners) {
  if (!dir) return null;
  return runners
    .filter((r) => within(dir, r.root))
    .reduce((best, r) => (!best || norm(r.root).length > norm(best.root).length ? r : best), null);
}

/** Each space's runners: { <space id>: [runner] }, those with a terminal of the space in
 *  their project now. `spaces`: [{ id, machine, tabs }]. dekit is only asked on
 *  this computer, so another machine's spaces have none. */
export function runnersBySpace(spaces, panes, runners) {
  const out = {};
  if (!runners.length) return out;
  for (const s of spaces) {
    if (s.machine) continue;
    const tabs = new Set((s.tabs ?? []).map((t) => t.id));
    const mine = new Set(panes.filter((p) => p.terminal && tabs.has(p.tab)).map((p) => ownerOf(p.cwd, runners)));
    const found = runners.filter((r) => mine.has(r));
    if (found.length) out[s.id] = found;
  }
  return out;
}

/** What failed where, for the Spaces list: { <space id>: [{ root, text }] }. */
export function failedBySpace(spaces, panes, runners) {
  const bad = new Map(runners.map((r) => [r, summary(r.tasks)]).filter(([, s]) => s.tone === "failed"));
  if (!bad.size) return {};
  return Object.fromEntries(Object.entries(runnersBySpace(spaces, panes, runners))
    .map(([id, own]) => [id, own.filter((r) => bad.has(r)).map((r) => ({ root: r.root, text: bad.get(r).text }))])
    .filter(([, own]) => own.length));
}

/** All runners in one word, the worst: "failed", then "busy", "up", "off". */
export function worst(runners) {
  const tones = runners.map((r) => summary(r.tasks).tone);
  return ["failed", "busy", "up"].find((t) => tones.includes(t)) ?? "off";
}

/** A project's name: its folder's. */
export const projectName = (root) => String(root).replace(/\\/g, "/").replace(/\/+$/, "").split("/").pop() || String(root);

/** The letter on a project's avatar: its name's first letter or digit. */
export const initial = (name) => ([...name].find((c) => /[\p{L}\p{N}]/u.test(c)) ?? "?").toUpperCase();

/** The id of the first space a runner belongs to, or null: its avatar has that one's color. */
export function spaceOf(runner, spaces, panes, runners) {
  const by = runnersBySpace(spaces, panes, runners);
  return spaces.find((s) => by[s.id]?.includes(runner))?.id ?? null;
}

/** The row's tooltip: the project's folder and every task's state. */
export function describe(runner, home) {
  const under = home && within(runner.root, home);
  const root = under ? `~${String(runner.root).slice(String(home).replace(/[\\/]+$/, "").length)}` : runner.root;
  const tasks = (runner.tasks ?? []).map((t) => `${t.name} ${t.state}`).join(", ");
  return tasks ? `${root}: ${tasks}` : root;
}

const stem = (path) => String(path ?? "").split(/[\\/]/).pop().replace(/\.exe$/i, "").toLowerCase();

/** Whether a command line is dekit's console: `dekit` alone or `dekit attach`, not a
 *  task's own screen, the runner itself or a one-off `dekit ls`. */
export function isConsole(argv) {
  if (stem(argv?.[0]) !== "dekit") return false;
  const words = [];
  for (let i = 1; i < argv.length; i++) {
    if (argv[i] === "-C" || argv[i] === "--chdir") i++;
    else if (!argv[i].startsWith("-")) words.push(argv[i]);
  }
  return !words.length || (words.length === 1 && words[0] === "attach");
}

/** `ps -eo pid=,ppid=,args=`: Map of pid -> { ppid, argv }. */
export function parsePs(stdout) {
  const procs = new Map();
  for (const line of String(stdout ?? "").split("\n")) {
    const m = line.match(/^\s*(\d+)\s+(\d+)\s+(.*)$/);
    if (m) procs.set(Number(m[1]), { ppid: Number(m[2]), argv: m[3].trim().split(/\s+/) });
  }
  return procs;
}

/** The addresses of this computer's terminals showing a dekit console: it's their front
 *  program, or (with `procs`) runs somewhere under their shell. */
export function consoleTerminals(terminals, procs = null) {
  const local = terminals.filter((t) => !String(t.address).includes("/"));
  const pids = new Map(local.filter((t) => t.pid).map((t) => [t.pid, t.address]));
  const found = new Set(local.filter((t) => isConsole(t.foreground?.argv)).map((t) => t.address));
  for (const [pid, p] of procs ?? []) {
    if (!isConsole(p.argv)) continue;
    const seen = new Set();
    for (let at = pid; at && !seen.has(at); at = procs.get(at)?.ppid) {
      seen.add(at);
      if (pids.has(at)) { found.add(pids.get(at)); break; }
    }
  }
  return local.map((t) => t.address).filter((a) => found.has(a));
}

/** Those showing `root`'s. A terminal is where its front program is; its own `cwd` can be
 *  a folder its shell has left. */
export function consolesOf(root, terminals, runners, procs = null) {
  const here = new Set(terminals.filter((t) => ownerOf(t.foreground?.cwd ?? t.cwd, runners)?.root === root).map((t) => t.address));
  return consoleTerminals(terminals, procs).filter((a) => here.has(a));
}
