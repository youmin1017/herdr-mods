# Claude account switcher

Herdr's default window with a Claude account chip at the right end of the tab bar,
just left of the window buttons. It names the account Claude Code is logged in as;
clicking it lists the saved accounts, and picking one switches Claude Code to it.
Running Claude sessions pick up the new account on their next request; restarting
them with `--resume` is optional. A tab can also be pinned to an account: its Claude
keeps that account whatever the chip switches to. A running Claude can be moved alone
to another account, in its own tab, on the same conversation. Plan usage shows on the chip, in
the menu and in a Usage panel beside the menu.

![Claude account switcher](preview.png)

## What you see

- The whole window is Herdr's `main` layout (spaces and agents sidebar, tab bar,
  panes as cards, status bar).
- Sidebar, Spaces: Herdr's list, plus a 6px `blocked` dot at the right end of a space whose
  dekit has a failed task (tooltip `dekit: worker failed`); on the rail 5px, at the number's
  top left.
- Sidebar, under Agents: an Editors list, chrome background, 1px border on top. A
  41px heading "Editors" (11.5px, medium, dim) with the count after it (11px, dim)
  when there are any. One 30px row per pane running an editor (8px side padding,
  8px radius, 9px gap): the program's icon (16px; Neovim, Emacs and nano use
  devicon v2.18.0's full-color `<name>-original.svg` (nano: `nano-plain.svg`, as the
  original's wordmark is unreadable at 16px), shipped in `mods/editors/icons/`; the
  others keep Herdr's one-color glyph, drawn in the program's `tile` color when that
  has 3:1 contrast with `chrome`, else in `foreground`), the file it has open (else
  its folder, `~` at home), then `· <folder>` in dim (`· <space>` when the row shows the
  folder), the machine for a remote one (10px, dim), and a 7px dim dot when Vim's
  title says the buffer has unsaved changes (tooltip "Unsaved changes"). Focused
  pane: selected background; hover: hover background; tooltip: the full folder.
  On the rail, 26px rows with only the icon (15px) and a tooltip.
- Tab bar, left of the account chip, while a dekit runs in any project: a Services button
  like the chip (26px high, 8px side padding, 6px radius, muted 12px text, 5px gap; hover:
  hover background, foreground text): `layers` (14px), how many dekits run, and a 6px dot in
  the worst state's color: `blocked` when a task failed, `working` while something starts,
  `ansi2` when up, else dim. Clicking it opens a 300px popup (Herdr's popup frame) 4px under
  it, right edges aligned: "Services" (11px, dim) and a 30px row per project (8px side
  padding, 5px radius, 12.8px text; hover: hover background), at most 420px high, then it
  scrolls: an avatar like the Spaces list's (18px, 5px radius, white bold 10.5px letter), with
  the project's initial in its space's color (`selected` with a muted letter when no space
  has a terminal in it), the project's folder name, then in dim 11.5px what's up (`api, web`), starting
  (`api starting`, a job: `db running`) or failed (`worker failed`, in `blocked`), or
  "nothing running", and the state's 6px dot at the right. Tooltip: the folder and every
  task's state. Clicking a row goes to dekit's console and closes the popup.
- Tab bar, right end, before minimize/maximize/close: a 26px-high chip, 8px side
  padding, 6px radius, chrome background, muted 12px text: the Claude icon
  (`icons/claude.svg`, 14px), the saved profile name (else the email's local part,
  else "Claude"), the account's 5-hour usage as `13%` (11px; dim, `working` from 70%,
  `blocked` from 90%), truncated at 220px, and a 12px chevron-down in dim. Hover: hover
  background, foreground text.
- A tab whose Claude is pinned to an account shows that account's name after its
  label (11px, dim).
- Clicking it opens a frameless 648px popup like a popover anchored bottom right: its
  top 4px under the chip, its right edge on the chip's (clamped into the window),
  its content right-aligned: the Usage panel (340px) and, 8px to its right, the menu
  (300px), tops aligned. Each is its own card: popover background, 1px border, 8px
  radius, large shadow. The menu:
  - "Claude account" (11px, dim) over the logged-in email (11.5px, muted).
  - One 40px row per saved profile: a 14px check in `done` on the current account,
    the name (12.8px, medium) over the email (11px, muted), and on the right
    `5h 8%  wk 94%` (10.5px, colored like the chip; "…" while loading, "usage n/a"
    on error, "rate limited" while backing off), then a 22px button with a 13px
    `terminal` icon (dim; hover: `raised` background, foreground; tooltip "New Claude
    tab as <name>"). The keyboard row is `selected`, hover is `hover`.
  - "After switching" and a three-part segmented control: No restart (default),
    Restart this, Restart all; one line of explanation under it.
  - "After a reboot" and Ask (default) / Auto-resume / Off, the same kind of
    control, with one line of explanation. Unless Off, a 22px row under it: a check
    (`done`, or dim before the first snapshot), "Saved N Claude sessions · 12s ago"
    (10.5px, muted, truncated; tooltip: their titles; "Sessions not saved yet" before
    one), and a small bordered "Save now" button (spinner and "Saving…" while it runs;
    an error replaces the text in `blocked`). The menu redraws every 5s so the age
    stays current.
  - "Show usage" / "Hide usage" with a clock icon, and "Manage accounts…" with a
    settings icon.
- The Usage panel is drawn unless shared `"claude-account.usage.shown"` is `false`
  (× and "Hide usage" set it, "Show usage" clears it, without closing the menu):
  "Claude usage" with refresh and × icons; one card per account (surface, 8px radius, accent border on
  the active one, "Active" pill) with a row per limit: label, "resets in 4h 25m",
  the percent, and a 5px bar under it (accent, `working` from 70%, `blocked` from
  90%), and "stale" in `working` when the numbers are old; a footnote "Updated 3m ago ·
  cached 5 min".
- Picking an account opens a 440x190 window: a spinner (`working`) and
  "Switching Claude to "<name>"", the last five progress lines, and a note that
  running Claude sessions are stopped with Ctrl+C and resumed. On success a check
  in `done`, a toast, and the window closes after 1.2s; on failure an `x` in
  `blocked`, the error in `blocked`, and a Close button.
- Right-clicking a tab running Claude (a pane whose program key is `claude`; the
  focused one when there are several) opens claude-account's tab menu instead of
  Herdr's: a frameless popup at the pointer holding two cards like the chip's (popover
  background, 1px border, 8px radius, large shadow). The menu card (200px, 5px padding,
  12.8px text, 31px rows with a 14px muted icon) has Herdr's items, Rename, New tab,
  then "Claude account" (the tab's program icon, a dim `chevron-right`), a separator
  and Close, with their shortcuts on the right (11px, dim) as Herdr's menu shows them.
  Hovering "Claude account" (or Right / Enter on it) opens the flyout 4px to its right
  (220px), its first row level with that item: one row per saved account, a `done`
  check on the one this Claude uses (its pinned account, else the chip's), "chip"
  (11px, dim) after the chip's account; when pinned, a separator and "Follow chip"
  with a `pin-off` icon. Hovering another item closes the flyout. Up/Down move, Left
  goes back, Enter picks, Esc closes; a click beside the cards closes it. Other tabs
  keep Herdr's `menu`.
- Picking an account there opens the run window titled "Moving this Claude to
  "<name>"" ("…to the chip's account" for Follow chip), with a note that it's stopped
  with Ctrl+C and resumed with `--resume` as that account while the others stay as
  they are; the toast says "<terminal>'s Claude resumed as <name>". When the
  account's folder isn't logged in yet (a spinner on its row while that's checked),
  the login window comes first ("Moving the Claude to this account." once done).
  The account it's already on just closes the menu.
- The resume dialog (after herdr-core restarted, on Ask; modal, 520x420): "Resume
  Claude sessions?", a line on why, one row per stopped session (a checkbox, its title
  over space · folder, the terminal on the right), "Always resume without asking
  (Auto-resume)", Skip and "Resume N". Enter resumes, Esc closes for now.
- "Log in new account" opens a 440x150 window: a spinner, "Logging in "<name>"", a
  line saying to finish in the new tab, and Cancel; a check and "Saved." when done.
  A row's terminal button on an account whose own folder isn't logged in yet opens
  the same window as "Logging in "<name>" for its own tabs", asking to log in as its
  email; "Opening a Claude tab as this account." when done.
- "Manage accounts…" (and the palette's "Claude: Switch account") opens a 560x520
  modal dialog: the logged-in account, the profile list with an "Active" pill, the
  three resume options as radio rows with details (terminal, space / tab, session
  id prefix), a warning in `blocked` about Claude sessions that won't restart, a
  name input with "Save current login" and "Log in new account", progress lines,
  and Cancel / "Switch to <name>".

## How it behaves

- Editors are panes whose `program.key` is `nvim`, `vim`, `vi`, `hx`, `helix`,
  `emacs`, `nano`, `micro`, `kak` or `kakoune`, in space, tab, pane order. The file
  comes from the terminal's title: Vim/Neovim's `set title` (`main.js + (~/src) -
  NVIM`; `+` is unsaved) or the shell's command line (`nvim main.js`, the last
  non-flag argument). A title that is the terminal's address (`t13`), a path,
  `user@host`, or the program's name names no file. A pane someone renamed shows its
  name. Clicking a row runs `pane.focus {pane}`.
- The `editors` block sizes itself to its rows (`layout.resize {id: "editors", px}`):
  41 + 30 per row + 8, at most 6 rows before it scrolls; the heading alone (41px)
  when there are none; on the rail 26 per row + 8, or 0.
- dekit is asked every 5s while the window is visible: `dekit runner list --json` (every
  project's background runner, whoever started it), then for each running one its own
  `binary` with `-C <root> ls --json`. Neither starts a runner. The list redraws only when
  the answer changed. When `dekit` isn't there, it's looked for again every 60s.
- A task is up when `ready`; starting while a service is `running` (its ready check hasn't
  passed), a job at work while `running`; failed on `backoff`, `ready_timeout`, or an exit
  with a code or signal. `idle` (never started, or stopped by someone), `done` and a clean
  exit count as neither. Failed goes before starting, starting before up.
- A runner belongs to a space when one of its terminals' live folder (`panes().cwd`) is at
  or under the runner's root, the nearest root winning. tab-plus puts what failed in shared
  `"dekit.failed"` (`{ <space id>: [{ root, text }] }`) for the Spaces list, when it changed.
  A worktree listed under its checkout ignores a runner from outside its own top.
- Clicking a Services row focuses the pane showing that project's console, one in a space it
  belongs to first (the shown space before others): a terminal there whose front program is
  `dekit` (no command, or `attach`), else one with such a process under its shell (`ps`, not
  on Windows; for `mise run dev` or portless). With none open, a new tab in that space runs
  `dekit -C <root> attach --no-start`. The popup asks dekit itself every 5s while open.

- The chip reads `~/.claude.json` (`oauthAccount.emailAddress`) and matches it
  against the `claude` emails in `~/.ai-accounts/accounts.json` every 15 seconds.
  Right after a switch it shows shared `"claude-account.current"` until the next
  poll.
- The restart choice is shared `"claude-account.restart"`: `none` (default),
  `this`, `all`.
- Running Claude Code re-reads `~/.claude/.credentials.json` when it changes, so
  rewriting it alone switches every running session. Tested: with a private
  `CLAUDE_CONFIG_DIR`, an invalid token written under a running Claude gave
  "Login expired" on the next prompt, and another account's valid token then made
  the same process answer again.
- **Pinned tabs.** A row's terminal button opens a tab (focused, in the focused
  pane's folder) running `claude` with `CLAUDE_CONFIG_DIR` set to the account's own
  folder, `~/.ai-accounts/claude/<name>/config` (`env CLAUDE_CONFIG_DIR=… claude`; on
  Windows `powershell.exe -NoProfile -Command "$env:CLAUDE_CONFIG_DIR = '…'; claude"`).
  The folder:
  - logs in on its own (`claude auth login` there, in a tab the login window watches
    every 2s), so it has its own refresh token: a copy of the saved one would be
    rotated away under one of the two. The login must be the profile's email, else
    the window shows "Logged in as …; this account is …". It counts as logged in when
    its `.credentials.json` has a token and its `.claude.json`'s `oauthAccount` is the
    profile's email; the menu checks that when it opens, so then the tab opens at once.
  - keeps its own `.credentials.json`, `.claude.json`, `sessions/`, `backups/` and the
    organization's `remote-settings.json*` and `policy-limits.json*`. Its `.claude.json`
    starts as `~/.claude.json`'s `hasCompletedOnboarding`, `lastOnboardingVersion`,
    `theme`, `editorMode`, `mcpServers`, `projects` and `githubRepoPaths`; its
    `oauthAccount` is dropped before each login, so only the new one counts.
  - links every other entry of `~/.claude` (settings.json, plugins, skills, projects,
    history…): `ls -A` then one `ln -s` on Linux; on Windows `mklink /J` for folders and
    `mklink` for files. Made before the login, and again each time the menu opens for
    the logged-in folders (ones already there stay). Claude Code writes settings.json
    through the link.
- `findClaudes()` tells a pinned Claude by where its `sessions/<pid>.json` is
  (`~/.claude/sessions`, else an account folder named in `accounts.json`) and records
  its `account`. It writes shared `"claude-account.pinned"` (`{ home, terminals: {
  <terminal>: <name> | null } }`, every Claude found) when that changed; the tab bar runs it every 30s, also with
  After a reboot Off.
- **Moving one Claude.** tab-plus passes the tab menu `{ target, terminal, account }`
  (the tab's Claude terminal and its account as the tab label knows it) and sizes the
  popup with `tabMenuSize(<saved accounts>, <pinned>)` from `core/logic.js` (a popup's
  size is fixed when it opens; the chip's poll counts the accounts). `canMoveTo`
  decides which row is the current one. Moving it is `restartIn(terminal, sleep,
  { account: <name> })` (`null` for Follow chip): the usual restart, but resumed
  pinned to `<name>`'s folder (`accountLine` typed
  into the shell, or `accountArgv` in a new tab when Claude was the terminal's own
  program). The conversation carries over because the folder's `projects` links to
  `~/.claude/projects`. The live login and every other Claude are untouched, and no
  token is copied: the folder must be logged in itself (`pinReady`), else
  `login.js` logs it in first (props `move: <terminal>`). After typing into the
  same terminal, `restartIn` updates that terminal in shared
  `"claude-account.pinned"` so the tab's label changes at once.
- A switch never restarts a pinned Claude: Restart this / Restart all and the dialog
  leave them out. Restarting or resuming one after a reboot keeps its account: in a
  new tab with the same argv form, or typed into a shell as `env
  CLAUDE_CONFIG_DIR='…' claude …` (pwsh: `$env:CLAUDE_CONFIG_DIR = '…'; claude …;
  Remove-Item Env:CLAUDE_CONFIG_DIR`; cmd: `set "CLAUDE_CONFIG_DIR=…" && claude … & set
  "CLAUDE_CONFIG_DIR="`; nu: `with-env { CLAUDE_CONFIG_DIR: "…" } { claude … }`).
- A tab's account (agent panes only): shared `"claude-account.pinned"` when its
  `home` is this one and it lists the terminal, else `accountOf` on the terminal's
  argv (`terminals()`), for a Claude started since the last scan.
- Removing an account deletes its folder; on Windows the links in it go first
  (`rmdir` / `del`).
- Profiles are kept by `core/accounts.js` in `~/.ai-accounts`: `accounts.json`
  (`{ claude: { <name>: { email, org } } }`, which the mods read directly),
  `claude/<name>/credentials.json` (`{ claudeAiOauth }`) and `claude/<name>/account.json`
  (`oauthAccount`). Every write is `writeTextFile(path, text, <text read just before>)`:
  atomic, and refused if the file changed meanwhile, then redone on fresh text (up to
  3 tries). Secret files are chmod 600 and `~/.ai-accounts` 700 on Linux when created.
  JSON keeps the file's style: one line stays compact, else 2-space indent (Claude
  Code's `~/.claude.json` round-trips byte for byte). One email per profile, one
  profile per email.
- A switch, in the run window:
  1. `~/.ai-accounts/accounts.json` for the profiles.
  2. Only when restarting, `findClaudes()` (`core/sessions.js`): every process
     (`ps -eo pid=,ppid=,args=` on Linux, PowerShell's `Get-CimInstance
     Win32_Process` on Windows), those named `claude` (from argv[0], so NixOS's
     `.claude-wrapped` counts), each one's `~/.claude/sessions/<pid>.json` with
     `kind: "interactive"`, and a parent chain reaching a herdr terminal's pid.
  3. The profile matching the live email is refreshed with `saveLive` (refresh
     tokens rotate).
  4. `useProfile`: sets `claudeAiOauth` in `~/.claude/.credentials.json` and
     `oauthAccount` in `~/.claude.json`, keeping every other key of both.
  5. When restarting, for each chosen session, `restartIn(terminal)`: `hc keys <t>
     ctrl+c` twice, up to three rounds, checking the pid every 500ms (`ps -p` /
     `tasklist`); then `hc send <t> "claude <kept flags> --resume <session>"` when the
     terminal runs a shell, else `run("tab.new")` with that argv in the same space and
     folder.
- Usage: `GET https://api.anthropic.com/api/oauth/usage` with `Authorization: Bearer
  <access token>` and `anthropic-beta: oauth-2025-04-20`. Its `limits` list
  (`kind` session / weekly_all / weekly_opus / weekly_sonnet / weekly_scoped, `percent`,
  `resets_at`) is used (a `weekly_scoped` one is named by its `scope`:
  `model.display_name` "Fable" shows as "Weekly Fable"), else `five_hour` / `seven_day` `utilization`. The logged-in
  account's token comes from `~/.claude/.credentials.json`, the others' from their
  own folder's `.credentials.json` when it's unexpired and its email matches, else
  `~/.ai-accounts/claude/<name>/credentials.json`; expired tokens are reported,
  never refreshed. All views share the cache in shared `"claude-account.usage"`
  (`{ [email]: { limits, at, error?, stale?, retryAt? } }`): an entry is refetched
  when older than 5 minutes (30 seconds on a manual refresh); HTTP 429 keeps the old
  limits with `stale` and sets `retryAt` 10 minutes ahead.
- "Log in new account" opens the `login` window (440x150, key
  `claude-account-login`) and a tab running `claude auth login` with
  `CLAUDE_CONFIG_DIR` set to `~/.ai-accounts/.login-<name>-<time>` (`env ...` on
  Linux, `powershell.exe -Command "$env:CLAUDE_CONFIG_DIR = '...'; claude auth
  login"` on Windows), so the current login is untouched. The window checks the
  folder every 2s for `.credentials.json` with a token and `.claude.json` (or
  `.config.json`) with `oauthAccount`, saves them as `<name>`, deletes the folder
  (`rm -rf` / `rmdir /s /q`) and closes; Cancel deletes it too; it gives up after 10
  minutes. "Save current login" runs `saveLive`. Names: `[A-Za-z0-9_-]{1,32}`.
- Keys: Up/Down move, Enter switches, Esc closes (not while the dialog is busy).

## Built from

- `layouts/main-claude.json`: `layout.clone main` (0.1.18), with the `tabs` block's mod
  set to `tab-plus`, the `spaces` block's to `spaces-plus` and the `sidebar-footer` block
  set to `footer-claude`, 44px, and an `editors` block (`mod: editors`, 41px) after
  `agents` in `sidebar-lists`.
- `mods/spaces-plus`: `mod.clone spaces` (0.1.21), plus the red dot in `row` and `compact`
  (`failureText` in `core/logic.js`, pure) and `top` in what it keeps of a place's git.
- Services, in `mods/tab-plus`: `services.js` has the button and its popup, which is this mod
  again with `props().view` `services`. `main.js` polls dekit (`refreshDekit`, not under
  `checking()`). `dekit.js` has `loadDekit` and `openConsole`; `core/dekit.js` is pure,
  tested by `test/dekit.test.mjs`.
- `mods/editors`: one view in `main.js`; `core/logic.js` (pure: `isEditor`,
  `parseTitle`, `editorRows`, `blockHeight`) is tested by `test/editors.test.mjs`.
  It reads `panes()`, `spaces()` and `home()`, and resizes only when it is the
  layout's `editors` block, only when the height changes, and not under `checking()`.
- `mods/tab-plus`: `mod.clone tabs`, plus `claude-chip.js` (`loadClaudeAccount`,
  `claudeChip`), a 15s `cx.timer.every` poll in `init`, and
  `.child(claudeChip(t, this.claude))` before the window buttons. As in 0.1.20, + follows
  the tabs: the scroller sits in a `flex_initial` div (`overflow_x_scrollbar` fills its
  parent, so it uses `overflow_x_scroll` and an absolute `Scrollbar.horizontal`), then +,
  then a `flex_1` spacer. A tab nobody renamed whose program isn't an agent (Neovim,
  a shell) is labeled with its pane's folder (`folderLabel(cwd, home())`: the last
  part, `~` at home) instead of the program name; the program icon stays. A Neovim
  tab's icon is devicon's color logo (`mods/tab-plus/neovim.svg`, a copy of
  `mods/editors/icons/neovim.svg`) instead of the table's muted glyph. A tab showing dekit's
  console gets the Services button's `layers` icon (14px, muted) in place of its program's
  (often `mise` or `node`); its label stays. Which terminals do is looked up with each dekit
  poll (`loadConsoles`), the same way a Services row finds its console.
- `mods/tab-plus/keep-claude.js`: `keepClaudes()`, run from `init` and every 30s
  (`cx.timer.every`), calls `keep()` from its copy of `core/sessions.js` and `notify`s
  what it resumed. `keep` reads the core's start (`hc server status --json`: now -
  `uptime_ms`); `planKeep` (`core/logic.js`) treats a snapshot whose `core` differs by
  more than 10s as from an earlier core, so its sessions not running now are resumed
  (`hc send` into a recovered shell in the same folder, else `tab.new`). Terminals are
  checked with `hc ls`, not the window's list, which can be empty right after a start;
  a lost terminal not back yet stays `pending` for 2 minutes after the core starts.
  The menu's "After a reboot" segmented control sets shared `claude-account.keep`:
  `ask` (absent), `auto` (Auto-resume; `true` too), `off` (`false` too). With `ask`,
  `keep({ask: true})` starts nothing: the lost sessions go to the snapshot's `ask`
  list and come back each run until settled, and the tab bar opens claude-account's
  `resume` dialog (modal, 520x420) once per Herdr start for a given set. The dialog
  calls `decide(ids)`, which empties `ask` first and then resumes those (Skip sends
  `[]`), with shared `claude-account.resume.deciding` set meanwhile so the 30s
  snapshot waits. An asked session whose terminal is gone opens in a new tab.
  Each snapshot written sets shared `claude-account.saved` (`{ home, at, sessions:
  [title] }`); the menu shows it only when `home` is this `home()`, since Windows and
  WSL mode share the app's shared state. "Save now" runs the same `keep()` (with `ask`
  unless Auto-resume).
- `mods/footer-claude`: workspace-chrome's footer as one row, "+ Add machine"
  (`mod.open machine-add`) and a Settings icon button (`app.settings`, accent dot when
  `updates().app.ready`); on the rail, both icons side by side, 20px each. The chip's
  `on_mouse_down` keeps its box (`position - local_position`, `bounds` size) for the
  popup's `at`.
- `mods/claude-account`: `main.js` picks a view from `props().view`: `dialog.js`
  (default), `menu.js` (`"menu"`, opened with `openOverlay({kind: "popup"})`),
  `runner.js` (`"run"`, `openOverlay({kind: "window", key: "claude-account-run"})`),
  `login.js` (`"login"`) and `resume.js` (`"resume"`). `usage.js` fetches usage and
  draws the badges, the bars and `usagePanel`, which the menu puts on its left. The
  chip opens the menu with `frame: "none", width: 648`. `lib.js` is what the views
  call; `performSwitch` does the whole switch, `performMove` moves one Claude.
  `tabmenu.js` (`"tab"`) is the Claude tab's right-click menu. `mod.json` adds the palette entry.
- `mods/claude-account/core/`: `logic.js` (pure: parsing process lists and command
  lines, kept flags, `planKeep`, `settle`, JSON style; no `herdr` import, so
  `node --test` runs it), `sessions.js` (`findClaudes`, `restartIn`, `keep`,
  `decide`) and `accounts.js` (`profiles`, `saveLive`, `useProfile`,
  `removeProfile`, the login steps, and for pinned tabs `pinReady`, `preparePin`,
  `finishPin`, `openPinned`, `relink`). `logic.js` also builds the pinned argv and
  shell lines (`accountArgv`, `accountLine`), which account a tab's Claude is on
  (`canMoveTo`), the tab menu's size (`tabMenuSize`), and decides what's linked and seeded
  (`linkedEntries`, `seedConfig`). `tab-plus/core/` holds copies of `logic.js`
  and `sessions.js`; `test/copies.test.mjs` fails when they differ.
- `herdr` functions: `exec`, `hc`, `terminals`, `focused`, `agents`, `openOverlay`,
  `closeOverlay`, `notify`, `run`, `shared`, `setShared`, `readTextFile`,
  `writeTextFile`, `home`, `spaces`, `checking`.
- Programs: `hc`, `claude`, `git`, `dekit` (optional); `ps`, `chmod`, `rm`, `ls` and `ln` on Linux,
  `powershell.exe`, `tasklist.exe` and `cmd.exe` (`rmdir`, `dir`, `mklink`, `del`) on
  Windows.

## Watch out

- The program table has no "editor" kind (only `agent` and `shell`), so the editor
  keys are listed in `mods/editors/core/logic.js`. An editor missing from Herdr's
  table shows as `program`; it needs a `programs.json` entry under one of those keys.
- A terminal whose program never set a title is titled with its address (`t13`).
- A pane's program doesn't tell that dekit runs: behind `mise run` or portless it's `mise`
  or `node`, and dekit has a terminal of its own. Only `dekit runner list` finds them all.
- `terminals()`' `cwd` can be a folder the shell has left; `foreground.cwd` and
  `panes().cwd` are where it is now.
- dekit's `running` isn't "fine": a service stays there until its ready check passes.

- Mods can't import files from another mod's folder, so the chip reads the account
  files itself, and tab-plus carries copies of `core/logic.js` and
  `core/sessions.js`.
- Mods have no `setTimeout`: anything that waits takes the view's `cx.sleep`.
- `run()` returns nothing, so a `tab.new` that fails isn't seen by the caller (Herdr
  shows a toast).
- A popup's or dialog's tasks are cancelled when it closes; the switch and the login
  run in `window` overlays so they survive.
- `hc send` from inside a herdr terminal wraps the text as `<hc from="tN">…</hc>`;
  the mods run `hc` from the app, which isn't a herdr terminal.
- `hc ls --json` has no pids; `hc get` per terminal does, but costs about 160ms each.
  `terminals()` has them already; `hc get` is the fallback when it's still empty.
- `~/.claude.json` is large (about 200 KB) and Claude Code writes it too: change only
  `oauthAccount`, keep the rest as read, and write against the text just read.
  `readTextFile` stops at 1 MiB; past that, the write is refused rather than lost.
- `writeTextFile` creates missing folders, makes new files 644 (hence the chmod), and
  keeps an existing file's mode when it replaces it. With `null` it refuses to
  overwrite an existing file.
- On Windows Herdr starts agents inside `pwsh -NoExit -Command`, whatever
  herdr-core's `shell` says; terminals' first argv is then pwsh, which counts as a shell.
- Flags with path values are dropped on restart: Linux `ps` loses quoting (Windows
  command lines keep it, but the same flags are kept on both).
- A Claude waiting on its folder-trust prompt has no `~/.claude/sessions/<pid>.json`
  yet, so it isn't found until that's answered.
- Only this machine's Claude sessions are found.
- A pinned account's folder must log in itself. Copying a saved token in shares one
  refresh-token chain between two places, and the first refresh logs the other out.
- Windows file links need Developer Mode: without it settings.json and the other
  files aren't shared with pinned tabs (folders are, as junctions).
- A pinned folder's `.claude.json` is seeded once: MCP servers added to
  `~/.claude.json` later don't reach it. An entry a pinned Claude creates in its folder
  before `~/.claude` has it stays its own.
- In Herdr's WSL mode `exec`, `hc`, `home()`, the files and the terminals are all in
  the distro; only `appHome()` stays on Windows, and nothing here needs it.
- The usage endpoint is undocumented and rate limited (it answered 429 after a few
  dozen requests while testing); `percent` is 0 to 100. Cache it.
- A popup's size is fixed when it opens, so the chip always asks for room for both
  cards; with the panel off, the menu is right-aligned in it.
- `fetch` in mods takes `headers`; width strings like `"42%"` work for the bars.

## Done when

- `herdr-app check` passes for `claude-account`, `tab-plus`, `footer-claude`, `editors`
  and `spaces-plus`, and `node --test` passes.
- `dekit up` in a project adds it to Services within 5 seconds; a task that exits with an
  error turns the button's dot red and puts a red dot on the space with a terminal in that
  project; `dekit down` removes both.
- Opening `nvim -c "set title" README.md` in a new tab adds a "README.md · <folder>"
  row under Editors within a second; clicking it focuses that pane.
- The chip shows the current saved profile name next to the window buttons.
- The terminal button on an account not logged in for its own tabs opens the login
  window and a `claude auth login` tab; after logging in as its email a Claude tab
  opens with the account's name on it, and `/status` there shows that email while
  the chip shows another. Switching with Restart all leaves it running.
- Right-clicking an unpinned Claude tab and picking another account under "Claude
  account" restarts it in the same tab on the same conversation; the tab then shows
  that account's name, `/status` there shows its email, and the chip and the other
  Claudes keep theirs. "Follow chip" on it brings it back to the chip's account.
  Right-clicking any other tab shows Herdr's own menu.
- The chip shows a percent and the Usage panel beside the menu shows a bar per limit for each
  account with a valid token, matching Claude Code's `/usage`.
- `~/.ai-accounts/herdr-claude-sessions.json` lists every Claude running in a herdr
  terminal with the right session id within 30 seconds.
- Restarting a Claude started with `--model haiku` brings back the same conversation
  in the same terminal, on a new pid, still with `--model haiku`.
- Picking another account in the chip's menu with "No restart" changes
  `~/.claude.json`'s email, the chip shows the new name, and a running Claude's next
  prompt is answered on the new account.
