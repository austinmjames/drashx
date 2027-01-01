/** Modern equivalents worked out from an entry's metric range, so they always agree with it. */
import type { AncientMeasure } from "./ancient-measures";

type Range = NonNullable<AncientMeasure["range"]>;
/** Two significant digits. The ranges are estimates, and more would promise more. */
const round = (value: number) => Number(value.toPrecision(2));
function spoken(range: Range, perUnit: number, unit: string) {
  const low = round(range.low / perUnit), high = round(range.high / perUnit);
  return `${low === high ? `About ${low.toLocaleString("en")}` : `${low.toLocaleString("en")}–${high.toLocaleString("en")}`} ${unit}`;
}

export function usEquivalent(range: Range | null): string | null {
  if (!range) return null;
  switch (range.unit) {
    case "g": return spoken(range, 28.3495, "oz");
    case "kg": return spoken(range, 0.453592, "lb");
    case "cm": return spoken(range, 2.54, "in");
    case "m": return spoken(range, 0.3048, "ft");
    case "km": return spoken(range, 1.609344, "mi");
    case "L": return range.low >= 3.785 ? spoken(range, 3.785412, "US gallons") : range.low >= 0.946 ? spoken(range, 0.946353, "US quarts") : spoken(range, 0.0295735, "US fl oz");
    default: return null;
  }
}
/** Metric, and the British unit where it is not the American one. */
export function ukEquivalent(range: Range | null): string | null {
  if (!range) return null;
  const metric = `${range.low}–${range.high} ${range.unit}`;
  const british = range.unit === "L" ? (range.low >= 4.546 ? spoken(range, 4.54609, "imperial gallons") : range.low >= 0.568 ? spoken(range, 0.568261, "imperial pints") : spoken(range, 0.0284131, "imperial fl oz"))
    : range.unit === "kg" && range.low >= 6.35 ? spoken(range, 6.350293, "stone") : null;
  return british ? `${metric}, or ${british.replace(/^About/, "about")}` : metric;
}
/** True when the short answer is only the metric range again. */
export const sizeIsMetric = (entry: AncientMeasure) => Boolean(entry.range) && /^(About )?[\d.–]+ (g|kg|cm|m|km|L)$/.test(entry.size);
