// Asking dekit what runs, and going to its console. The decisions are in core/dekit.js.

import { exec, home, panes, spaces, terminals, run } from "herdr";
import { parseRunners, parseTasks, runnersBySpace, consoleTerminals, consolesOf, parsePs } from "./core/dekit.js";

/** The runners on this computer with their tasks: [{ root, binary, tasks }] (tasks null
 *  when one didn't answer), or null when dekit isn't there or fails. Both commands only
 *  look: neither starts a runner. */
export async function loadDekit() {
  try {
    const r = await exec("dekit", ["runner", "list", "--json"]);
    if (r.code !== 0) return null;
    return await Promise.all(parseRunners(r.stdout).map(async (runner) => {
      const ls = await exec(runner.binary, ["-C", runner.root, "ls", "--json"]).catch(() => null);
      return { ...runner, tasks: ls?.code === 0 ? parseTasks(ls.stdout) : null };
    }));
  } catch {
    return null;
  }
}

// Every process, to find a console behind another program (`mise run dev`, portless); null
// on Windows, where listing them is slow, or when it fails.
async function processes() {
  if (!home().startsWith("/")) return null;
  const r = await exec("ps", ["-eo", "pid=,ppid=,args="]).catch(() => null);
  return r?.code === 0 ? parsePs(r.stdout) : null;
}

/** The addresses of the terminals showing a dekit console. */
export const loadConsoles = async () => consoleTerminals(terminals(), await processes());

/** Shows a runner's console: the pane it's open in, else a new tab attached to it. Both
 *  prefer a space with a terminal in the project, the shown one first. */
export async function openConsole(runner, runners) {
  const ps = panes(), all = spaces(), by = runnersBySpace(all, ps, runners);
  const own = all.filter((s) => by[s.id]?.includes(runner)).sort((a, b) => Number(b.active) - Number(a.active));
  const rank = new Map(own.flatMap((s, i) => (s.tabs ?? []).map((t) => [t.id, i])));
  const shown = (procs) => {
    const consoles = new Set(consolesOf(runner.root, terminals(), runners, procs));
    return ps.filter((p) => consoles.has(p.terminal))
      .sort((a, b) => (rank.get(a.tab) ?? Infinity) - (rank.get(b.tab) ?? Infinity) || 0)[0];
  };
  const pane = shown(null) ?? shown(await processes());
  if (pane) return run("pane.focus", { pane: pane.pane });
  // --no-start: a runner that stopped meanwhile isn't started by a click.
  run("tab.new", { ...(own[0] ? { space: own[0].id } : {}), folder: runner.root, argv: [runner.binary, "-C", runner.root, "attach", "--no-start"] });
}
