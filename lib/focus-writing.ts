/** Hide only controls behind the editor within its pane; the adjacent reader stays available.
 * So does anything marked `data-writing-beside`, which the editor does not cover. */
export function isolateWritingPane(editor: HTMLElement, pane: HTMLElement): () => void {
  if (editor === pane || !pane.contains(editor)) return () => {};
  const path = new Map<HTMLElement, HTMLElement>();
  const changed = new Set<HTMLElement>();
  for (let branch: HTMLElement = editor; branch !== pane;) {
    const parent = branch.parentElement;
    if (!parent) break;
    path.set(parent, branch);
    branch = parent;
  }
  function sync(parent: HTMLElement) {
    const active = path.get(parent);
    if (!active || active.parentElement !== parent) return;
    for (const child of parent.children) {
      if (child !== active && child instanceof HTMLElement && !child.inert && !child.hasAttribute("data-writing-beside")) {
        child.inert = true;
        changed.add(child);
      }
    }
  }
  // Watch only direct siblings along the editor path, not changes while typing inside it.
  const observer = new MutationObserver(records => {
    for (const record of records) {
      if (record.target instanceof HTMLElement) sync(record.target);
    }
  });
  for (const parent of path.keys()) {
    sync(parent);
    observer.observe(parent, { childList: true });
  }
  return () => {
    observer.disconnect();
    for (const element of changed) element.inert = false;
  };
}
