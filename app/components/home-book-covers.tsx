import { DxMonogram } from "./dx-monogram";

const covers = [
  { title: "Passage Notes", design: "ring-[#c5b9a3] bg-[#ede3d0] text-[#463b2c] -rotate-3" },
  { title: "Your Commentary", design: "ring-md-primary bg-md-primary-container text-md-on-primary-container" },
  { title: "A New Translation", design: "ring-[#7a9790] bg-[#dae7df] text-[#233d38] rotate-3" },
];

export function HomeBookCovers() {
  return <figure className="mt-5 rounded-3xl bg-md-surface-container px-2 pb-3.5 pt-4 sm:p-6">
    <div aria-hidden="true" className="mx-auto flex max-w-md items-end justify-center gap-2 sm:gap-4">
      {covers.map(({ title, design }, i) => (
        <div key={title} className={`relative flex min-w-0 flex-1 flex-col items-center justify-between rounded-r-md rounded-l-[3px] border-s-[5px] border-black/15 p-2 text-center shadow-md ring-1 sm:p-3 ${i === 1 ? "h-[6.7rem] sm:h-40" : "h-24 sm:h-36"} ${design}`}>
          <span className="max-w-full text-balance break-words font-display text-xs font-semibold leading-tight sm:text-lg">{title}</span>
          <DxMonogram className="h-3 w-4 opacity-85 sm:h-4 sm:w-6" />
        </div>
      ))}
    </div>
    <figcaption className="mt-4 text-center text-xs text-fg-secondary-elevated">Illustrative covers. The previews below show interior pages.</figcaption>
  </figure>;
}
