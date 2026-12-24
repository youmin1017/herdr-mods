# herdr-mods

Mods for [Herdr](https://herdr.dev). Today: Claude Code account switching (also one
account per tab), plan usage, sessions back after a reboot, folder names on terminal tabs, an Editors
list in the sidebar, and a Services button for [dekit](https://github.com/pvolok/dekit).

![herdr-mods](preview.png)

## Features

- **Account switcher** – a chip in the tab bar shows the logged-in account; click it
  to switch. Running Claude sessions use the new account on their next request, no
  restart needed.
- **One account per tab** – the `>_` button next to an account opens a Claude tab
  that stays on that account whatever the chip says. It logs in once in its own
  folder and shares your settings, plugins, skills and history.
- **Move one Claude to another account** – right-click a Claude tab, Claude account ›
  pick one: just that Claude restarts on the same conversation (`--resume`) as that
  account, in the same tab; the others keep theirs. "Follow chip" undoes it.
- **Plan usage** – 5-hour and weekly limits for every saved account, on the chip, in
  the menu and in a Usage panel with reset times.
- **Sessions survive reboots** – Claude sessions are snapshotted every 30s and
  resumed (`claude --resume`) when herdr-core restarts. Ask, Auto-resume or Off.
- **Optional restart** – after a switch, restart the focused Claude or all of them
  with `--resume`, for things Claude Code loads only at start (e.g. connectors).
- **Add accounts in-app** – save the current login, or log in a new account in a
  throwaway config without touching the current one.
- **One shared history** – only the login is swapped; every account shares one
  `~/.claude` (pinned tabs through links).
- **Folder names on tabs** – a tab running Neovim or a shell shows its folder
  (`~` at home) instead of the program name, unless you renamed it.
- **Editors list** – under Agents in the sidebar, every pane running Neovim, Vim,
  Helix, Emacs, nano… with the file it has open; click one to go to it.
- **Services** – a tab bar button with how many [dekit](https://github.com/pvolok/dekit)
  projects run and whether anything is starting or failed; click it for the list, and a
  project to go to its console. Found however it was started (`mise run`, portless,
  `dekit up`). Its tabs get the same icon, and a space whose dekit has a failed task gets
  a red dot in the sidebar.
- **No extra dependencies** – pure Herdr mod JavaScript. Windows, Linux, and
  Herdr's WSL mode.

## Install

Needs the Herdr app with herdr-core (`hc`) and
[Claude Code](https://claude.com/claude-code).

```sh
git clone https://github.com/youmin1017/herdr-mods
cd herdr-mods
sh sync.sh --install
herdr-app do layout.switch --name main-claude
```

On Windows without a POSIX shell:

```powershell
powershell -ExecutionPolicy Bypass -File .\sync.ps1 -Install
herdr-app do layout.switch --name main-claude
```

This adds the layout `main-claude` (Herdr's `main` plus the account chip) and the
mods `claude-account`, `tab-plus`, `footer-claude`, `editors` and `spaces-plus`. Your
own layout is untouched; `ctrl-shift-l` switches back.

`sync.sh` installs into `$HERDR_APP_HOME`, else `~/.config/herdr-app`; run from WSL
it installs into the Windows Herdr's folder. Upgrading from the nushell version:
delete `~/.config/herdr-app/mods/claude-account/scripts`.

## Use

1. Chip › **Manage accounts…** › **Save current login** or **Log in new account**.
2. Click the chip and pick an account, or click `>_` beside one for a tab pinned to
   it (the first time, log in as that account in the tab that opens).

| Menu setting | Options |
|---|---|
| After switching | **No restart** (default) · Restart this · Restart all |
| After a reboot | **Ask** (default) · Auto-resume · Off |

Also in the menu: **Save now** (snapshot sessions before a planned reboot) and
**Show / Hide usage**. The palette has **Claude: Switch account**.

Usage colors: 70%+ `working`, 90%+ `blocked`.

## Where things live

| Path | What |
|---|---|
| `~/.ai-accounts/claude` | Saved accounts (OAuth tokens, plain files, owner-only on Linux) |
| `~/.ai-accounts/claude/<name>/config` | A pinned account's own Claude config (`CLAUDE_CONFIG_DIR`), linking the rest of `~/.claude` |
| `~/.ai-accounts/herdr-claude-sessions.json` | Session snapshot |
| `~/.claude/.credentials.json`, `~/.claude.json` | Claude Code's login; only the login keys are rewritten |

Windows and WSL each keep their own accounts, login and snapshot: save your accounts
once on each side. In WSL mode, `hc` and `claude` must be on the distro's PATH.

Usage comes from the same endpoint as Claude Code's `/usage`; tokens go only to
`api.anthropic.com`. Each account is fetched at most every 5 minutes, and a 429
keeps the last numbers (marked stale) for 10 minutes.

## Caveats

- Switching moves every Claude that isn't pinned, as they share one credentials
  file. A pinned tab has its own login and `.claude.json` (MCP servers are copied
  from `~/.claude.json` once, when it's set up).
- On Windows without Developer Mode, pinned tabs don't share `settings.json` and
  other files in `~/.claude` (folders are shared).
- Restarting interrupts a Claude mid-turn, and only flags without paths survive
  (`--model`, `--permission-mode`, …; not `--add-dir`).
- Sessions are snapshotted only while `main-claude` is the layout, every 30s; a
  Claude still at its folder-trust prompt isn't found yet.
- Only the machine running the Herdr app; remote `hc machine`s aren't handled yet.
- A saved account whose token expired shows "Token expired" until you switch to it.
- The usage endpoint is undocumented and may change.
- Neovim and Vim show the open file only with `set title`; otherwise the row shows
  the folder.
- Services are for this computer only, and up to 5 seconds behind. `dekit` must be on
  the PATH Herdr runs programs with (in WSL mode, the distro's).
- `tab-plus` and `main-claude` are clones of Herdr 0.1.18's tab bar and layout, and
  `spaces-plus` of 0.1.21's Spaces list, so they don't pick up Herdr's later changes to
  those.

## Developing

Edit the mods in `~/.config/herdr-app/mods/`, check with
`herdr-app check ~/.config/herdr-app/mods/<name>`, then copy back with `sh sync.sh`
(or `.\sync.ps1`). Run the tests with `node --test`. See [AGENTS.md](AGENTS.md) for
the code layout and [RECIPE.md](RECIPE.md) for the full spec.

## License

Apache-2.0. `tab-plus`, `spaces-plus`, `footer-claude`, the layout and `refresh.svg` are derived
from Herdr's shipped files; the editor icons are from devicon (MIT). See
[NOTICE](NOTICE).
