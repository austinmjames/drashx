"use client";

import { CreditRoleAutocomplete } from "./credit-role-autocomplete";
import { ChevronDown, ChevronUp, Plus, RotateCcw, X } from "lucide-react";
import { useEffect, useRef } from "react";
import type { CreditCatalog } from "@/lib/publication-credits";
import { accountControlClass, accountSecondaryButtonClass } from "@/app/components/account-fields";
import {
  EXPORT_CREDIT_LIMIT,
  EXPORT_CREDIT_NAME_LIMIT,
  creditRoleFromText, creditRoleSuggestions, editableCreditRole,
  type ExportCredit,
} from "@/lib/export-credits";

const input = `${accountControlClass} min-w-0`;


export function ExportCreditsFields({ credits, onChange, catalog, canManage=true, onRemove, restore }: {
  credits: readonly ExportCredit[];
  onChange: (credits: ExportCredit[]) => void;
  catalog?:CreditCatalog|null;
  canManage?:boolean;
  onRemove?:(index:number)=>void;
  restore?:()=>void;
}) {
  const nameInputs = useRef<(HTMLInputElement | HTMLButtonElement | null)[]>([]);
  const add = useRef<HTMLButtonElement>(null);
  const focus = useRef<number | "add" | null>(null);

  useEffect(() => {
    if (focus.current === "add") add.current?.focus();
    else if (typeof focus.current === "number") nameInputs.current[focus.current]?.focus();
    focus.current = null;
  }, [credits]);

  const candidateLookup=new Map(catalog?.candidates.map(c=>[c.id,c])??[]);
  const manualCount=credits.filter(c=>!c.contributorId).length;
  const suggestions=creditRoleSuggestions(credits);
  const move=(index:number,delta:number)=>{
    const target=index+delta;if(target<0||target>=credits.length||!canManage)return;
    const rows=[...credits];[rows[index],rows[target]]=[rows[target],rows[index]];
    focus.current=target;onChange(rows);
  };
  function update(index: number, credit: ExportCredit) {
    onChange(credits.map((row, i) => i === index ? credit : row));
  }

  return (
    <div className="grid min-w-0 gap-3">
      <p className="text-sm text-fg-secondary">{catalog?.enabled?"Contributors are included by default. Approved Credit names appear first, then permitted usernames. An unapproved name cannot print.":"Enter names and roles as you want them to appear in the PDF."}</p>
      {!canManage&&<p className="text-xs text-fg-secondary">Only the project owner can change contributor credit choices.</p>}
      {!!catalog?.unknownArticles&&<p role="status" className="text-xs text-fg-secondary">{catalog.unknownArticles} existing {catalog.unknownArticles===1?"article has":"articles have"} no reliable author record. Add manual credits if appropriate.</p>}
      {!!catalog?.overflow&&<p role="alert" className="text-xs text-status-error">This project has more contributors than one export can list automatically. Review the listed contributors and add appropriate manual credits.</p>}
      {credits.length > 0 && <ol aria-label="Credits in print order" className="grid min-w-0 divide-y divide-border-subtle">
        {credits.map((credit, index) => (
          <li key={credit.contributorId??"manual-"+index} className="py-2">
            <fieldset className="grid min-w-0 grid-cols-[minmax(0,1fr)_2.75rem] gap-2 sm:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_2.75rem]">
              <legend className="sr-only">Credit {index + 1}</legend>
              {credit.contributorId?<div className="col-span-2 grid min-w-0 gap-1 text-xs sm:col-span-1">
                <span className="font-medium">Contributor name</span>
                <bdi className="min-h-11 rounded-lg bg-md-surface-high px-3 py-2.5 text-sm font-medium wrap-anywhere">{credit.name||"Pending approved credit"}</bdi>
                {!credit.name&&<span role="status" className="text-xs text-fg-secondary">{candidateLookup.get(credit.contributorId)?.label?<>@{candidateLookup.get(credit.contributorId)?.label} · </>:null}Ask them to set Credit in Profile, or remove this row.</span>}
              </div>:<label className="col-span-2 grid min-w-0 gap-1 text-xs font-medium sm:col-span-1">Name
                <input ref={node => { nameInputs.current[index] = node; }}
                  value={credit.name} autoComplete="name" className={input} maxLength={EXPORT_CREDIT_NAME_LIMIT} readOnly={!canManage}
                  onChange={e => update(index, { ...credit, name: e.target.value })} />
              </label>}
              <div className="grid min-w-0 gap-1 text-xs font-medium"><span>Role</span>
                {canManage?<CreditRoleAutocomplete label={`Credit ${index + 1} role`} value={editableCreditRole(credit)} suggestions={suggestions}
                  onChange={value=>update(index,{...credit,...creditRoleFromText(value)})}
                  onCommit={value=>update(index,{...credit,customRole:undefined,...creditRoleFromText(value,true)})}/>:<span className="text-sm">{editableCreditRole(credit)}</span>}
              </div>
              {canManage&&<button ref={node=>{if(credit.contributorId)nameInputs.current[index]=node;}} type="button" aria-label={`Remove credit ${index + 1}`} title="Remove credit"
                className="inline-flex size-11 items-center justify-center self-end rounded-full text-fg-secondary hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring"
                onClick={() => {
                  focus.current = credits.length > 1 ? Math.min(index, credits.length - 2) : "add";
                  if(onRemove)onRemove(index);else onChange(credits.filter((_, i) => i !== index));
                }}><X aria-hidden="true" className="size-4" /></button>}
            </fieldset>
            {canManage&&credits.length>1&&<div className="flex justify-end gap-1">
              <button type="button" aria-label={`Move credit ${index+1} up`} disabled={index===0} onClick={()=>move(index,-1)} className="size-11 inline-flex items-center justify-center rounded-full text-fg-secondary hover:bg-md-surface-high disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-focus-ring"><ChevronUp aria-hidden="true" className="size-4"/></button>
              <button type="button" aria-label={`Move credit ${index+1} down`} disabled={index===credits.length-1} onClick={()=>move(index,1)} className="size-11 inline-flex items-center justify-center rounded-full text-fg-secondary hover:bg-md-surface-high disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-focus-ring"><ChevronDown aria-hidden="true" className="size-4"/></button>
            </div>}
          </li>
        ))}
      </ol>}
      {canManage&&<div className="flex flex-wrap gap-2"><button ref={add} type="button" className={`${accountSecondaryButtonClass} w-fit disabled:opacity-50`}
        disabled={manualCount >= EXPORT_CREDIT_LIMIT} onClick={() => {
          focus.current = credits.length;
          onChange([...credits, { name: "", role: "author" }]);
        }}><Plus aria-hidden="true" className="size-4" /> Add Credit</button>{restore&&<button type="button" className={accountSecondaryButtonClass} onClick={restore}><RotateCcw className="size-4" aria-hidden="true"/>Restore contributor defaults</button>}</div>}
      {manualCount >= EXPORT_CREDIT_LIMIT && <p role="status" className="text-sm text-fg-secondary">You can add up to {EXPORT_CREDIT_LIMIT} manual credits.</p>}
    </div>
  );
}
