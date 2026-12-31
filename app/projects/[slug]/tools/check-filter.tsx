"use client";
import { useState, type ReactNode } from "react";
import { SelectMenu } from "@/app/components/select-menu";

export type CheckSection = { id: string; title: string; found: number; node: ReactNode };
/** Every check, or one at a time. The choice stays while moving between chapters, and between a chapter and the whole book. */
export function CheckFilter({ sections }: { sections: CheckSection[] }) {
  const [wanted, setWanted] = useState("all"), shown = sections.some(section => section.id === wanted) ? wanted : "all";
  return <>
    <div className="grid min-w-0 gap-1 sm:max-w-xs"><span aria-hidden="true" className="text-sm font-medium">Show</span>
      <SelectMenu label="Show" fullWidth value={shown} onChange={setWanted} options={[{ value: "all", label: "All checks" }, ...sections.map(({ id, title, found }) => ({ value: id, label: `${title} (${found})` }))]} /></div>
    {sections.filter(section => shown === "all" || section.id === shown).map(section => <div key={section.id} className="min-w-0">{section.node}</div>)}
  </>;
}
