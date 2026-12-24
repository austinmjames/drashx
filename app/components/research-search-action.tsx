import { LoaderCircle, Search } from "lucide-react";
import { actionButtonClass } from "./action-button";

/** Shared search affordance for standalone research tools. Keep the action
 * width and accessible name stable; users may refine an in-flight query. */
export function ResearchSearchAction({busy=false}:{busy?:boolean}){
  const Icon=busy?LoaderCircle:Search;
  return <>
    <button type="submit" data-research-search-action aria-busy={busy||undefined} className={actionButtonClass("primary")}>
      <Icon className={"size-4 shrink-0"+(busy?" motion-safe:animate-spin":"")} aria-hidden="true"/> Search
    </button>
    <span role="status" aria-live="polite" className="sr-only">{busy?"Searching…":""}</span>
  </>;
}
