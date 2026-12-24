// node --test
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  parseRunners, parseTasks, summary, worst, within, ownerOf, runnersBySpace, failedBySpace, projectName, initial, spaceOf, describe, isConsole, parsePs, consoleTerminals, consolesOf,
} from "../mods/tab-plus/core/dekit.js";
import { failureText } from "../mods/spaces-plus/core/logic.js";

const runner = (root) => ({ root, binary: "/bin/dekit" });
const tasks = (...list) => parseTasks(JSON.stringify({ tasks: list }));
const service = (path, state, more) => ({ id: 1, path, kind: "service", state, ...more });
const job = (path, state, more) => ({ id: 1, path, kind: "job", state, ...more });

test("parseRunners: running ones, by root", () => {
  const out = JSON.stringify([
    { root: "/p/b", binary: "/bin/dekit", running: true, kind: "project" },
    { root: "/p/stale", binary: "/bin/dekit", running: false },
    { root: "/p/a", running: true },
  ]);
  assert.deepEqual(parseRunners(out), [{ root: "/p/a", binary: "dekit" }, { root: "/p/b", binary: "/bin/dekit" }]);
  assert.deepEqual(parseRunners("[]"), []);
  assert.deepEqual(parseRunners("oops"), []);
});

test("parseTasks: what dekit 0.10.3 prints for each state", () => {
  assert.deepEqual(tasks(
    service("good", "ready"),
    service("slow", "running"),
    service("after", "idle"),
    service("crash", "exited", { exit_code: 3 }),
    service("clean", "exited", { exit_code: 0 }),
    service("loop", "backoff", { exit_code: 4 }),
    job("badjob", "exited", { exit_code: 5 }),
    job("okjob", "done", { exit_code: 0 }),
    job("build", "running"),
    service("late", "exited", { signal: 15, reason: "ready_timeout" }),
    service("never", "idle", { label: "Never run" }),
  ).map((t) => [t.name, t.state, t.tone]), [
    ["good", "ready", "up"],
    ["slow", "starting", "busy"],
    ["after", "idle", "off"],
    ["crash", "exited (code 3)", "failed"],
    ["clean", "exited", "off"],
    ["loop", "backoff (code 4)", "failed"],
    ["badjob", "exited (code 5)", "failed"],
    ["okjob", "done", "off"],
    ["build", "running", "busy"],
    ["late", "exited (not ready in time)", "failed"],
    ["Never run", "idle", "off"],
  ]);
  assert.equal(parseTasks("Error: Runner is not running."), null);
  assert.equal(parseTasks("{}"), null);
});

test("summary: failed first, then starting, then what's up", () => {
  const db = job("db", "done", { exit_code: 0 });
  assert.deepEqual(summary(tasks(db, service("api", "ready"), service("web", "ready"), service("legacy", "idle"))), { tone: "up", text: "api, web" });
  assert.deepEqual(summary(tasks(db, service("api", "running"), service("web", "ready"))), { tone: "busy", text: "api starting" });
  assert.deepEqual(summary(tasks(job("db", "running"), service("api", "idle"))), { tone: "busy", text: "db running" });
  assert.deepEqual(summary(tasks(job("db", "running"), service("api", "running"))), { tone: "busy", text: "db, api busy" });
  assert.deepEqual(summary(tasks(service("api", "exited", { exit_code: 1 }), service("web", "running"))), { tone: "failed", text: "api failed" });
  assert.deepEqual(summary(tasks(db, service("api", "idle"))), { tone: "off", text: "nothing running" });
  assert.deepEqual(summary(null), { tone: "off", text: "" });
});

test("within", () => {
  assert.ok(within("/p/app", "/p/app"));
  assert.ok(within("/p/app/src/", "/p/app"));
  assert.ok(!within("/p/app2", "/p/app"));
  assert.ok(!within("/P/app", "/p/app"));
  assert.ok(within("/p", "/"));
  assert.ok(within("c:\\Src\\App\\web", "C:/src/app"));
});

test("ownerOf: the nearest project", () => {
  const outer = runner("/p"), inner = runner("/p/web");
  assert.equal(ownerOf("/p/web/src", [outer, inner]), inner);
  assert.equal(ownerOf("/p/api", [outer, inner]), outer);
  assert.equal(ownerOf("/q", [outer, inner]), null);
  assert.equal(ownerOf(null, [outer]), null);
});

test("runnersBySpace: by where each terminal is now, on this computer", () => {
  const runners = [runner("/p/mono/shop"), runner("/p/blog")];
  const spaces = [
    { id: "s1", machine: null, tabs: [{ id: "a" }, { id: "b" }] },
    { id: "s2", machine: null, tabs: [{ id: "c" }] },
    { id: "s3", machine: "vps", tabs: [{ id: "vps/d" }] },
    { id: "s4", machine: null, tabs: [{ id: "e" }] },
  ];
  const panes = [
    { pane: "1", terminal: "t1", tab: "a", cwd: "/p/mono/shop/api" },
    { pane: "2", terminal: null, mod: "files", tab: "b" },
    { pane: "3", terminal: "t3", tab: "c", cwd: "/p/blog/api" },
    { pane: "4", terminal: "vps/t4", tab: "vps/d", cwd: "/p/blog" },
    { pane: "5", terminal: "t5", tab: "e", cwd: "/home" },
  ];
  assert.deepEqual(runnersBySpace(spaces, panes, runners), { s1: [runners[0]], s2: [runners[1]] });
  assert.deepEqual(runnersBySpace(spaces, panes, []), {});
});

test("worst", () => {
  const up = { tasks: tasks(service("api", "ready")) }, busy = { tasks: tasks(service("api", "running")) };
  const bad = { tasks: tasks(service("api", "exited", { exit_code: 1 })) };
  assert.equal(worst([up, bad, busy]), "failed");
  assert.equal(worst([up, busy]), "busy");
  assert.equal(worst([{ tasks: null }, up]), "up");
  assert.equal(worst([{ tasks: null }]), "off");
  assert.equal(worst([]), "off");
});

test("failedBySpace: only what failed, where a terminal is in the project", () => {
  const bad = { ...runner("/p/shop"), tasks: tasks(service("api", "ready"), service("worker", "exited", { exit_code: 3 })) };
  const fine = { ...runner("/p/blog"), tasks: tasks(service("web", "ready")) };
  const away = { ...runner("/p/away"), tasks: tasks(service("x", "backoff", { exit_code: 1 })) };
  const spaces = [{ id: "s1", machine: null, tabs: [{ id: "a" }, { id: "b" }] }, { id: "s2", machine: null, tabs: [{ id: "c" }] }];
  const panes = [{ terminal: "t1", tab: "a", cwd: "/p/shop" }, { terminal: "t2", tab: "b", cwd: "/p/blog" }, { terminal: "t3", tab: "c", cwd: "/p/blog" }];
  assert.deepEqual(failedBySpace(spaces, panes, [bad, fine, away]), { s1: [{ root: "/p/shop", text: "worker failed" }] });
  assert.deepEqual(failedBySpace(spaces, panes, [fine]), {});
});

test("spaces-plus failureText: a worktree doesn't show its checkout's", () => {
  const outer = { root: "/p", text: "api failed" }, own = { root: "/p/wt/x", text: "web failed" };
  assert.equal(failureText(undefined), null);
  assert.equal(failureText([]), null);
  assert.equal(failureText([outer, own]), "api failed · web failed");
  assert.equal(failureText([outer, own], "/p/wt/x"), "web failed");
  assert.equal(failureText([outer], "/p/wt/x"), null);
  assert.equal(failureText([{ root: "/p/wt/x2", text: "a failed" }], "/p/wt/x"), null);
  assert.equal(failureText([{ root: "C:\\P\\wt", text: "a failed" }], "c:/p/wt"), "a failed");
});

test("spaceOf: the first space with a terminal in the project", () => {
  const shop = runner("/p/shop"), blog = runner("/p/blog"), all = [shop, blog];
  const spaces = [{ id: "s1", tabs: [{ id: "a" }] }, { id: "s2", tabs: [{ id: "b" }] }, { id: "s3", tabs: [{ id: "c" }] }];
  const panes = [{ terminal: "t1", tab: "a", cwd: "/home" }, { terminal: "t2", tab: "b", cwd: "/p/shop/api" }, { terminal: "t3", tab: "c", cwd: "/p/shop" }];
  assert.equal(spaceOf(shop, spaces, panes, all), "s2");
  assert.equal(spaceOf(blog, spaces, panes, all), null);
});

test("initial", () => {
  assert.equal(initial("blog"), "B");
  assert.equal(initial(".config"), "C");
  assert.equal(initial("桃機"), "桃");
  assert.equal(initial("--"), "?");
});

test("projectName and describe", () => {
  assert.equal(projectName("/p/Blog/"), "Blog");
  assert.equal(projectName("C:\\src\\app"), "app");
  const r = { root: "/home/me/p/app", tasks: tasks(service("api", "ready"), service("web", "exited", { exit_code: 1 })) };
  assert.equal(describe(r, "/home/me"), "~/p/app: api ready, web exited (code 1)");
  assert.equal(describe({ root: "/srv/app", tasks: null }, "/home/me"), "/srv/app");
});

test("isConsole", () => {
  assert.ok(isConsole(["dekit"]));
  assert.ok(isConsole(["/opt/dekit/0.10.3/dekit", "-C", "/p/app"]));
  assert.ok(isConsole(["C:\\bin\\dekit.exe", "attach", "--no-start"]));
  assert.ok(!isConsole(["dekit", "runner", "run", "--dir", "/p/app", "--kind", "project"]));
  assert.ok(!isConsole(["dekit", "-C", "/p/app", "ls", "--json"]));
  assert.ok(!isConsole(["dekit", "attach", "web"]));
  assert.ok(!isConsole(["node", "cli.js", "run", "dekit"]));
  assert.ok(!isConsole(undefined));
});

test("consolesOf: in front, or behind another program", () => {
  const runners = [runner("/p/store"), runner("/p/blog")];
  const terminals = [
    { address: "t1", pid: 981, cwd: "/p/blog", foreground: { argv: ["/x/dekit"], cwd: "/p/blog" } },
    { address: "t2", pid: 963, cwd: "/p", foreground: { argv: ["mise", "run", "pdev"], cwd: "/p/store" } },
    { address: "t3", pid: 967, cwd: "/p/store", foreground: { argv: ["zsh"], cwd: "/p/store" } },
  ];
  const procs = parsePs([
    "    963     895 zsh",
    "    967     895 zsh",
    "1162754     963 mise run pdev",
    "1162807 1162754 node /x/portless/cli.js run --name api.store portless run --name store dekit",
    "1162837 1162807 dekit",
    "1162855     454 /x/dekit runner run --dir /p/store --kind project",
  ].join("\n"));
  assert.deepEqual(consolesOf("/p/blog", terminals, runners), ["t1"]);
  assert.deepEqual(consolesOf("/p/store", terminals, runners), []);
  assert.deepEqual(consolesOf("/p/store", terminals, runners, procs), ["t2"]);
  assert.deepEqual(consoleTerminals(terminals), ["t1"]);
  assert.deepEqual(consoleTerminals([...terminals, { address: "vps/t1", pid: 967, foreground: { argv: ["dekit"] } }], procs), ["t1", "t2"]);
});
