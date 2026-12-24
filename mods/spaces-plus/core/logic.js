// Pure decisions for the Spaces list: no `herdr` imports, unit-tested with node.

const norm = (path) => {
  const p = String(path ?? "").replace(/\\/g, "/").replace(/\/+$/, "");
  return /^[A-Za-z]:/.test(p) ? p.toLowerCase() : p;
};

/** The failed dekits a space's row shows, in words, or null. `failed`: the space's
 *  [{ root, text }] from shared "dekit.failed" (tab-plus writes it). `top`: a linked
 *  worktree's folder; it's a project of its own, so a checkout around it doesn't count. */
export function failureText(failed, top = null) {
  const own = (failed ?? []).filter((f) => !top || `${norm(f.root)}/`.startsWith(`${norm(top)}/`));
  return own.length ? own.map((f) => f.text).join(" · ") : null;
}
