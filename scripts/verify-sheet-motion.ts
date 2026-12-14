import {
  isTap,
  pointerVelocity,
  resolveSheetDetent,
  sheetLayout,
  TAP_MOVEMENT_PX,
} from "../lib/sheet-motion";

function fail(message: string): never {
  throw new Error(message);
}

function assert(condition: boolean, message: string) {
  if (!condition) fail(message);
}

assert(resolveSheetDetent("medium", -80, 0) === "full", "pulling up from medium opens the full sheet");
assert(resolveSheetDetent("medium", -10, -0.8) === "full", "a flick up from medium opens the full sheet");
assert(resolveSheetDetent("medium", 80, 0) === "closed", "pulling down from medium dismisses");
assert(resolveSheetDetent("medium", 12, 0.7) === "closed", "a flick down from medium dismisses");
assert(resolveSheetDetent("medium", 12, 0) === "medium", "a short drag stays at medium");

assert(resolveSheetDetent("full", 80, 0.2) === "medium", "pulling down from full returns to medium");
assert(resolveSheetDetent("full", 40, 1.2) === "closed", "a fast flick down from full dismisses");
assert(resolveSheetDetent("full", 8, 0) === "full", "a short drag stays full");
assert(resolveSheetDetent("full", -90, 0) === "full", "pulling up from full stays full");

assert(isTap(0) && isTap(TAP_MOVEMENT_PX - 0.1), "movement inside the threshold is a tap");
assert(!isTap(TAP_MOVEMENT_PX) && !isTap(24), "a longer move is a scroll, not a tap");

assert(pointerVelocity([]) === 0, "no samples have no velocity");
assert(pointerVelocity([{ y: 0, t: 0 }, { y: 40, t: 50 }]) === 0.8, "velocity is pixels per millisecond");

const tall = sheetLayout(800, 0, 2000);
assert(tall.topInset === 10, "full sheet sits 10px below a zero safe area");
assert(tall.full === 790, "full height is the viewport minus that inset");
assert(tall.medium === 360, "medium is 45% of the viewport when content is taller");
assert(tall.mediumOffset === 430, "medium offset reveals only the medium height");

const withSafe = sheetLayout(800, 47, 2000);
assert(withSafe.topInset === 57, "full inset includes the safe area plus 10px");

const short = sheetLayout(800, 0, 40);
assert(short.medium < tall.medium, "a short entry uses its content height");
assert(short.medium === 52 + 40, "short medium height is the header plus the body");

const unmeasured = sheetLayout(812, 0, null);
assert(unmeasured.medium === Math.round(812 * 0.45), "before measurement the sheet uses the medium fraction");

console.log("Sheet motion checks passed.");
