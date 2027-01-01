import Link from "next/link";
import { actionButtonClass } from "@/app/components/action-button";
import { segmentClass,segmentTrackClass } from "@/app/components/segment-class";
import { DisclosureSummary } from "@/app/components/disclosure-summary";
import { StatusNotice } from "@/app/components/status-notice";
import { adminRange, type CohortOverview, type ActivityKey, type GrowthPoint } from "@/lib/admin-overview";

import {InternalAccounts} from "./internal-accounts";
import type {InternalAccounts as Accounts} from "@/lib/admin-internal-accounts";
import type { FeatureAnalytics } from "@/lib/admin-analytics-report";

type Range=ReturnType<typeof adminRange>;
const labels:Record<ActivityKey,string>={commentary:"Commentary",likes:"Likes",posts:"Project posts",replies:"Replies and discussion",translations:"Edited verses",articles:"Articles",projects:"Projects",maps:"Saved maps",timelines:"Saved timelines"};
const activityOrder:ActivityKey[]=["commentary","likes","posts","replies","translations"];
const fmt=(num:number)=>num.toLocaleString("en-US");
const dayLabel=(day:string)=>new Date(day+"T00:00:00Z").toLocaleDateString("en-US",{month:"short",day:"numeric",timeZone:"UTC"});

function Stat({label,value,detail,className=""}:{label:string;value:number;detail:string;className?:string}){
 return <div className={`grid min-w-0 gap-1 rounded-2xl bg-md-surface-container px-4 py-3 ${className}`}><dt className="text-sm font-medium text-fg-secondary">{label}</dt><dd className="text-3xl font-semibold tabular-nums" data-stat={label}>{fmt(value)}</dd><dd className="text-xs text-fg-secondary">{detail}</dd></div>;
}

/** No chart dependency, no account data; the data table is an accessible alternative. */
function GrowthChart({series}:{series:GrowthPoint[]}){
 // Keep at most 28 readable groups on phone; exact daily values stay in the table.
 const stride=Math.max(1,Math.ceil(series.length/28));
 const groups=Array.from({length:Math.ceil(series.length/stride)},(_,i)=>{
   const points=series.slice(i*stride,(i+1)*stride);
   return {first:points[0].day,last:points.at(-1)!.day,registered:points.reduce((n,p)=>n+p.registered,0),confirmed:points.reduce((n,p)=>n+p.confirmed,0)};
 });
 const max=Math.max(1,...groups.flatMap(p=>[p.registered,p.confirmed]));
 const step=Math.max(1,Math.ceil(max/4)),ceiling=step*4;
 return <div className="grid gap-3">
  <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-fg-secondary"><span className="flex items-center gap-2"><span className="size-3 rounded-sm bg-md-primary" aria-hidden="true"/>Registrations</span><span className="flex items-center gap-2"><span className="size-3 rounded-sm border-2 border-fg-secondary" aria-hidden="true"/>Email confirmations</span></div>
  {stride>1&&<p className="text-xs text-fg-secondary">Chart groups up to {stride} days at a time. Daily counts are below.</p>}
  <div role="img" aria-label="Registrations and email confirmations during selected range. Exact daily counts are in the data table below." className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] gap-x-2 gap-y-1" data-admin-growth-chart>
    <div className="flex h-40 flex-col justify-between text-end text-xs tabular-nums text-fg-secondary sm:h-52" aria-hidden="true">{[4,3,2,1,0].map(i=><span key={i}>{fmt(i*step)}</span>)}</div>
    <div className="relative h-40 min-w-0 sm:h-52" aria-hidden="true">
      <div className="pointer-events-none absolute inset-0 flex flex-col justify-between">{[0,1,2,3,4].map(i=><span key={i} className="border-t border-border-subtle"/>)}</div>
      <div className="absolute inset-0 flex items-end gap-px sm:gap-1">{groups.map(group=><div key={group.first} className="flex h-full min-w-0 flex-1 items-end justify-center gap-px" title={`${dayLabel(group.first)}${group.last!==group.first?" – "+dayLabel(group.last):""}: ${group.registered} registered, ${group.confirmed} confirmed`}>
        <div className="max-w-5 min-w-0 flex-1 rounded-t-sm bg-md-primary" style={{height:`${100*group.registered/ceiling}%`}}/>
        <div className={`max-w-5 min-w-0 flex-1 rounded-t-sm ${group.confirmed?"border border-fg-secondary bg-fg-secondary/15":""}`} style={{height:`${100*group.confirmed/ceiling}%`}}/>
      </div>)}</div>
    </div>
    <div/><div className="flex justify-between gap-2 text-xs text-fg-secondary" aria-hidden="true"><span>{dayLabel(series[0].day)}</span>{series.length>2&&<span>{dayLabel(series[Math.floor(series.length/2)].day)}</span>}<span>{dayLabel(series.at(-1)!.day)}</span></div>
  </div>
  <details className="min-w-0"><DisclosureSummary>View daily counts</DisclosureSummary><div role="region" aria-label="Daily counts" tabIndex={0} className="max-h-96 overflow-auto focus-visible:outline-2 focus-visible:outline-focus-ring">
   <table className="w-full text-start text-sm"><caption className="sr-only">Daily registrations and email confirmations (UTC)</caption><thead className="sticky top-0 bg-canvas text-fg-secondary"><tr><th scope="col" className="py-2 text-start">Date</th><th scope="col" className="px-2 text-end">Registered</th><th scope="col" className="px-2 text-end">Confirmed</th></tr></thead>
   <tbody>{series.map(p=><tr key={p.day} className="border-t border-border-subtle"><th scope="row" className="py-2 text-start font-normal">{p.day}</th><td className="px-2 text-end tabular-nums">{fmt(p.registered)}</td><td className="px-2 text-end tabular-nums">{fmt(p.confirmed)}</td></tr>)}</tbody></table></div></details>
 </div>;
}

function UsageList({rows}:{rows:{label:string;count:number}[]}){
 const highest=Math.max(1,...rows.map(row=>row.count));
 return <ol className="grid min-w-0 gap-3 rounded-2xl bg-md-surface-container p-4">{rows.map(row=><li key={row.label} className="grid min-w-0 gap-1"><div className="flex items-center justify-between gap-3 text-sm"><span>{row.label}</span><span className="font-medium tabular-nums">{fmt(row.count)}</span></div><div className="h-2 overflow-hidden rounded-full bg-md-surface-high" aria-hidden="true"><div className="h-full rounded-full bg-md-primary" style={{width:`${100*row.count/highest}%`}}/></div></li>)}</ol>;
}
export function AdminOverviewPanel({range,data,analytics,excludeInternal,accounts}:{range:Range;data:CohortOverview|null;analytics:FeatureAnalytics;excludeInternal:boolean;accounts:Accounts|null}){
 const today=new Date().toISOString().slice(0,10);
 const cohortSuffix=excludeInternal?"&cohort=external":"";
 const rangeQuery=range.preset!==null?`period=${range.preset}`:`from=${range.from}&to=${range.to}`;
 const rankings=data?(Object.keys(labels) as ActivityKey[]).filter(key=>!excludeInternal||!["maps","timelines"].includes(key)).sort((a,b)=>data.activity[b].range-data.activity[a].range||labels[a].localeCompare(labels[b])):[];

 return <section aria-label="Admin overview" className="grid min-w-0 gap-5">
  <div className="grid gap-2">
   <nav className={`${segmentTrackClass} grid grid-cols-4 w-full max-w-md`} aria-label="Date range presets">{[7,30,90,365].map(days=><Link key={days} prefetch={false} href={`/admin?period=${days}${cohortSuffix}`} aria-current={range.preset===days&&!range.invalid?"page":undefined}
    className={`${segmentClass} max-sm:px-1`}>{days===365?"1 year":`${days} days`}</Link>)}</nav>
   <p className="text-xs text-fg-secondary">{range.from} – {range.to} (UTC, inclusive)</p>
   <details open={range.preset===null||range.invalid?true:undefined} className="min-w-0">
    <DisclosureSummary>Custom date range</DisclosureSummary>
    <form action="/admin" method="get" className="mt-2 flex min-w-0 flex-wrap items-end gap-2" aria-label="Custom date range">
     {excludeInternal&&<input type="hidden" name="cohort" value="external"/>}
     <label className="grid min-w-0 flex-1 basis-32 gap-1 text-xs font-medium text-fg-secondary">From <input required type="date" name="from" defaultValue={range.from} max={today} min="2000-01-01" className="min-h-11 w-full min-w-0 rounded-xl border border-border-control bg-surface px-3 text-sm text-fg-primary"/></label>
     <label className="grid min-w-0 flex-1 basis-32 gap-1 text-xs font-medium text-fg-secondary">To <input required type="date" name="to" defaultValue={range.to} max={today} min="2000-01-01" className="min-h-11 w-full min-w-0 rounded-xl border border-border-control bg-surface px-3 text-sm text-fg-primary"/></label>
     <button type="submit" className={actionButtonClass("primary")}>Apply</button>
    </form>
    <p className="mt-1 text-xs text-fg-secondary">Custom ranges up to 366 days, including both dates.</p>
   </details>
   {range.invalid&&<StatusNotice tone="warning">Choose a valid date range of up to 366 days. The default range is shown.</StatusNotice>}
  </div>
  <nav aria-label="Reporting cohort" className={`${segmentTrackClass} grid grid-cols-2 max-w-md`}>
   <Link prefetch={false} href={`/admin?${rangeQuery}`} aria-current={!excludeInternal?"page":undefined} className={`${segmentClass} max-sm:px-1`}>All accounts</Link>
   <Link prefetch={false} href={`/admin?${rangeQuery}&cohort=external`} aria-current={excludeInternal?"page":undefined} className={`${segmentClass} max-sm:px-1`}>Exclude internal/test</Link>
  </nav>
  <InternalAccounts accounts={accounts}/>
  {!data?<StatusNotice tone="error" retry>Overview could not be loaded.</StatusNotice>:<>
   <section aria-labelledby="admin-user-growth" className="grid min-w-0 gap-3">
    <h2 id="admin-user-growth" className="text-lg font-semibold">Users and projects</h2>
    <dl className="grid min-w-0 grid-cols-2 gap-2 sm:grid-cols-3">
      <Stat label="Registered users" value={data.registeredTotal} detail={`${fmt(data.registeredInRange)} registered in range`}/>
      <Stat label="Email confirmed" value={data.confirmedTotal} detail={`${fmt(data.confirmedInRange)} confirmed in range`}/>
      <Stat label="Total projects" value={data.activity.projects.total} detail={`${fmt(data.activity.projects.range)} created in range`} className="col-span-2 sm:col-span-1"/>
    </dl>
    <p className="text-xs text-fg-secondary">{excludeInternal?`Excludes ${fmt(data.internalCount)} marked internal/test account(s). Other accounts are not independently verified as external; retained projects use their current owner.`:`Totals include all current accounts and retained projects (${fmt(data.internalCount)} accounts marked internal/test).`} Confirmations use the confirmation date, not the registration date.</p>
    <div className="min-w-0 rounded-2xl border border-border-subtle bg-canvas p-3"><GrowthChart series={data.series}/></div>
   </section>
   <section aria-labelledby="admin-activity-heading" className="grid min-w-0 gap-3">
    <h2 id="admin-activity-heading" className="text-lg font-semibold">Activity</h2>
    <dl className="grid min-w-0 grid-cols-2 gap-2 sm:grid-cols-3">{activityOrder.map(key=><Stat key={key} label={labels[key]} value={data.activity[key].range} detail={`${fmt(data.activity[key].total)} total${data.activity[key].undated?` · ${fmt(data.activity[key].undated)} undated`:""}`}/>)}</dl>
    <p className="text-xs text-fg-secondary">Counts use currently retained records. Edited verses use their latest save; repeated edits are not counted separately. Older undated likes and posts are included in totals only. {excludeInternal&&"Records without a retained author or actor are omitted, rather than guessed. Classifications use the current account flags."}</p>
   </section>
   <section aria-labelledby="admin-popular-heading" className="grid min-w-0 gap-3">
    <h2 id="admin-popular-heading" className="text-lg font-semibold">Most-used features</h2>
    {excludeInternal?<p className="rounded-2xl bg-md-surface-container px-4 py-3 text-sm text-fg-secondary">Visitor reports cannot reliably exclude internal accounts. Only attributed saved activity is shown for this cohort.</p>:analytics.status==="ready"?<div className="grid gap-3">
     <h3 className="text-sm font-semibold">Consented feature visits</h3>
     <p className="text-xs text-fg-secondary">Google Analytics page-kind counts, not unique visitors. Reporting dates follow {analytics.timeZone??"the Analytics property timezone"}; recent counts can be delayed.{analytics.limited?" Some counts are limited or sampled.":""}</p>
     {analytics.visits.length?<UsageList rows={analytics.visits}/>:<p className="text-sm text-fg-secondary">No consented visits reported for this range.</p>}
     {analytics.actions.length>0&&<><h3 className="text-sm font-semibold">Consented feature interactions</h3><UsageList rows={analytics.actions}/></>}
    </div>:analytics.status==="unconfigured"?<p className="rounded-2xl bg-md-surface-container px-4 py-3 text-sm text-fg-secondary">Google Analytics reporting is not connected to this dashboard. Saved activity is available below.</p>:<StatusNotice tone="warning">Consented analytics reports could not be loaded. Saved activity is available below.</StatusNotice>}
    <h3 className="text-sm font-semibold">Saved activity</h3>
    <p className="text-sm text-fg-secondary">Ranked by recorded saved actions in the selected range, not clicks or unique visitors.</p>
    {rankings.every(key=>data.activity[key].range===0)?<p className="rounded-2xl bg-md-surface-container p-4 text-sm text-fg-secondary">No recorded activity in this date range.</p>:
    <UsageList rows={rankings.filter(key=>data.activity[key].range>0).map(key=>({label:labels[key],count:data.activity[key].range}))}/>}
    <p className="text-xs text-fg-secondary">{excludeInternal?"Saved maps and timelines lack creator attribution and are not ranked. Other unattributed historical records are omitted.":"Map and timeline usage uses the latest saved record."} Saved activity is not a count of every visit or click. No new analytics tracking is enabled.</p>
   </section>
  </>}
 </section>;
}
