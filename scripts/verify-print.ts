import {
  KDP_HARDCOVER_TRIMS,
  PRINT_PRESET,
  hardcoverMargins,
  hardcoverPageCountWarning,
  kdpHardcoverGutterIn,
} from "../lib/print";

function assert(condition: boolean, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

assert(PRINT_PRESET.binding === "hardcover", "export is hardcover");
assert(PRINT_PRESET.widthIn === 7 && PRINT_PRESET.heightIn === 10, "trim is 7 x 10");
const trims: { widthIn: number; heightIn: number }[] = [...KDP_HARDCOVER_TRIMS];
assert(
  trims.some((trim) => trim.widthIn === 7 && trim.heightIn === 10),
  "7 x 10 is one of the hardcover trims",
);
assert(
  !trims.some((trim) => trim.widthIn === 8 && trim.heightIn === 9.5),
  "8 x 9.5 is not a hardcover trim",
);
assert(kdpHardcoverGutterIn(100) === 0.375, "gutter through 150 pages");
assert(kdpHardcoverGutterIn(200) === 0.5, "gutter through 300 pages");
assert(kdpHardcoverGutterIn(400) === 0.625, "gutter through 500 pages");
assert(kdpHardcoverGutterIn(520) === 0.75, "gutter through 550 pages");
assert(hardcoverPageCountWarning(74)?.includes("at least 75") === true, "short volume warning");
assert(hardcoverPageCountWarning(551)?.includes("split") === true, "long volume warning");
assert(hardcoverPageCountWarning(200) === null, "a legal volume has no warning");
assert(hardcoverMargins(200).outsideIn === 0.5, "outside margin");
assert(hardcoverMargins(200).bleedIn === 0, "text interior has no bleed");

console.log("Verified the 7 × 10 in KDP hardcover preset.");
