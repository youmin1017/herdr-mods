// Pure logic for finding and resuming Claude Code sessions: no `herdr` imports, so
// `node --test` can run it (test/logic.test.mjs). sessions.js does the I/O.
//
// tab-plus keeps a copy of this folder's logic.js and sessions.js (mods can't
// import each other's files); test/copies.test.mjs checks they're the same.

export const NAME_RE = /^[A-Za-z0-9_-]{1,32}$/;

export const SHELLS = new Set(["nu", "pwsh", "powershell", "bash", "zsh", "fish", "cmd", "sh", "dash", "ksh", "elvish", "xonsh"]);
// Flags kept when Claude starts again. Path-valued flags are left out: on Linux
// `ps` drops the quotes, so a path with spaces can't be told apart from two words.
const BOOL_FLAGS = new Set([
  "--dangerously-skip-permissions", "--allow-dangerously-skip-permissions", "--verbose",
  "--ide", "--chrome", "--no-chrome", "--strict-mcp-config",
]);
const VALUE_FLAGS = new Set(["--model", "--permission-mode", "--effort", "--agent", "--fallback-model"]);
const SAFE = /^[\w.:@+-]+$/;

export const sameEmail = (a, b) => Boolean(a && b && String(a).toLowerCase() === String(b).toLowerCase());

/** A path's last part without .exe, lowercased: "C:\\x\\pwsh.exe" -> "pwsh", "-zsh" -> "zsh". */
export function stem(p) {
  const base = String(p ?? "").split(/[\\/]/).pop() ?? "";
  return base.replace(/^-/, "").replace(/\.exe$/i, "").toLowerCase();
}

/** Splits a command line. Windows follows CommandLineToArgvW's quoting; elsewhere
 *  `ps` has already dropped quotes, so whitespace is all there is. */
export function tokenize(cmd, windows) {
  const s = String(cmd ?? "");
  if (!windows) return s.split(/\s+/).filter(Boolean);
  const out = [];
  let cur = "", has = false, quoted = false;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch === "\\") {
      let n = 0;
      while (s[i] === "\\") { n++; i++; }
      if (s[i] === '"') {
        cur += "\\".repeat(n >> 1);
        if (n & 1) cur += '"'; else quoted = !quoted;
        has = true;
      } else {
        cur += "\\".repeat(n);
        i--;
        has = true;
      }
    } else if (ch === '"') {
      if (quoted && s[i + 1] === '"') { cur += '"'; i++; } else quoted = !quoted;
      has = true;
    } else if (!quoted && /\s/.test(ch)) {
      if (has) { out.push(cur); cur = ""; has = false; }
    } else {
      cur += ch;
      has = true;
    }
  }
  if (has) out.push(cur);
  return out;
}

/** The flags of a Claude command line worth keeping on restart. */
export function keptFlags(tokens) {
  const tok = tokens.slice(1);
  const keep = [];
  for (let i = 0; i < tok.length; i++) {
    const a = tok[i];
    const eq = a.indexOf("=");
    if (BOOL_FLAGS.has(a)) keep.push(a);
    else if (eq > 0 && VALUE_FLAGS.has(a.slice(0, eq))) { if (SAFE.test(a.slice(eq + 1))) keep.push(a); }
    else if (VALUE_FLAGS.has(a) && i + 1 < tok.length) { const v = tok[++i]; if (SAFE.test(v)) keep.push(a, v); }
  }
  return keep;
}

/** `ps -eo pid=,ppid=,args=` -> [{pid, ppid, name, cmd}]. */
export function parsePs(stdout) {
  const out = [];
  for (const line of String(stdout ?? "").split("\n")) {
    const m = /^\s*(\d+)\s+(\d+)\s+(.*)$/.exec(line);
    if (!m) continue;
    const cmd = m[3].trim();
    out.push({ pid: Number(m[1]), ppid: Number(m[2]), name: stem(cmd.split(/\s+/)[0]), cmd });
  }
  return out;
}

/** PowerShell's Win32_Process list as JSON (one object or an array) -> [{pid, ppid, name, cmd}]. */
export function parseWinProcs(stdout) {
  const text = String(stdout ?? "").trim();
  if (!text) return [];
  const raw = JSON.parse(text);
  return (Array.isArray(raw) ? raw : [raw]).map((p) => ({
    pid: Number(p.ProcessId), ppid: Number(p.ParentProcessId), name: stem(p.Name), cmd: p.CommandLine ?? "",
  }));
}

export const isClaude = (p) => p?.name === "claude";

/** The herdr terminal a process runs under: its parent chain (up to 10 steps) reaches the terminal's pid. */
export function terminalOf(procs, pid, terms) {
  const byPid = new Map(procs.map((p) => [p.pid, p]));
  const byTermPid = new Map(terms.map((t) => [t.pid, t]));
  let cur = byPid.get(pid)?.ppid;
  for (let i = 0; i < 10 && cur != null; i++) {
    if (byTermPid.has(cur)) return byTermPid.get(cur);
    cur = byPid.get(cur)?.ppid;
  }
  return null;
}

/** One running Claude: its process, its sessions/<pid>.json, its terminal, and the
 *  account it's pinned to (the account folder that file was in), or null. */
export function claudeRecord(proc, session, term, windows, account = null) {
  if (!session || session.kind !== "interactive" || !session.sessionId || !term) return null;
  return {
    terminal: term.address,
    pid: proc.pid,
    session: session.sessionId,
    cwd: session.cwd ?? term.cwd ?? null,
    title: session.name ?? null,
    shell: stem(term.argv?.[0]),
    space: term.labels?.["herdr.space"] ?? null,
    flags: keptFlags(tokenize(proc.cmd, windows)),
    account,
  };
}

// ---- pinned accounts ---------------------------------------------------------
// A Claude pinned to a saved account runs with CLAUDE_CONFIG_DIR set to that
// account's folder: its own login, .claude.json and sessions/, and links to
// ~/.claude for everything else.

/** The folder a pinned account's Claudes run in. */
export const accountDir = (home, name) => `${home}/.ai-accounts/claude/${name}/config`;

/** The account a command line pins Claude to (CLAUDE_CONFIG_DIR set to an account
 *  folder), or null. */
export function accountOf(cmd) {
  const m = /CLAUDE_CONFIG_DIR[^;]*?[\\/]\.ai-accounts[\\/]claude[\\/]([A-Za-z0-9_-]{1,32})[\\/]config(?![\\/\w])/.exec(String(cmd ?? ""));
  return m ? m[1] : null;
}

// Not linked from ~/.claude into an account folder: its own login and config, its
// running sessions (how a Claude's account is told), its config backups, and what
// an organization sets (managed settings, policy limits).
const OWN = /^(\.credentials\.json|\.claude\.json|sessions|backups|remote-settings\.json.*|policy-limits\.json.*)$/;

/** Which of ~/.claude's entries an account folder links to. */
export const linkedEntries = (names) => names.map((n) => n.trim()).filter((n) => n && n !== "." && n !== ".." && !OWN.test(n));

// Copied from ~/.claude.json when an account folder is made, so its Claude skips
// onboarding and has the same MCP servers and project trust. The rest (feature
// flags, usage caches) belongs to the account.
const SEED_KEYS = ["hasCompletedOnboarding", "lastOnboardingVersion", "theme", "editorMode", "mcpServers", "projects", "githubRepoPaths"];

export const seedConfig = (config) => Object.fromEntries(SEED_KEYS.filter((k) => config?.[k] !== undefined).map((k) => [k, config[k]]));

const psQuote = (s) => `'${String(s).replace(/'/g, "''")}'`;

/** A new tab's argv running `argv` with CLAUDE_CONFIG_DIR set to `dir` (none: as is). */
export function accountArgv(argv, dir, windows) {
  if (!dir) return argv;
  return windows
    ? ["powershell.exe", "-NoProfile", "-Command", `$env:CLAUDE_CONFIG_DIR = ${psQuote(dir)}; ${argv.join(" ")}`]
    : ["env", `CLAUDE_CONFIG_DIR=${dir}`, ...argv];
}

/** The line typed into `shell` to run `argv` with CLAUDE_CONFIG_DIR set to `dir`,
 *  without leaving it set in that shell. */
export function accountLine(argv, dir, shell) {
  const cmd = argv.join(" ");
  if (!dir) return cmd;
  if (shell === "pwsh" || shell === "powershell") return `$env:CLAUDE_CONFIG_DIR = ${psQuote(dir)}; ${cmd}; Remove-Item Env:CLAUDE_CONFIG_DIR`;
  if (shell === "cmd") return `set "CLAUDE_CONFIG_DIR=${dir}" && ${cmd} & set "CLAUDE_CONFIG_DIR="`;
  if (shell === "nu") return `with-env { CLAUDE_CONFIG_DIR: ${JSON.stringify(dir)} } { ${cmd} }`;
  return `env CLAUDE_CONFIG_DIR='${dir.replace(/'/g, "'\\''")}' ${cmd}`;
}

export function sameDir(a, b) {
  const norm = (p) => String(p ?? "").replace(/\\/g, "/").replace(/\/+$/, "").toLowerCase();
  return norm(a) === norm(b);
}

/** A folder for a tab label: its last part, "~" at home, null without one. */
export function folderLabel(cwd, home) {
  if (!cwd) return null;
  if (home && sameDir(cwd, home)) return "~";
  const parts = String(cwd).replace(/\\/g, "/").split("/").filter(Boolean);
  return parts.at(-1) ?? String(cwd);
}

/** Whether the Claude `here` (findClaudes' record for the focused terminal, or null)
 *  can move to account `name`: it isn't on it already, pinned there or following the
 *  live login's profile `liveName`. Moving pins it to `name`. */
export function canMoveTo(here, name, liveName) {
  if (!here) return false;
  return name !== (here.account ?? liveName ?? null);
}

// The right-click menu of a Claude tab (claude-account's tabmenu.js): the menu card,
// and beside it the "Claude account" flyout, its first row level with that item.
// tab-plus opens the popup at tabMenuSize, since a popup's size is fixed when it opens.
export const TAB_MENU = { row: 31, pad: 5, sep: 9, menuW: 200, subW: 220, gap: 4, claudeAt: 2, items: 4 };

/** The popup's size for `count` saved accounts, the tab's Claude `pinned` or not
 *  (then the flyout also has "Follow chip"). */
export function tabMenuSize(count, pinned) {
  const m = TAB_MENU;
  const menu = 2 * m.pad + m.items * m.row + m.sep;
  const sub = m.claudeAt * m.row + 2 * m.pad + Math.max(1, count) * m.row + (pinned ? m.sep + m.row : 0);
  return { width: m.menuW + m.gap + m.subW, height: Math.max(menu, sub) };
}

/** `claude <kept flags> --resume <session>`. */
export const resumeArgv = (c) => ["claude", ...(c.flags ?? []), "--resume", c.session];

/** Whether to type the resume into the terminal's shell (else open a tab): it's a
 *  shell, in the session's folder, without a Claude running in it. */
export function typeIntoShell(c, t, running) {
  if (!t) return false;
  const shell = SHELLS.has(stem(t.argv?.[0]));
  const busy = running.some((r) => r.terminal === c.terminal);
  return shell && !busy && sameDir(t.cwd, c.cwd);
}

/** What to do with the last snapshot now. herdr-core gives a lost kept terminal back as a
 *  shell at the same address without running its program again; a later core start than
 *  the snapshot's means its Claudes died with it.
 *  - A lost session waits for its terminal (`pending`, up to 2 minutes after the core starts).
 *  - With `ask`, ready ones go to `asking` instead of `resume`, and stay there until settled.
 *  - One running again, or whose terminal is gone, is dropped.
 *  Returns {resume, pending, asking, snapshot}. */
export function planKeep({ old, running, live, core, now, ask }) {
  const restarted = old != null && Math.abs((old.core ?? core) - core) > 10000;
  const asked = old?.ask ?? [];
  const askedIds = new Set(asked.map((c) => c.session));
  const earlier = [...(old?.pending ?? []), ...asked, ...(restarted ? old?.sessions ?? [] : [])];
  const runningIds = new Set(running.map((c) => c.session));
  const liveSet = new Set(live);
  const seen = new Set();
  const resume = [], pending = [], asking = [];
  for (const c of earlier) {
    if (runningIds.has(c.session) || seen.has(c.terminal)) continue;
    seen.add(c.terminal);
    // One already waiting on the person may have lost its terminal by now: a tab then.
    if (!liveSet.has(c.terminal) && !askedIds.has(c.session)) {
      if (now - core < 120000) pending.push(c);
      continue;
    }
    (ask ? asking : resume).push(c);
  }
  return { resume, pending, asking, snapshot: { core, at: now, sessions: running, pending, ask: asking } };
}

/** Settles what `planKeep` asked about: the asked sessions in `chosen` that aren't
 *  running again (to resume), and the snapshot with `ask` emptied (the rest forgotten). */
export function settle(old, chosen, running) {
  const ids = new Set(chosen);
  const runningIds = new Set(running.map((c) => c.session));
  const picked = (old?.ask ?? []).filter((c) => ids.has(c.session) && !runningIds.has(c.session));
  return { picked, snapshot: { ...(old ?? {}), ask: [] } };
}

/** JSON as the file had it: compact if it was on one line, else indented by 2. */
export function formatLike(before, value) {
  const compact = typeof before === "string" && before.trim() !== "" && !before.includes("\n");
  return compact ? JSON.stringify(value) : JSON.stringify(value, null, 2);
}

const LIMIT_LABELS = { session: "5-hour", weekly_all: "Weekly", weekly_opus: "Weekly Opus", weekly_sonnet: "Weekly Sonnet" };
// Older usage responses have no `limits` list, only these.
const OLD_LIMITS = [["five_hour", "5-hour"], ["seven_day", "Weekly"], ["seven_day_opus", "Weekly Opus"], ["seven_day_sonnet", "Weekly Sonnet"]];

/** A usage limit's name. A `weekly_scoped` one covers a single model (or surface),
 *  which only its `scope` names: { model: { display_name: "Fable" } } is "Weekly Fable". */
export function limitLabel(l) {
  if (LIMIT_LABELS[l.kind]) return LIMIT_LABELS[l.kind];
  const of = l.scope?.model ?? l.scope?.surface;
  const name = typeof of === "string" ? of : of?.display_name;
  if (!name) return l.kind;
  return l.group === "weekly" || l.kind === "weekly_scoped" ? `Weekly ${name}` : name;
}

/** The usage endpoint's response as [{ label, percent, resets }]. */
export function usageLimits(j) {
  return Array.isArray(j?.limits) && j.limits.length
    ? j.limits.map((l) => ({ label: limitLabel(l), percent: Number(l.percent ?? 0), resets: l.resets_at ?? null }))
    : OLD_LIMITS.filter(([k]) => j?.[k]).map(([k, label]) => ({ label, percent: Number(j[k].utilization ?? 0), resets: j[k].resets_at ?? null }));
}
