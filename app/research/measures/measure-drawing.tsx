import { Coins, Route, Scale } from "lucide-react";
import type { ReactNode } from "react";
import type { AncientMeasure } from "@/lib/ancient-measures";

// Everything is drawn to scale from the entry's own range: one unit is a centimetre, or a millimetre for hands.
const dry = new Set(["ephah", "homer", "cor", "lethech", "seah", "omer", "kab", "choenix", "modius"]);
const surface = "var(--md-sys-color-surface-container)";

/** One outline around overlapping shapes: drawn thick in ink, then filled again on top. */
function Outline({ ink = 3, children }: { ink?: number; children: ReactNode }) {
  return <><g stroke="currentColor" strokeWidth={ink} fill="currentColor">{children}</g><g stroke="none" fill={surface}>{children}</g></>;
}
/** A measuring line with end marks. */
function Extent({ x1, y1, x2, y2, tick, width }: { x1: number; y1: number; x2: number; y2: number; tick: number; width: number }) {
  const upright = x1 === x2, [dx, dy] = upright ? [tick, 0] : [0, tick];
  return <path data-extent={Math.round(Math.hypot(x2 - x1, y2 - y1) * 10) / 10} stroke="currentColor" strokeWidth={width} strokeLinecap="round" fill="none"
    d={`M${x1} ${y1}L${x2} ${y2}M${x1 - dx} ${y1 - dy}L${x1 + dx} ${y1 + dy}M${x2 - dx} ${y2 - dy}L${x2 + dx} ${y2 + dy}`} />;
}
/** 170 cm tall, feet at (x, 0). */
function Person({ x, wide }: { x: number; wide?: boolean }) {
  const limbs = <><path d={`M${x - 8} -7V-85M${x + 8} -7V-85M${x - 7} -85V-130M${x} -85V-130M${x + 7} -85V-130`} /><path d={wide ? `M${x - 86} -136H${x + 86}` : `M${x - 15} -133L${x - 24} -75M${x + 15} -133L${x + 24} -75`} /></>;
  return <g strokeLinecap="round" strokeLinejoin="round" fill="none" className="text-fg-secondary">
    <circle cx={x} cy={-157} r={12} stroke="currentColor" strokeWidth={2} />
    <g stroke="currentColor" strokeWidth={14}>{limbs}</g><g stroke={surface} strokeWidth={10}>{limbs}</g>
  </g>;
}
/** Seen from the palm, in millimetres. 83 across the four fingers. */
const fingers = [[0, 62], [21, 76], [42, 82], [63, 72]] as const;

function picture(entry: AncientMeasure): { box: string; note: string; body: ReactNode } | null {
  const { id, range } = entry, middle = range ? (range.low + range.high) / 2 : 0;
  if (id === "finger" || id === "handbreadth") return { box: "-20 -40 180 250", note: id === "finger" ? "The width of one finger." : "Across four fingers.", body: <>
    <Outline>{fingers.map(([x, length]) => <rect key={x} x={x} y={90 - length} width={20} height={length + 30} rx={10} />)}<rect x={0} y={86} width={83} height={104} rx={22} /><rect x={74} y={92} width={24} height={82} rx={12} transform="rotate(32 86 170)" /></Outline>
    {id === "finger" ? <Extent x1={42} x2={62} y1={-8} y2={-8} tick={6} width={3} /> : <Extent x1={0} x2={83} y1={-8} y2={-8} tick={6} width={3} />}</> };
  if (id === "span") return { box: "-135 -70 270 270", note: "From the thumb to the little finger of a spread hand.", body: <>
    <Outline>{[[-52, 128, -30], [-20, 150, -12], [6, 156, 3], [34, 146, 18]].map(([turn, length, x]) => <rect key={turn} x={x - 10} y={110 - length} width={20} height={length} rx={10} transform={`rotate(${turn} ${x} 110)`} />)}<rect x={-42} y={84} width={84} height={100} rx={24} /><rect x={22} y={10} width={24} height={130} rx={12} transform="rotate(70 34 138)" /></Outline>
    <Extent x1={-125} x2={125} y1={-58} y2={-58} tick={7} width={3} /></> };
  if (id === "cubit" || id === "long-cubit") { const longer = id === "long-cubit" ? 85 : 0; return { box: "-60 -150 680 270", note: longer ? "From the elbow to the fingertip, and a handbreadth more." : "From the elbow to the fingertip.", body: <>
    <Outline ink={6}><path d="M0 0C0 -40 30 -52 90 -46L320 -30L325 34L90 46C30 50 0 40 0 0Z" /><path d="M4 -14L-22 -140L62 -140L84 -30Z" />{[-32, -14, 4, 22].map((y, index) => <rect key={y} x={380} y={y} width={[102, 120, 110, 88][index]} height={18} rx={9} />)}<rect x={305} y={-33} width={110} height={74} rx={22} /><rect x={322} y={-50} width={96} height={24} rx={12} transform="rotate(-14 334 -38)" /></Outline>
    <Extent x1={0} x2={500} y1={85} y2={85} tick={12} width={6} />{longer > 0 && <Extent x1={500} x2={500 + longer} y1={85} y2={85} tick={12} width={6} />}</> }; }
  if (id === "fathom") return { box: "-105 -200 210 210", note: "From fingertip to fingertip.", body: <><Person x={0} wide /><Extent x1={-92.5} x2={92.5} y1={-185} y2={-185} tick={5} width={2.5} /></> };
  if (id === "reed") return { box: "-60 -375 190 385", note: "To scale, beside a person 170 cm (5 ft 7 in) tall.", body: <><Person x={0} /><path d={`M70 0V${-middle * 100}`} stroke="currentColor" strokeWidth={6} /><Extent x1={95} x2={95} y1={0} y2={-middle * 100} tick={8} width={4} /></> };
  if (entry.kind === "volume" && range) {
    const tub = dry.has(id), height = Math.cbrt(middle * 1000 / (tub ? 0.57 : 0.17)), half = height * (tub ? 0.45 : 0.3);
    const small = middle < 6, gap = small ? 10 : 34, top = small ? Math.max(28, height) : Math.max(172, height), line = small ? 0.5 : 2;
    const left = small ? -8 : -34, right = gap + half * 2 + (small ? 4 : 8);
    return { box: `${left} ${-top - (small ? 2 : 6)} ${right - left} ${top + (small ? 3 : 10)}`, note: `To scale, beside ${small ? "a 1-liter bottle (34 US fl oz)" : "a person 170 cm (5 ft 7 in) tall"}. The vessel is only an example.`, body: <>
      {small ? <path className="text-fg-secondary" d="M-4 0V-16C-4 -20 -1.5 -20 -1.5 -23V-27H1.5V-23C1.5 -20 4 -20 4 -16V0Z" fill="none" stroke="currentColor" strokeWidth={line} strokeLinejoin="round" /> : <Person x={0} />}
      <g data-vessel={Math.round(height)} transform={`translate(${gap + half} 0) scale(${height / 100})`} fill="none" stroke="currentColor" strokeLinejoin="round" strokeLinecap="round">
        {tub ? <path vectorEffect="non-scaling-stroke" strokeWidth={2} d="M-45 -94L-40 -4C-20 2 20 2 40 -4L45 -94M-45 -94C-25 -102 25 -102 45 -94C25 -86 -25 -86 -45 -94" />
          : <path vectorEffect="non-scaling-stroke" strokeWidth={2} d="M-10 -1C-24 -18 -30 -38 -30 -55C-30 -74 -12 -78 -11 -88L-13 -99H13L11 -88C12 -78 30 -74 30 -55C30 -38 24 -18 10 -1ZM-28 -65C-40 -76 -26 -90 -12 -88M28 -65C40 -76 26 -90 12 -88" />}
      </g></> };
  }
  return null;
}

/** A picture of the size. Where a size or shape is not known, a plain sign stands in and nothing is invented. */
export function MeasureDrawing({ entry }: { entry: AncientMeasure }) {
  const drawn = picture(entry);
  if (drawn) return <figure className="grid min-w-0 justify-items-center gap-2 rounded-2xl bg-md-surface-container p-4">
    <svg viewBox={drawn.box} aria-hidden="true" className="h-40 w-full text-fg-primary">{drawn.body}</svg>
    <figcaption className="text-center text-[13px] leading-normal text-fg-secondary">{drawn.note}</figcaption>
  </figure>;
  const Sign = entry.kind === "weight" ? Scale : entry.kind === "money" ? Coins : entry.kind === "distance" || entry.kind === "area" ? Route : null;
  return Sign && <div aria-hidden="true" className="grid h-20 place-items-center rounded-2xl bg-md-surface-container text-fg-secondary"><Sign className="size-6" strokeWidth={1.5} /></div>;
}
