// The tab bar's Services button, left of the Claude account chip: how many dekits run, in
// every space, and the worst state among them. Clicking it opens the list of them, a popup
// of this same mod (props().view "services"); clicking a row there goes to its console.

import { div, svg } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { props, openOverlay, closeOverlay, theme, home, checking, panes, spaces, shared } from "herdr";
import { loadDekit, openConsole } from "./dekit.js";
import { summary, worst, projectName, initial, spaceOf, describe } from "./core/dekit.js";

export const DEKIT_ICON = "mods/workspace-chrome/layers.svg";

const REFRESH = 5000;
const LIST_W = 300;
const LIST_H = 420;
let chipCorner = null; // the button's bottom right in the window, from the last press

const toneColor = (t, tone) => ({ up: t.ansi2, busy: t.working, failed: t.blocked })[tone] ?? t.dim;
const dot = (t, tone) => div().size(6).rounded(3).flex_none().bg(toneColor(t, tone));

// What a stored space color looks like on an avatar (the same in every mod that draws them).
const MARK = { ansi6: "#22a99a", ansi3: "#e3814f", ansi4: "#5b8def", ansi5: "#8b7cf6", ansi2: "#3fae6a", ansi1: "#d9649a" };

// A project's avatar, as the Spaces list draws a space's and in its space's color; gray
// when no space has a terminal in the project.
function avatar(t, name, space) {
  const color = space ? (shared("space.colors") ?? {})[space] ?? "ansi6" : null;
  const fill = !color ? t.selected : color.startsWith("#") ? color : MARK[color] ?? t[color];
  return h_flex().size(18).flex_none().rounded(5).bg(fill).items_center().justify_center()
    .text_size(10.5).font_bold().text_color(color ? "#ffffff" : t.muted).child(initial(name));
}

/** The button, for loadDekit's `runners` (at least one). */
export function servicesChip(t, runners) {
  return h_flex().id("services-chip").h(26).px(8).gap(5).flex_none().items_center().rounded(6)
    .text_size(12).bg(t.chrome).text_color(t.muted).tooltip("Services (dekit)")
    .hover((s) => s.bg(t.hover).text_color(t.foreground))
    .on_mouse_down("left", (e, cx) => {
      // The press position minus where in the button it landed.
      if (e.bounds && e.local_position) {
        chipCorner = { x: e.position.x - e.local_position.x + e.bounds.width, y: e.position.y - e.local_position.y + e.bounds.height };
      }
      cx.stop_propagation();
    })
    .on_click(() => openOverlay({
      mod: "tab-plus", kind: "popup", width: LIST_W, height: LIST_H, props: { view: "services", runners },
      at: chipCorner ? { x: Math.max(0, chipCorner.x - LIST_W), y: chipCorner.y + 4 } : "pointer",
    }))
    .child(svg(DEKIT_ICON).size(14).flex_none())
    .child(String(runners.length))
    .child(dot(t, worst(runners)));
}

export class ServicesList {
  init(_props, cx) {
    // What the button knew, then its own look: the button's copy isn't seen from here.
    this.runners = props().runners ?? [];
    this.going = false;
    if (checking()) return;
    const load = (cx) => cx.spawn(async (cx) => { this.runners = (await loadDekit()) ?? this.runners; cx.notify(); });
    load(cx);
    cx.timer.every(REFRESH, load);
  }

  // Closing cancels this popup's tasks, so it stays open until the console is found.
  go(runner, cx) {
    if (this.going) return;
    this.going = true;
    cx.spawn(async () => {
      try { await openConsole(runner, this.runners); } finally { closeOverlay(props().overlay); }
    });
  }

  render() {
    const t = theme();
    const sp = spaces(), ps = panes();
    const row = (r) => {
      const { tone, text } = summary(r.tasks);
      const name = projectName(r.root);
      return h_flex().id(`service-${r.root}`).h(30).px(8).gap(9).flex_none().items_center().rounded(5).text_size(12.8)
        .hover((s) => s.bg(t.hover)).cursor_pointer().tooltip(describe(r, home())).on_click((_e, cx) => this.go(r, cx))
        .child(avatar(t, name, spaceOf(r, sp, ps, this.runners)))
        .child(div().flex_none().max_w(130).truncate().text_color(t.foreground).child(name))
        .child(div().flex_1().min_w(0).truncate().text_size(11.5).text_color(tone === "failed" ? t.blocked : t.dim).child(text))
        .child(dot(t, tone));
    };
    return v_flex().id("services-list").p(5).max_h(LIST_H).overflow_y_scroll()
      .child(div().px(8).pt(4).pb(5).flex_none().text_size(11).text_color(t.dim).child("Services"))
      .children(this.runners.length ? this.runners.map(row)
        : [div().px(8).pb(6).text_size(12).text_color(t.muted).child("No dekit is running")]);
  }
}
