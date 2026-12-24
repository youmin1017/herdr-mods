// node --test
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  stem, tokenize, keptFlags, parsePs, parseWinProcs, isClaude, terminalOf, claudeRecord,
  typeIntoShell, resumeArgv, planKeep, settle, formatLike, sameDir, folderLabel,
  accountDir, accountOf, linkedEntries, seedConfig, accountArgv, accountLine, canMoveTo, tabMenuSize,
  limitLabel, usageLimits,
} from "../mods/claude-account/core/logic.js";

test("stem", () => {
  assert.equal(stem("C:\\Program Files\\PowerShell\\7\\pwsh.exe"), "pwsh");
  assert.equal(stem("/run/current-system/sw/bin/zsh"), "zsh");
  assert.equal(stem("-zsh"), "zsh");
  assert.equal(stem("claude.EXE"), "claude");
  assert.equal(stem(undefined), "");
});

test("tokenize: Windows quoting", () => {
  assert.deepEqual(tokenize('"C:\\Users\\me\\.local\\bin\\claude.exe" --resume 6711f78c', true),
    ["C:\\Users\\me\\.local\\bin\\claude.exe", "--resume", "6711f78c"]);
  assert.deepEqual(tokenize('"C:\\x\\claude.exe"  "--chrome-native-host"', true), ["C:\\x\\claude.exe", "--chrome-native-host"]);
  assert.deepEqual(tokenize('a "b c" d\\"e "f\\\\" ""', true), ["a", "b c", 'd"e', "f\\", ""]);
  assert.deepEqual(tokenize("claude  --model haiku", false), ["claude", "--model", "haiku"]);
});

test("keptFlags", () => {
  const t = tokenize('claude --model haiku --dangerously-skip-permissions --resume x --effort=high --agent "a b" --mcp-config c.json --verbose', true);
  assert.deepEqual(keptFlags(t), ["--model", "haiku", "--dangerously-skip-permissions", "--effort=high", "--verbose"]);
  assert.deepEqual(keptFlags(["claude"]), []);
  assert.deepEqual(keptFlags(["claude", "--model"]), []);
});

test("parsePs: names come from argv[0], so NixOS's .claude-wrapped is claude", () => {
  const ps = parsePs([
    "    422     421 -zsh",
    "  12682   10157 zsh -i",
    "  13035   12682 /etc/profiles/per-user/me/bin/claude --model haiku",
    "garbage",
    "",
  ].join("\n"));
  assert.deepEqual(ps.map((p) => [p.pid, p.ppid, p.name]), [[422, 421, "zsh"], [12682, 10157, "zsh"], [13035, 12682, "claude"]]);
  assert.equal(ps[2].cmd, "/etc/profiles/per-user/me/bin/claude --model haiku");
  assert.deepEqual(ps.filter(isClaude).map((p) => p.pid), [13035]);
});

test("parseWinProcs: one object or a list", () => {
  const one = parseWinProcs('{"ProcessId":5,"ParentProcessId":4,"Name":"claude.exe","CommandLine":"x"}');
  assert.deepEqual(one, [{ pid: 5, ppid: 4, name: "claude", cmd: "x" }]);
  const many = parseWinProcs('[{"ProcessId":1,"ParentProcessId":0,"Name":"System","CommandLine":null},{"ProcessId":2,"ParentProcessId":1,"Name":"pwsh.exe","CommandLine":"pwsh"}]\r\n');
  assert.deepEqual(many.map((p) => [p.pid, p.name, p.cmd]), [[1, "system", ""], [2, "pwsh", "pwsh"]]);
  assert.deepEqual(parseWinProcs(""), []);
});

const procs = [
  { pid: 100, ppid: 1, name: "herdr-core", cmd: "" },
  { pid: 200, ppid: 100, name: "zsh", cmd: "zsh -i" }, // terminal t2
  { pid: 300, ppid: 200, name: "node", cmd: "" },
  { pid: 400, ppid: 300, name: "claude", cmd: "claude --model opus" },
  { pid: 500, ppid: 1, name: "claude", cmd: "claude" }, // outside herdr
];
const terms = [{ address: "t2", pid: 200, argv: ["/bin/sh", "-c", "x"], cwd: "/home/u/p", labels: { "herdr.space": "sp1" } }];

test("terminalOf walks up the parent chain", () => {
  assert.equal(terminalOf(procs, 400, terms)?.address, "t2");
  assert.equal(terminalOf(procs, 500, terms), null);
});

test("claudeRecord", () => {
  const s = { kind: "interactive", sessionId: "abc", cwd: "/home/u/p", name: "fix-bug" };
  assert.deepEqual(claudeRecord(procs[3], s, terms[0], false), {
    terminal: "t2", pid: 400, session: "abc", cwd: "/home/u/p", title: "fix-bug", shell: "sh", space: "sp1", flags: ["--model", "opus"], account: null,
  });
  assert.equal(claudeRecord(procs[3], s, terms[0], false, "work").account, "work");
  assert.equal(claudeRecord(procs[3], { ...s, kind: "sdk" }, terms[0], false), null);
  assert.equal(claudeRecord(procs[3], null, terms[0], false), null);
  assert.equal(claudeRecord(procs[3], s, null, false), null);
});

test("typeIntoShell and resumeArgv", () => {
  const c = { terminal: "t2", session: "abc", cwd: "C:\\p\\", flags: ["--model", "opus"] };
  assert.equal(typeIntoShell(c, { argv: ["C:\\x\\pwsh.exe"], cwd: "c:/P" }, []), true);
  assert.equal(typeIntoShell(c, { argv: ["claude"], cwd: "c:/P" }, []), false); // not a shell
  assert.equal(typeIntoShell(c, { argv: ["nu"], cwd: "c:/other" }, []), false); // elsewhere
  assert.equal(typeIntoShell(c, { argv: ["nu"], cwd: "c:/P" }, [{ terminal: "t2" }]), false); // busy
  assert.equal(typeIntoShell(c, null, []), false); // terminal gone
  assert.deepEqual(resumeArgv(c), ["claude", "--model", "opus", "--resume", "abc"]);
  assert.equal(sameDir("/a/b/", "/A/B"), true);
});

const A = { terminal: "t1", session: "a" }, B = { terminal: "t-gone", session: "b" }, C = { terminal: "t3", session: "c" };

test("planKeep: same core, nothing lost; snapshot updated", () => {
  const p = planKeep({ old: { core: 1000, sessions: [A] }, running: [A], live: ["t1"], core: 1000, now: 9e5, ask: false });
  assert.deepEqual([p.resume, p.pending, p.asking], [[], [], []]);
  assert.deepEqual(p.snapshot, { core: 1000, at: 9e5, sessions: [A], pending: [], ask: [] });
});

test("planKeep: core restarted -> resume the live ones, drop gone ones after 2 minutes", () => {
  const p = planKeep({ old: { core: 1000, sessions: [A, B] }, running: [], live: ["t1"], core: 500000, now: 900000, ask: false });
  assert.deepEqual(p.resume, [A]);
  assert.deepEqual(p.pending, []);
});

test("planKeep: terminal not back yet within 2 minutes -> pending, then resumed", () => {
  const p1 = planKeep({ old: { core: 1000, sessions: [A] }, running: [], live: [], core: 500000, now: 560000, ask: false });
  assert.deepEqual([p1.resume, p1.pending], [[], [A]]);
  const p2 = planKeep({ old: p1.snapshot, running: [], live: ["t1"], core: 500000, now: 590000, ask: false });
  assert.deepEqual(p2.resume, [A]);
});

test("planKeep: ask keeps asking until settled, even if the terminal goes", () => {
  const p1 = planKeep({ old: { core: 1000, sessions: [A, C] }, running: [], live: ["t1", "t3"], core: 500000, now: 900000, ask: true });
  assert.deepEqual([p1.resume, p1.asking], [[], [A, C]]);
  const p2 = planKeep({ old: p1.snapshot, running: [{ ...C, pid: 9 }], live: ["t3"], core: 500000, now: 930000, ask: true });
  assert.deepEqual(p2.asking, [A]); // C runs again; A's terminal is gone but it's still asked
  // Switched to Auto-resume meanwhile: the asked ones are resumed.
  const p3 = planKeep({ old: p2.snapshot, running: [], live: [], core: 500000, now: 960000, ask: false });
  assert.deepEqual(p3.resume, [A]);
});

test("settle resumes the chosen ones not running, forgets the rest", () => {
  const old = { core: 1, sessions: [], pending: [], ask: [A, C] };
  const s = settle(old, ["a", "c"], [{ ...C }]);
  assert.deepEqual(s.picked, [A]);
  assert.deepEqual(s.snapshot.ask, []);
  assert.deepEqual(settle(old, [], []).picked, []);
});

test("formatLike keeps compact or indented", () => {
  assert.equal(formatLike('{"a":1}', { a: 2 }), '{"a":2}');
  assert.equal(formatLike('{\n  "a": 1\n}', { a: 2 }), '{\n  "a": 2\n}');
  assert.equal(formatLike(null, { a: 2 }), '{\n  "a": 2\n}');
});

test("folderLabel", () => {
  assert.equal(folderLabel("/home/u/projects/app", "/home/u"), "app");
  assert.equal(folderLabel("/home/u/", "/home/u"), "~");
  assert.equal(folderLabel("C:\\Users\\u\\code\\x", "C:\\Users\\u"), "x");
  assert.equal(folderLabel("/", "/home/u"), "/");
  assert.equal(folderLabel(null, "/home/u"), null);
});

test("accountOf: the account a command line pins Claude to", () => {
  const dir = accountDir("/home/u", "work");
  assert.equal(dir, "/home/u/.ai-accounts/claude/work/config");
  assert.equal(accountOf(accountArgv(["claude"], dir, false).join(" ")), "work");
  assert.equal(accountOf(accountArgv(["claude"], accountDir("C:\\Users\\Jo Smith", "a_1"), true).join(" ")), "a_1");
  assert.equal(accountOf(accountLine(["claude", "--resume", "x"], dir, "nu")), "work");
  assert.equal(accountOf("nvim /home/u/.ai-accounts/claude/work/config/settings.json"), null); // no CLAUDE_CONFIG_DIR
  assert.equal(accountOf("env CLAUDE_CONFIG_DIR=/home/u/.ai-accounts/claude/work/config/x claude"), null); // deeper folder
  assert.equal(accountOf(undefined), null);
});

test("linkedEntries leaves out the account's own login, sessions and org settings", () => {
  assert.deepEqual(linkedEntries([
    "settings.json", ".credentials.json", "sessions", "projects", "backups", "remote-settings.json",
    "remote-settings.json.synced-at", "policy-limits.json.stamp.json", "plugins\r", "", ".", "..", ".claude.json",
  ]), ["settings.json", "projects", "plugins"]);
});

test("seedConfig keeps onboarding, MCP servers and projects, not the login or caches", () => {
  const c = { hasCompletedOnboarding: true, mcpServers: { a: {} }, projects: { "/p": {} }, oauthAccount: { emailAddress: "x" }, cachedFeatureFlags: {}, userID: "u" };
  assert.deepEqual(seedConfig(c), { hasCompletedOnboarding: true, mcpServers: { a: {} }, projects: { "/p": {} } });
  assert.deepEqual(seedConfig(null), {});
});

test("accountArgv and accountLine set CLAUDE_CONFIG_DIR per shell", () => {
  const argv = ["claude", "--resume", "abc"];
  assert.deepEqual(accountArgv(argv, null, false), argv);
  assert.deepEqual(accountArgv(argv, "/h/d", false), ["env", "CLAUDE_CONFIG_DIR=/h/d", "claude", "--resume", "abc"]);
  assert.deepEqual(accountArgv(argv, "C:/it's", true), ["powershell.exe", "-NoProfile", "-Command", "$env:CLAUDE_CONFIG_DIR = 'C:/it''s'; claude --resume abc"]);
  assert.equal(accountLine(argv, null, "zsh"), "claude --resume abc");
  assert.equal(accountLine(argv, "/h/it's", "zsh"), "env CLAUDE_CONFIG_DIR='/h/it'\\''s' claude --resume abc");
  assert.equal(accountLine(argv, "C:/d", "pwsh"), "$env:CLAUDE_CONFIG_DIR = 'C:/d'; claude --resume abc; Remove-Item Env:CLAUDE_CONFIG_DIR");
  assert.equal(accountLine(argv, "C:/d", "cmd"), 'set "CLAUDE_CONFIG_DIR=C:/d" && claude --resume abc & set "CLAUDE_CONFIG_DIR="');
  assert.equal(accountLine(argv, "/h/d", "nu"), 'with-env { CLAUDE_CONFIG_DIR: "/h/d" } { claude --resume abc }');
});

test("canMoveTo: any account but the one the focused Claude is on", () => {
  assert.equal(canMoveTo(null, "work", "work"), false);
  const following = { terminal: "t1", account: null };
  assert.equal(canMoveTo(following, "work", "work"), false);
  assert.equal(canMoveTo(following, "personal", "work"), true);
  assert.equal(canMoveTo(following, "work", null), true);
  const pinned = { terminal: "t1", account: "personal" };
  assert.equal(canMoveTo(pinned, "personal", "work"), false);
  assert.equal(canMoveTo(pinned, "work", "work"), true);
});

test("tabMenuSize: room for the menu and the flyout beside it", () => {
  // menu: 2*5 + 4*31 + 9 = 143; flyout: 2*31 + 2*5 + rows*31 (+ 9 + 31 pinned)
  assert.deepEqual(tabMenuSize(0, false), { width: 424, height: 143 });
  assert.deepEqual(tabMenuSize(2, false), { width: 424, height: 143 });
  assert.deepEqual(tabMenuSize(3, false), { width: 424, height: 165 });
  assert.deepEqual(tabMenuSize(2, true), { width: 424, height: 174 });
});

test("limitLabel: a scoped weekly limit is named by its model or surface", () => {
  const scoped = (scope) => limitLabel({ kind: "weekly_scoped", group: "weekly", scope });
  assert.equal(scoped({ model: { id: null, display_name: "Fable" }, surface: null }), "Weekly Fable");
  assert.equal(scoped({ model: null, surface: { display_name: "Cowork" } }), "Weekly Cowork");
  assert.equal(scoped({ model: null, surface: "Cowork" }), "Weekly Cowork");
  assert.equal(scoped(null), "weekly_scoped");
  assert.equal(limitLabel({ kind: "session", scope: null }), "5-hour");
  assert.equal(limitLabel({ kind: "something_new" }), "something_new");
});

test("usageLimits: the limits list, else the older fields", () => {
  const at = "2026-12-31T03:00:00+00:00";
  assert.deepEqual(usageLimits({
    five_hour: { utilization: 1 },
    limits: [
      { kind: "session", group: "session", percent: 0, resets_at: null, scope: null },
      { kind: "weekly_all", group: "weekly", percent: 11, resets_at: at, scope: null },
      { kind: "weekly_scoped", group: "weekly", percent: 22, resets_at: at, scope: { model: { id: null, display_name: "Fable" }, surface: null } },
    ],
  }), [
    { label: "5-hour", percent: 0, resets: null },
    { label: "Weekly", percent: 11, resets: at },
    { label: "Weekly Fable", percent: 22, resets: at },
  ]);
  assert.deepEqual(usageLimits({ five_hour: { utilization: 54, resets_at: at }, seven_day: null, limits: [] }),
    [{ label: "5-hour", percent: 54, resets: at }]);
  assert.deepEqual(usageLimits(null), []);
});
