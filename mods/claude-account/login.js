// "Log in new account" (kind: "window", props { name }): opens a tab running
// `claude auth login` with its config in a fresh folder under ~/.ai-accounts, so the
// current login is untouched, then watches that folder and saves what the login
// wrote as `name`. The folder is deleted afterwards, or on Cancel.
//
// With props { name, pin: <email>, folder } it opens a Claude tab pinned to `name`
// (core/accounts.js): at once when the account's own folder is logged in as that
// email, else after logging in there first. That folder stays. With `move: <terminal>`
// too, it moves that terminal's Claude to `name` (the "run" window) instead of
// opening a tab.
//
// Gives up after 10 minutes.

import { div, svg } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { props, closeOverlay, openOverlay, theme, notify, run, checking } from "herdr";
import { loginPlan, prepareLogin, finishLogin, cleanupLogin, pinReady, preparePin, finishPin, openPinned } from "./core/accounts.js";

const WAIT_MS = 10 * 60 * 1000;

/** Once `name`'s folder is logged in: a tab as `name`, or `move`'s Claude moved there. */
function usePinned(name, folder, move) {
  if (!move) return openPinned(name, folder);
  openOverlay({
    mod: "claude-account",
    kind: "window",
    key: "claude-account-run",
    width: 440,
    height: 190,
    props: { view: "run", profile: name, move },
  });
}

export class Login {
  init(_props, cx) {
    this.state = "waiting"; // "waiting" | "done" | "failed" | "cancelled"
    this.error = null;
    this.dir = null;
    if (checking()) return;
    const { name, pin, folder, move } = props() ?? {};
    cx.spawn(async (cx) => {
      try {
        if (pin && await pinReady(name, pin)) {
          usePinned(name, folder, move);
          closeOverlay(props()?.overlay);
          return;
        }
        let plan;
        if (pin) {
          plan = await preparePin(name);
        } else {
          plan = loginPlan(name);
          await prepareLogin(plan.dir);
        }
        this.dir = plan.dir;
        run("tab.new", { name: `Claude login: ${name}`, argv: plan.argv, focus: true });
        const until = Date.now() + WAIT_MS;
        let saved = null;
        while (!saved && this.state === "waiting" && Date.now() < until) {
          await cx.sleep(2000);
          saved = pin ? await finishPin(plan.dir, plan.before, pin) : await finishLogin(plan.dir, name);
        }
        if (this.state !== "waiting") return;
        if (!saved) throw new Error("No login after 10 minutes");
        this.state = "done";
        cx.notify();
        if (pin) {
          usePinned(name, folder, move);
          notify({ title: `Claude tabs can run as "${name}"`, body: pin, level: "success" });
        } else {
          notify({ title: `Saved Claude account "${name}"`, body: saved.email, level: "success" });
          await cleanupLogin(plan.dir).catch(() => {});
        }
        await cx.sleep(1200);
        closeOverlay(props()?.overlay);
      } catch (e) {
        if (this.state !== "waiting") return;
        this.state = "failed";
        this.error = String(e?.message ?? e);
        if (this.dir) await cleanupLogin(this.dir).catch(() => {});
        cx.notify();
      }
    });
  }

  cancel(cx) {
    if (this.state === "waiting") {
      this.state = "cancelled";
      if (this.dir) cx.spawn(async () => { await cleanupLogin(this.dir).catch(() => {}); });
    }
    closeOverlay(props()?.overlay);
  }

  render() {
    const t = theme();
    const p = props() ?? {};
    const stop = (_e, cx) => cx.stop_propagation();
    const waiting = this.state === "waiting";
    const note = p.pin
      ? waiting
        ? `Log in as ${p.pin} in the new tab (it opens the browser). This account's tabs keep this login; the others stay as they are.`
        : p.move ? "Moving the Claude to this account." : "Opening a Claude tab as this account."
      : waiting
        ? "Finish the login in the new tab (it opens the browser). It's saved here as soon as it's done; your current login stays as it is."
        : "Saved.";
    return v_flex().size_full().p(14).gap(8).bg(t.popover).text_color(t.foreground)
      .child(h_flex().gap(8).items_center()
        .child(waiting
          ? svg("mods/workspace-chrome/spinner.svg").size(14).text_color(t.working).spin(900)
          : svg(`mods/workspace-chrome/${this.error ? "x" : "circle-check"}.svg`).size(14).text_color(this.error ? t.blocked : t.done))
        .child(div().flex_1().text_size(13.5).font_semibold().child(p.pin ? `Logging in "${p.name ?? ""}" for its own tabs` : `Logging in "${p.name ?? ""}"`))
        .child(div().id("login-close").px(6).text_size(11.5).text_color(t.dim).cursor_pointer()
          .on_mouse_down("left", stop).on_click((_e, cx) => this.cancel(cx)).child(waiting ? "Cancel" : "Close")))
      .child(div().text_size(11.5).text_color(this.error ? t.blocked : t.muted).child(this.error ?? note));
  }
}
