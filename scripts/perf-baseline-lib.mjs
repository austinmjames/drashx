// Claude (#452): pure helpers for the local performance baseline. No browser, no network.
// Lab numbers are a proxy. Field metrics (real p75 LCP/INP/CLS) are never reported as PASS from here.

export const TARGETS = { lcpMs: 2500, cls: 0.1, inpMs: 200 };

export function median(values) {
  const sorted = values.filter(value => Number.isFinite(value)).sort((a, b) => a - b);
  if (!sorted.length) return null;
  const mid = sorted.length >> 1;
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

// Resource type -> bucket used in the report.
export function bucketOf(type) {
  if (type === "Script") return "js";
  if (type === "Stylesheet") return "css";
  if (type === "Font") return "font";
  if (type === "Image") return "image";
  if (type === "Document") return "document";
  return "other";
}

export function transferByBucket(resources) {
  const totals = { js: 0, css: 0, font: 0, image: 0, document: 0, other: 0 };
  const counts = { js: 0, css: 0, font: 0, image: 0, document: 0, other: 0 };
  for (const resource of resources) {
    const bucket = bucketOf(resource.type);
    totals[bucket] += Math.max(0, resource.bytes || 0);
    counts[bucket] += 1;
  }
  return { totals, counts };
}

// Lab verdict for one metric. Missing data is NOT MEASURED, never PASS.
export function verdict(value, limit) {
  if (value === null || value === undefined || !Number.isFinite(value)) return "NOT MEASURED";
  return value < limit ? "PASS" : "FAIL";
}

// Collapse repeated runs of one (route, width, theme, load) cell into medians.
export function summarizeCell(runs) {
  const pick = key => median(runs.map(run => run[key]));
  const lcpMs = pick("lcpMs"), cls = pick("cls");
  return {
    runs: runs.length,
    ttfbMs: pick("ttfbMs"), fcpMs: pick("fcpMs"), lcpMs, cls,
    longTaskMs: pick("longTaskMs"), longTasks: pick("longTasks"),
    requests: pick("requests"), domNodes: pick("domNodes"), heapMb: pick("heapMb"),
    jsBytes: median(runs.map(run => run.bytes.js)), cssBytes: median(runs.map(run => run.bytes.css)), fontBytes: median(runs.map(run => run.bytes.font)),
    imageBytes: median(runs.map(run => run.bytes.image)), documentBytes: median(runs.map(run => run.bytes.document)),
    overflow: runs.some(run => run.overflow),
    errors: runs.reduce((sum, run) => sum + run.errors, 0),
    lcp: verdict(lcpMs, TARGETS.lcpMs),
    clsVerdict: verdict(cls, TARGETS.cls),
    // Interaction latency needs real input events; this harness does not simulate them.
    inp: "NOT MEASURED",
  };
}

// Rank cells by how far the worst measured metric is over its target, worst first.
export function rank(cells) {
  const score = cell => Math.max(
    cell.lcpMs === null ? 0 : cell.lcpMs / TARGETS.lcpMs,
    cell.cls === null ? 0 : cell.cls / TARGETS.cls,
  ) + (cell.overflow ? 10 : 0);
  return [...cells].sort((a, b) => score(b) - score(a) || `${a.route}${a.width}`.localeCompare(`${b.route}${b.width}`));
}

const kb = bytes => bytes === null || bytes === undefined ? "n/a" : (bytes / 1024).toFixed(0);
const ms = value => value === null || value === undefined ? "n/a" : Math.round(value);

export function markdownTable(cells) {
  const lines = [
    "| Route | Width | Theme | Load | LCP ms | CLS | TTFB ms | JS KB | Font KB | Req | Long task ms | LCP | CLS | INP | Overflow |",
    "|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|",
  ];
  for (const cell of cells) {
    lines.push(`| ${cell.route} | ${cell.width} | ${cell.theme} | ${cell.load} | ${ms(cell.lcpMs)} | ${cell.cls === null ? "n/a" : cell.cls.toFixed(3)} | ${ms(cell.ttfbMs)} | ${kb(cell.jsBytes)} | ${kb(cell.fontBytes)} | ${ms(cell.requests)} | ${ms(cell.longTaskMs)} | ${cell.lcp} | ${cell.clsVerdict} | ${cell.inp} | ${cell.overflow ? "YES" : "no"} |`);
  }
  return lines.join("\n");
}
