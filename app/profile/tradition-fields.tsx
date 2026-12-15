"use client";

import { useState } from "react";
import { accountControlClass as field } from "@/app/components/account-fields";
import { permitsDenomination, religionChoices, religionDenominations } from "@/lib/profile-options";

const label="grid gap-1 text-sm font-medium";
export function TraditionFields({religion,denomination,showReligion,showDenomination}:{religion:string;denomination:string;showReligion:boolean;showDenomination:boolean}) {
  const preset=religionChoices.includes(religion)?religion:religion?"Other":"";
  const [choice,setChoice]=useState(preset);
  const initialDenomination=!denomination?"":(religionDenominations[preset]??[]).includes(denomination)?denomination:"Other";
  const [denom,setDenom]=useState(initialDenomination);
  const choices=religionDenominations[choice]??[];
  return <>
    <label className={label}>Religion<select className={field} name="religion_option" value={choice} onChange={e=>{setChoice(e.target.value);setDenom("");}}>
      <option value="">Prefer not to say</option>{religionChoices.map(item=><option key={item}>{item}</option>)}<option>Other</option>
    </select></label>
    {choice==="Other"&&<label className={label}>Your religion<input name="religion_other" className={field} maxLength={80} required defaultValue={preset==="Other"?religion:""}/></label>}
    {choice&&<label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" name="show_religion" defaultChecked={showReligion}/> Show religion when published</label>}
    {permitsDenomination(choice)&&<>
      <label className={label}>Denomination or tradition<select className={field} name="denomination_option" value={denom} onChange={e=>setDenom(e.target.value)}>
        <option value="">Prefer not to say</option>{choices.map(item=><option key={item}>{item}</option>)}<option>Other</option>
      </select></label>
      {denom==="Other"&&<label className={label}>Your denomination or tradition<input name="denomination_other" className={field} maxLength={100} required defaultValue={choice===preset&&initialDenomination==="Other"?denomination:""}/></label>}
      {denom&&<label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" name="show_denomination" defaultChecked={showDenomination}/> Show denomination when published</label>}
    </>}
  </>;
}
