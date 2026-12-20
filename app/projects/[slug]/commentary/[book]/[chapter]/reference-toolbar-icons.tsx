import { FileSymlink } from "lucide-react";

export const referenceIconButton = "group/reference relative inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-md-secondary-container p-0 text-md-on-secondary-container hover:bg-md-tonal-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring disabled:opacity-50";

export function ReferenceToolContents({ kind, label, tooltip = true }: {
  kind: "footnote" | "article"; label: string; tooltip?: boolean;
}) {
  return <>
    {kind === "article" ? <FileSymlink className="size-5 shrink-0" aria-hidden="true" /> :
      <span aria-hidden="true" className="relative px-0.5 pe-1.5 text-base leading-none font-semibold">
        A<sup className="absolute start-[0.72rem] top-0 text-[0.6rem] leading-none">1</sup>
      </span>}
    {tooltip && <span aria-hidden="true"
      className="pointer-events-none absolute start-0 top-full z-20 mt-1 hidden w-max max-w-40 rounded-md bg-md-dialog px-2 py-1 text-xs leading-tight text-fg-primary shadow-md ring-1 ring-border-subtle group-focus-visible/reference:block [@media(hover:hover)]:group-hover/reference:block">
      {label}
    </span>}
  </>;
}
