import type { ReaderNaming } from "./reader-names";
import type { TraditionId } from "./tradition-browse";

export const BROWSE_TRADITION_CHOICES = [
  {value:"",label:"Not set · use personal preference"},
  {value:"judaism",label:"Judaism"},
  {value:"christianity",label:"Christianity"},
] as const;
export function parseBrowseTradition(value: unknown): TraditionId | null {
  return value === "judaism" || value === "christianity" ? value : null;
}

/** Book export inherits an explicitly chosen project religion before personal reader settings. */
export function projectExportNaming(projectTradition: unknown, personal: ReaderNaming): ReaderNaming {
  const tradition = parseBrowseTradition(projectTradition);
  return tradition === "judaism" ? "jewish" : tradition === "christianity" ? "christian" : personal;
}
