// Writes docs/COMPONENTS.md from the real imports (#496). Run: npm run components:registry
import { readdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join, relative } from "node:path";
const root = process.cwd();
const files = readdirSync("app", { recursive: true, withFileTypes: true }).filter(f => f.isFile() && /\.tsx?$/.test(f.name)).map(f => relative(root, join(f.parentPath, f.name)));
const text = Object.fromEntries(files.map(f => [f, readFileSync(f, "utf8")]));
const resolve = (from, spec) => { const base = spec.startsWith("@/") ? spec.slice(2) : spec.startsWith(".") ? join(dirname(from), spec) : null; return base && [base, base + ".tsx", base + ".ts", base + "/index.ts", base + "/index.tsx"].find(p => text[p] !== undefined); };
const imports = Object.fromEntries(files.map(f => [f, new Set([...text[f].matchAll(/(?:from\s*|import\s*\(\s*|import\s+)["']([^"']+)["']/g)].map(m => resolve(f, m[1])).filter(Boolean))]));
const users = {}; for (const f of files) for (const t of imports[f]) (users[t] ??= []).push(f);
const isRoute = f => /(^|\/)(page|layout|loading|not-found|error)\.tsx$/.test(f);
const route = f => "/" + dirname(f).replace(/^app\/?/, "") || "/";
function routes(file) { const seen = new Set([file]), out = new Set(), todo = [file]; while (todo.length) for (const u of users[todo.pop()] ?? []) if (!seen.has(u)) { seen.add(u); if (isRoute(u)) out.add(/layout/.test(u) && dirname(u) === "app" ? "every page" : route(u)); else todo.push(u); } return out.has("every page") ? ["every page"] : [...out].sort(); }
const names = f => [...text[f].matchAll(/export (?:default )?(?:async )?(?:function|const|class) (\w+)/g)].map(m => m[1]);
const cell = s => s.replaceAll("|", "\\|");
const shared = files.filter(f => /^app\/components\/[^/]+\.tsx?$/.test(f)).sort();
const rows = shared.map(f => { const r = routes(f); return { f, n: names(f), direct: (users[f] ?? []).length, r }; });
const dialogs = files.filter(f => /<dialog\b/.test(text[f].replace(/^\s*(\/\/|\*).*$/gm, "")));
const own = dialogs.filter(f => !/(dialog|sheet|anchored)SurfaceClass/.test(text[f]));
// Checkbox tiles, toggle buttons and links share these classes but are not text boxes.
const inputs = files.filter(f => !/account-fields/.test(f) && (text[f].match(/"[^"]*min-h-1[12][^"]*rounded-(lg|xl)[^"]*border-border-control bg-surface[^"]*"/g) ?? []).some(c => !/inline-flex|cursor-pointer|aria-pressed|focus-within/.test(c)));
const pattern = [
  ["Buttons", "`actionButtonClass`, `AddAction`", "action-button.tsx"], ["Save, send or search", "`IconAction`", "icon-action.tsx"], ["Any text editor", "`editorCardClass`, `EditorToolbar`, `EditorFooter`", "editor-chrome.tsx"], ["A row that scrolls sideways", "`Carousel`, `CarouselArrow`", "carousel.tsx"], ["Any search box", "`SearchField` (`live` when results change while typing)", "search-field.tsx"], ["Form fields", "`Field`, `inputClass`, `fieldClass`", "form-field.tsx"], ["On/off switch", "`Switch`, `SwitchTrack`", "switch.tsx"], ["One of 2–4 options", "`Segmented`", "segmented.tsx"], ["Choices that are links, tabs or radio buttons", "`segmentTrackClass`, `segmentClass`", "segment-class.ts"], ["Expand or collapse a rail, pane or section", "`ExpandCollapse`", "expand-collapse.tsx"], ["Menus and selects (`quiet` for filters and sorting)", "`SelectMenu`, `FormSelectMenu`", "select-menu.tsx"],
  ["Dialog or bottom sheet", "`ModalDialog`", "modal-dialog.tsx"], ["Confirm an action", "`useActionConfirmation`", "action-confirmation.tsx"], ["Notices on the page", "`StatusNotice`", "status-notice.tsx"], ["One line about a small action", "`StatusLine`", "status-line.tsx"], ["Progress inside a worded button", "`ButtonProgress`, `PendingSubmitButton`", "button-progress.tsx"], ["Brief messages", "`showActionToast`", "action-toast.tsx"],
  ["Help", "`HelpPopover`", "help-popover.tsx"], ["Labels and pills", "`infoPillClass`", "neutral-pill.ts"], ["Commentary cards", "`commentaryFrameClass`", "commentary-card-frame.ts"], ["Loading", "`PageLoading`, `ProjectLoading`, `Skeleton`", "page-loading.tsx"],
  ["Page width and spacing", "`pageFrame`", "page-frame.ts"], ["An empty list or result", "`EmptyState`", "empty-state.tsx"], ["Fold-out section", "`DisclosureSummary`", "disclosure-summary.tsx"], ["Avatar or project icon builder", "`LookBuilder`", "look-builder.tsx"],
  ["Page title, back, status and actions", "`PageHeader`", "page-header.tsx"], ["Icons with a fixed meaning", "`semanticIcons`", "semantic-icons.ts"],
];
for (const [, , f] of pattern) if (!existsSync("app/components/" + f)) throw Error("Missing " + f);
const list = l => l.length ? l.map(f => `- \`${f}\``).join("\n") : "None.";
writeFileSync("docs/COMPONENTS.md", `# DrashX component list

Generated from the code by \`npm run components:registry\`. Do not edit by hand. Design rules: [STYLE-GUIDE.md](STYLE-GUIDE.md) (v2.6) and [DESIGN.md](DESIGN.md).

This lists what is in the code. [COMPONENT-CROSSWALK.md](COMPONENT-CROSSWALK.md) compares it with the 137 rows of the Components Library sheet in Google Drive.

## Use these first

| Need | Use | File |
| --- | --- | --- |
${pattern.map(([a, b, c]) => `| ${a} | ${b} | \`app/components/${c}\` |`).join("\n")}

## Still to move onto the shared parts

In priority order. Move one screen at a time and check its focus, Escape and phone layout.

### 1. Dialogs with their own surface (${own.length} of ${dialogs.length})

Swap the hand-written \`<dialog>\` for \`ModalDialog\`, as in \`articles/article-actions.tsx\`: render it only while open, and pass \`title\`, \`footer\`, \`busy\` and \`onClose\`. Menus anchored to a button can stay as they are.

${list(own)}

### 2. Text boxes with their own classes (${inputs.length})

${list(inputs)}

### 3. Shared files nothing imports (${rows.filter(r => !r.direct).length})

Check for dynamic use before deleting.

${list(rows.filter(r => !r.direct).map(r => r.f))}

## Every shared component (${rows.length})

"Used by" counts files that import it directly. Routes include indirect use.

| File | Exports | Used by | Routes |
| --- | --- | --- | --- |
${rows.map(({ f, n, direct, r }) => `| \`${f.slice(15)}\` | ${cell(n.map(x => `\`${x}\``).join(", "))} | ${direct} | ${cell(r.length > 4 ? `${r.slice(0, 3).map(x => `\`${x}\``).join(", ")} and ${r.length - 3} more` : r.map(x => x === "every page" ? x : `\`${x}\``).join(", ")) || "none"} |`).join("\n")}
`);
console.log(`${rows.length} shared components, ${own.length} separate dialogs, ${inputs.length} separate text boxes, ${rows.filter(r => !r.direct).length} not imported.`);
