import { Search,Globe2 } from "lucide-react";
import { PublicPortfolio } from "@/app/components/profile-portfolio";
import { accountButtonClass,accountControlClass,accountSecondaryButtonClass } from "@/app/components/account-fields";
import { PendingSubmitButton } from "@/app/components/pending-submit-button";
import { PortfolioWorkPicker } from "./portfolio-work-picker";
import type { PortfolioState } from "@/lib/profile-portfolio";
import { ProfileVisibilitySwitch } from "../profile-visibility-switch";
import { saveProfilePortfolio } from "./portfolio-action";
export function PortfolioPanel({state,query}:{state:PortfolioState;query:string}){
 const hasPublic=state.showWorks||state.showProjects||state.showCommentary||state.showArticles;
 if(!state.enabled&&!hasPublic&&!state.selected.length)return null;
 const visibleSelected=state.selected.flatMap(id=>{const work=state.candidates.find(row=>row.id===id);return work?[work]:[];});
 return <section aria-labelledby="portfolio-settings" className="grid min-w-0 gap-3 rounded-2xl bg-md-surface-container p-4">
 <h2 id="portfolio-settings" className="flex items-center gap-2 text-lg font-semibold"><Globe2 className="size-4" aria-hidden="true"/> Portfolio settings</h2>
 <p className="text-sm text-fg-secondary">Choose which of your approved public works appear on your profile. Your selections and any opted-in totals appear publicly only while your profile is public. Private writing is never included.</p>
 {state.enabled?<>
 <form action="/profile/publications" className="flex min-w-0 gap-2" role="search"><label className="min-w-0 flex-1"><span className="sr-only">Search approved works</span><input name="q" type="search" defaultValue={query} className={accountControlClass+" w-full min-w-0"} placeholder="Search approved works" maxLength={100}/></label><button className={accountSecondaryButtonClass} type="submit"><Search aria-hidden="true" className="size-4"/> Search</button></form>
 <form action={saveProfilePortfolio} className="grid min-w-0 gap-3"><input type="hidden" name="revision" value={state.revision}/>
 <div className="grid gap-1"><ProfileVisibilitySwitch name="showWorks" label="Show selected published works" checked={state.showWorks} grouped/>
 <ProfileVisibilitySwitch name="showProjects" label="Show count of projects with my published work" checked={state.showProjects} grouped/>
 <ProfileVisibilitySwitch name="showCommentary" label="Show count of my published commentary" checked={state.showCommentary} grouped/>
 <ProfileVisibilitySwitch name="showArticles" label="Show count of my published articles" checked={state.showArticles} grouped/></div>
 <p className="text-xs text-fg-secondary">Published translation totals are unavailable until translations can be independently published.</p>
 <PortfolioWorkPicker key={state.revision+":"+query} works={state.candidates} selected={state.selected}/>
 {state.selected.length>visibleSelected.length&&<p className="text-xs text-fg-secondary">Some previously selected works are no longer public. They are omitted and removed on the next save.</p>}
 <label className="flex min-h-11 items-start gap-2 text-sm"><input name="consent" type="checkbox" value="yes" className="size-4 shrink-0 mt-1"/> I approve displaying my selected works and opted-in public totals on my public profile.</label>
 <PendingSubmitButton className={accountButtonClass+" justify-self-start"} pendingLabel="Saving portfolio…">Save portfolio</PendingSubmitButton></form>
 {(hasPublic)&&<div className="grid gap-1"><p className="text-xs font-medium text-fg-secondary">Saved portfolio preview</p><PublicPortfolio value={{works:state.showWorks?visibleSelected:[],projects:state.showProjects?state.eligible.projects:null,commentary:state.showCommentary?state.eligible.commentary:null,articles:state.showArticles?state.eligible.articles:null}}/></div>}
 </>:<p className="text-sm text-fg-secondary">Public portfolio settings are temporarily unavailable. You can still hide the portfolio and public totals.</p>}
 {(hasPublic||state.selected.length>0)&&<form action={saveProfilePortfolio}><input type="hidden" name="revision" value={state.revision}/><input type="hidden" name="mode" value="hide"/><PendingSubmitButton className={accountSecondaryButtonClass} pendingLabel="Hiding…">Hide portfolio and public totals</PendingSubmitButton></form>}
 </section>;
}
