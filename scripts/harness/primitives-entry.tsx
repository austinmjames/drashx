// The shared controls side by side, in every state (#332, #497). Synthetic; not part of the app.
import { BookOpen, Columns2, Monitor, Moon, Rows2, Sun } from "lucide-react";
import { useState } from "react";
import { createRoot } from "react-dom/client";
import { actionButtonClass, AddAction, type ActionVariant } from "../../app/components/action-button";
import { segmentClass, segmentTrackClass } from "../../app/components/segment-class";
import { IconAction } from "../../app/components/icon-action";
import { ExpandCollapse } from "../../app/components/expand-collapse";
import { infoPillClass } from "../../app/components/neutral-pill";
import { Segmented } from "../../app/components/segmented";
import { Switch } from "../../app/components/switch";

const variants: ActionVariant[] = ["primary", "tonal", "quiet", "outlined"];

function Rail({ dir }: { dir: "ltr" | "rtl" }) {
  const [open, setOpen] = useState(false), [pane, setPane] = useState(true), [below, setBelow] = useState(false);
  const rail = `rail-${dir}`, panel = `pane-${dir}`, more = `more-${dir}`;
  return <div dir={dir} lang={dir === "rtl" ? "he" : "en"} className="flex h-44 min-w-0 overflow-hidden rounded-2xl border border-border-subtle bg-canvas">
    <div className={`relative shrink-0 border-e border-border-subtle bg-md-surface-container p-1.5 ${open ? "w-28" : "w-14"}`}>
      <ExpandCollapse name="sidebar" side="start" placement="edge" offset controls={rail} expanded={open} onToggle={() => setOpen(!open)} />
      <nav id={rail} className="grid gap-1"><a href="#x" aria-current="page" className="grid size-11 place-items-center rounded-xl aria-[current=page]:bg-md-secondary-container aria-[current=page]:text-md-on-secondary-container"><BookOpen aria-label="Editor" className="size-5" /></a></nav>
    </div>
    <div className="min-w-0 flex-1 py-3 ps-6 pe-2 text-sm"><div className="flex items-center gap-1"><span>{dir === "rtl" ? "פרק" : "Scope"}</span><ExpandCollapse name="scope" side="below" controls={more} expanded={below} onToggle={() => setBelow(!below)} /></div><p id={more} hidden={!below}>42%</p></div>
    <aside className={`shrink-0 bg-md-surface-container p-2 ${pane ? "w-24" : "w-[3.75rem]"}`}>
      <div className="flex justify-end"><ExpandCollapse name="commentary" side="end" controls={panel} expanded={pane} onToggle={() => setPane(!pane)} /></div>
      <div id={panel} hidden={!pane} className="text-sm">{dir === "rtl" ? "פירוש" : "Notes"}</div>
    </aside>
  </div>;
}

function Demo() {
  const [layout, setLayout] = useState("side"), [theme, setTheme] = useState("light"), [on, setOn] = useState(true), [chip, setChip] = useState("all");
  return <div className="grid min-w-0 gap-5 p-4 md:grid-cols-2">
    <Rail dir="ltr" /><Rail dir="rtl" />
    <div className="grid min-w-0 gap-3">
      <Segmented label="Layout" value={layout} onChange={setLayout} options={[{ value: "side", label: "Side by side", icon: Columns2 }, { value: "stacked", label: "Stacked", icon: Rows2 }]} />
      <Segmented label="Theme" value={theme} onChange={setTheme} options={[{ value: "light", label: "Light", icon: Sun }, { value: "sepia", label: "Sepia", icon: BookOpen }, { value: "dark", label: "Dark", icon: Moon }, { value: "system", label: "System", icon: Monitor }]} />
      <Segmented label="Not available" value="a" onChange={() => {}} disabled options={[{ value: "a", label: "One" }, { value: "b", label: "Two" }]} />
    </div>
    <div className="grid min-w-0 content-start"><Switch label="On" checked={on} onChange={setOn} /><Switch label="Off" name="off" defaultChecked={false} /><Switch label="On, not available" name="d" defaultChecked disabled />
      <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" defaultChecked className="size-5" />Checkbox</label>
      <label className="flex min-h-11 items-center gap-2 text-sm"><input type="radio" defaultChecked className="size-5" />Radio button</label>
      <input type="range" aria-label="Slider" className="h-11 w-full" /></div>
    <div className="flex min-w-0 flex-wrap content-start gap-2">{variants.map(v => <button key={v} type="button" className={actionButtonClass(v)}>{v[0].toUpperCase() + v.slice(1)}</button>)}<IconAction action="save" label="Save" type="button" /><IconAction action="send" label="Send" type="button" /><IconAction action="search" label="Search" type="button" /><IconAction action="save" label="Save" type="button" pending /><IconAction action="save" label="Save" type="button" disabled /><AddAction label="Add" /><AddAction label="Add note" iconOnly /><button type="button" disabled className={actionButtonClass("primary")}>Unavailable</button></div>
    <div className="flex min-w-0 flex-wrap items-center gap-2"><span className={infoPillClass}>Draft</span><div role="group" aria-label="Kind" className={`${segmentTrackClass} flex`}>{["all", "people", "places"].map(id => <button key={id} type="button" aria-pressed={chip === id} onClick={() => setChip(id)} className={`${segmentClass} capitalize`}>{id}</button>)}</div><a href="#x" className="text-sm text-md-primary underline">A link</a></div>
  </div>;
}
createRoot(document.getElementById("root")!).render(<Demo />);
