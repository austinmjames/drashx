/** Visual only: the navigation link owns the accessible, uncapped count. */
export function ReviewCountBadge({ count, overIcon = false }: {count?:number|null;overIcon?:boolean}) {
  if (!count || count < 1) return null;
  return <span aria-hidden="true" data-review-badge={overIcon?"icon":"label"}
    className={`inline-flex min-h-3.5 min-w-3.5 shrink-0 items-center justify-center whitespace-nowrap rounded-full bg-md-primary px-0.5 text-[9px] font-semibold leading-none tabular-nums text-md-on-primary forced-colors:border forced-colors:border-[CanvasText] ${overIcon?`absolute -top-1.5 ${count>99?"start-[33%]":"start-[50%]"} ring-1 ring-[var(--review-badge-keyline)]`:""}`}>
    {count>99?"99+":count}
  </span>;
}
