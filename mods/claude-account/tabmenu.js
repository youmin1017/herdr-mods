// The right-click menu of a tab running Claude (tab-plus opens it in place of Herdr's
// `menu` there): props { target: {id, space}, terminal, account, count }.
// Herdr's tab items (Rename, New tab, Close) plus "Claude account ›", whose flyout
// lists the saved accounts: picking one moves that tab's Claude alone to it
// (restarted on the same session, pinned to the account, in the "run" window);
// "Follow chip" unpins it. Its own folder logs in first when it hasn't yet.
// The popup is frameless and sized by tab-plus for both cards (its size is fixed
// when it opens); each card draws its own frame.
// Up/Down move, Right/Enter opens the flyout, Left goes back, Esc closes.

import { div, svg, image } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { props, closeOverlay, openOverlay, theme, run, keys, window, panes, checking } from "herdr";
import { liveAccount, loadProfiles, profileOfLive } from "./lib.js";
import { pinReady } from "./core/accounts.js";
import { canMoveTo, TAB_MENU } from "./core/logic.js";

const ICON = (n) => `mods/workspace-chrome/${n}.svg`;
const { row: ROW, pad: PAD, menuW: MENU_W, subW: SUB_W, gap: GAP, claudeAt: CLAUDE_AT } = TAB_MENU;

// From Herdr's shipped menu: a binding's keys as the menu shows them.
function formatShortcut(keys, mac) {
  const labels = mac
    ? { control: "⌃", alt: "⌥", shift: "⇧", platform: "⌘", function: "Fn" }
    : { control: "Ctrl", alt: "Alt", shift: "⇧", platform: "Super", function: "Fn" };
  const modifier = new Map([
    ["ctrl", "control"], ["alt", "alt"], ["shift", "shift"], ["fn", "function"],
    ["cmd", "platform"], ["super", "platform"], ["win", "platform"],
    ["secondary", mac ? "platform" : "control"],
  ]);
  const keyLabels = new Map([...Object.entries(labels), ["escape", "Esc"], ["pageup", "Page Up"], ["pagedown", "Page Down"]]);
  const lowerAscii = (text) => text.replace(/[A-Z]/g, (letter) => letter.toLowerCase());
  return (keys ?? "").split(/\p{White_Space}+/u).filter(Boolean).map((stroke) => {
    const parts = stroke.split("-");
    const held = new Set();
    let key;
    for (let i = 0; i < parts.length; i++) {
      const part = parts[i];
      const lower = lowerAscii(part);
      const mod = modifier.get(lower);
      if (mod) held.add(mod);
      else if (i === parts.length - 1) {
        if (/^[A-Z]$/.test(part)) held.add("shift");
        key = lower;
      } else if (parts[i + 1] === "" && stroke.endsWith("-")) {
        key = "-";
        break;
      } else if (parts[i + 1].length > 1 && parts[i + 1].startsWith(">")) {
        key = part;
        i++;
      } else return stroke;
    }
    if (key === undefined) {
      key = ["shift", "control", "alt", "platform", "function"].find((mod) => held.has(mod));
      if (key === undefined) return stroke;
      held.delete(key);
    }
    const first = [...key][0] ?? "";
    const label = keyLabels.get(key) ?? first.toUpperCase() + key.slice(first.length);
    return [...Object.keys(labels).filter((mod) => held.has(mod)).map((mod) => labels[mod]), label].join(mac ? "" : " ");
  }).join(", ");
}

function shortcut(name) {
  const k = keys().find((b) => b.section === "global" && b.action === name);
  return formatShortcut(k?.keys, window()?.platform === "macos");
}

export class TabMenu {
  init(_props, cx) {
    this.handle = cx.focus_handle();
    this.handle.focus();
    this.at = 0;
    this.sub = false; // the flyout is open
    this.subAt = -1; // its keyboard row
    this.inSub = false; // the keyboard is in the flyout
    this.profiles = null;
    this.live = null;
    this.busy = null; // the account whose folder is being checked
    this.error = null;
    if (checking()) return;
    cx.spawn(async (cx) => {
      try {
        const [{ profiles }, live] = await Promise.all([loadProfiles(), liveAccount()]);
        this.profiles = profiles;
        this.live = live;
      } catch (e) {
        this.error = String(e?.message ?? e);
      }
      cx.notify();
    });
  }

  items() {
    const tg = props()?.target ?? {};
    return [
      ["Rename", "square-pen", () => run("tab.rename", { id: tg.id }), "tab.rename"],
      ["New tab", "plus", () => run("tab.new", { space: tg.space }), "tab.new"],
      ["Claude account", null, null, null],
      ["Close", "x", () => run("tab.close", { id: tg.id }), "tab.close"],
    ];
  }

  /** The flyout's rows: [label, account (null: follow the chip), current]. */
  subItems() {
    const pinned = props()?.account ?? null;
    const current = profileOfLive(this.profiles ?? [], this.live)?.name ?? null;
    const here = { account: pinned };
    const rows = (this.profiles ?? []).map((p) => ({ label: p.name, account: p.name, email: p.email, on: !canMoveTo(here, p.name, current), chip: p.name === current }));
    if (pinned) rows.push({ label: "Follow chip", account: null, on: false, follow: true });
    return rows;
  }

  close() {
    closeOverlay(props()?.overlay);
  }

  choose(i) {
    const it = this.items()[i];
    if (!it) return;
    if (!it[2]) { this.sub = true; return; }
    this.close();
    it[2]();
  }

  /** Moves the tab's Claude to row `r`'s account: the run window, or the login window
   *  first when that account's own folder isn't logged in. */
  pick(r, cx) {
    if (!r || this.busy) return;
    if (r.on) return this.close();
    const terminal = props()?.terminal;
    const runWindow = { mod: "claude-account", kind: "window", key: "claude-account-run", width: 440, height: 190 };
    if (!r.account) {
      openOverlay({ ...runWindow, props: { view: "run", profile: null, move: terminal } });
      return this.close();
    }
    this.busy = r.account;
    cx.notify();
    // Opened before this popup closes, which cancels this task.
    cx.spawn(async () => {
      const ready = await pinReady(r.account, r.email).catch(() => false);
      if (ready) openOverlay({ ...runWindow, props: { view: "run", profile: r.account, move: terminal } });
      else openOverlay({ mod: "claude-account", kind: "window", key: "claude-account-login", width: 440, height: 150,
        props: { view: "login", name: r.account, pin: r.email, move: terminal } });
      this.close();
    });
  }

  key(e, cx) {
    const n = this.items().length;
    const subs = this.subItems();
    if (e.key === "escape") this.close();
    else if (this.inSub) {
      if (e.key === "down" && subs.length) this.subAt = (this.subAt + 1) % subs.length;
      else if (e.key === "up" && subs.length) this.subAt = (this.subAt + subs.length - 1) % subs.length;
      else if (e.key === "left") { this.inSub = false; this.subAt = -1; }
      else if (e.key === "enter") this.pick(subs[this.subAt], cx);
      else return;
    } else {
      if (e.key === "down") this.at = (this.at + 1) % n;
      else if (e.key === "up") this.at = (this.at + n - 1) % n;
      else if ((e.key === "right" || e.key === "enter") && this.at === CLAUDE_AT) { this.sub = true; this.inSub = true; this.subAt = 0; }
      else if (e.key === "enter") this.choose(this.at);
      else return;
      this.sub = this.at === CLAUDE_AT && this.sub;
    }
    cx.stop_propagation();
    cx.notify();
  }

  render() {
    const t = theme();
    const p = props() ?? {};
    const card = (el) => el.rounded(8).bg(t.popover).border_1().border_color(t.border).shadow_lg()
      .on_click((_e, cx) => cx.stop_propagation());
    const pane = panes().find((x) => x.terminal === p.terminal);
    const program = pane?.program;
    const claudeIcon = program?.icon
      ? (program.tint ? svg(program.icon).size(14).flex_none().text_color(t.muted) : image(program.icon).size(14).flex_none())
      : svg(ICON("terminal")).size(14).flex_none().text_color(t.muted);

    const list = this.items();
    const menu = card(v_flex().id("tab-menu")).w(MENU_W).flex_none().p(PAD).text_size(12.8)
      .children(list.map(([label, icon, , command], i) => v_flex()
        .when(i === list.length - 1, (el) => el.child(div().mx(7).my(4).h(1).bg(t.border)))
        .child(h_flex().id(`tm-${i}`).h(ROW).px(8).gap(9).rounded(7).items_center().text_color(t.foreground).cursor_pointer()
          .when(i === this.at || (i === CLAUDE_AT && this.sub), (el) => el.bg(t.selected))
          .hover((s) => s.bg(t.hover))
          .on_hover((hovered, cx) => {
            if (!hovered) return;
            this.at = i;
            this.sub = i === CLAUDE_AT;
            if (!this.sub) { this.inSub = false; this.subAt = -1; }
            cx.notify();
          })
          .on_click((_e, cx) => { cx.stop_propagation(); this.choose(i); cx.notify(); })
          .child(icon ? svg(ICON(icon)).size(14).flex_none().text_color(t.muted) : claudeIcon)
          .child(div().flex_1().child(label))
          .child(command
            ? div().text_size(11).text_color(t.dim).child(shortcut(command))
            : svg(ICON("chevron-right")).size(12).flex_none().text_color(t.dim)))));

    const subs = this.subItems();
    const flyout = card(v_flex().id("tab-menu-claude")).w(SUB_W).flex_none().mt(CLAUDE_AT * ROW).p(PAD).text_size(12.8);
    if (this.error) flyout.child(div().px(8).py(6).text_size(11.5).text_color(t.blocked).child(this.error));
    else if (!this.profiles) flyout.child(h_flex().h(ROW).px(8).gap(8).items_center().text_size(12).text_color(t.muted)
      .child(svg(ICON("spinner")).size(13).spin(900)).child("Reading accounts…"));
    else if (!subs.length) flyout.child(div().px(8).py(6).text_size(12).text_color(t.muted).child("No saved accounts"));
    else flyout.children(subs.map((r, i) => v_flex()
      .when(Boolean(r.follow), (el) => el.child(div().mx(7).my(4).h(1).bg(t.border)))
      .child(h_flex().id(`ts-${i}`).h(ROW).px(8).gap(9).rounded(7).items_center().text_color(t.foreground)
        .when(!this.busy, (el) => el.cursor_pointer().hover((s) => s.bg(t.hover)))
        .when(i === this.subAt, (el) => el.bg(t.selected))
        .tooltip(r.follow ? "Unpin: use the account the chip switches to" : r.on ? "This tab's Claude uses this account" : `Resume this Claude as ${r.label}`)
        .on_click((_e, cx) => { cx.stop_propagation(); this.pick(r, cx); })
        .child(div().w(14).flex_none().child(r.on ? svg(ICON("check")).size(14).text_color(t.done)
          : r.follow ? svg(ICON("pin-off")).size(14).text_color(t.muted) : ""))
        .child(div().flex_1().min_w(0).truncate().child(r.label))
        .when(Boolean(r.chip), (el) => el.child(div().flex_none().text_size(11).text_color(t.dim).child("chip")))
        .when(Boolean(this.busy) && r.account === this.busy, (el) => el.child(svg(ICON("spinner")).size(12).spin(900))))));

    return h_flex().id("tab-menu-root").track_focus(this.handle).on_key_down((e, cx) => this.key(e, cx))
      .size_full().gap(GAP).items_start().text_color(t.foreground)
      .on_click(() => this.close())
      .child(menu)
      .when(this.sub, (el) => el.child(flyout));
  }
}
