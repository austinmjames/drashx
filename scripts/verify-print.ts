import { defaultsForExport, hasPrintableChapter } from "../lib/project-export-options";
import { sectionsForPrint } from "../lib/project-export-content";
import {
  KDP_HARDCOVER_TRIMS,
  KDP_MINIMAL_GUTTER_INK_ALLOWANCE_IN,
  PRINT_PRESET,
  hardcoverMargins,
  hardcoverPageCountWarning,
  hardcoverPreset,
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
assert(hardcoverPageCountWarning(551)?.includes("at most 550") === true, "long volume warning");
assert(hardcoverPageCountWarning(200) === null, "a legal volume has no warning");
assert(hardcoverMargins(200).outsideIn === 0.5, "outside margin");
assert(hardcoverMargins(200).bleedIn === 0, "text interior has no bleed");

for (const [index, trim] of KDP_HARDCOVER_TRIMS.entries()) {
  for (const [pages, band] of [[75,0],[150,0],[151,1],[300,1],[301,2],[500,2],[501,3],[550,3]]) {
    const standard = hardcoverPreset(index, "standard", pages);
    const minimal = hardcoverPreset(index, "minimal", pages);
    for (const preset of [standard,minimal]) {
      assert(preset.widthIn === trim.widthIn && preset.heightIn === trim.heightIn, "chosen trim dimensions");
      assert(preset.bleedIn === 0, "all hardcover layouts are no-bleed");
    }
    assert(standard.outsideIn === 0.75 && standard.topIn === 0.75 && standard.bottomIn === 0.85, "roomier standard margin");
    assert(standard.gutterIn === [0.85,0.95,1.05,1.15][band], "standard gutter step");
    assert(minimal.outsideIn === 0.5 && minimal.topIn === 0.5 && minimal.bottomIn === 0.5, "minimal top, outside and bottom");
    assert(minimal.gutterIn === [0.375,0.5,0.625,0.75][band] + KDP_MINIMAL_GUTTER_INK_ALLOWANCE_IN, "minimal gutter step");
  }
}

console.log("Verified five KDP hardcover trims, both margin presets and all gutter bands.");


const chapter = { book:{ id:1,title:"Genesis",chapterCount:1,sort:1,work:1,language:"he" }, number:1,
  chapterIntros:[{ title:"Audit introduction", body:"Article without a verse note." }], verses:[] };
const settings = { ...defaultsForExport("Audit", [1]), original:false, translation:false, commentary:true, annotatedOnly:true };
assert(hasPrintableChapter(chapter, settings), "article-only chapter should export");
assert(hasPrintableChapter(chapter, {...settings, commentary:false}), "selected articles print independently of verse commentary");
assert(!hasPrintableChapter({...chapter,chapterIntros:[]}, settings), "empty chapter should not export");
const sections = sectionsForPrint({title:"Audit",chapters:[chapter],matter:[],notices:[]},settings);
assert(sections.some(s=>s.blocks.some(b=>b.html.includes("Audit introduction"))), "chapter article included in output");
