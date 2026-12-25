import { IconAction } from "./icon-action";

/** Shared search button for standalone research tools. It stays usable while a
 * search runs, so people may refine an in-flight query. */
export function ResearchSearchAction({busy=false}:{busy?:boolean}){
  return <IconAction action="search" label="Search" pending={busy} pendingLabel="Searching…" keepEnabled/>;
}
