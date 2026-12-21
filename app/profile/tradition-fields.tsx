"use client";

import { SelectMenu } from "@/app/components/select-menu";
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
    <div className={label}><span>Religion</span><SelectMenu fullWidth label="Religion" name="religion_option" value={choice}
      options={[{value:"",label:"Prefer not to say"},...religionChoices.map(value=>({value,label:value})),{value:"Other",label:"Other"}]}
      onChange={value=>{setChoice(value);setDenom("");}}/></div>
    {choice==="Other"&&<label className={label}>Your religion<input name="religion_other" className={field} maxLength={80} required defaultValue={preset==="Other"?religion:""}/></label>}
    {choice&&<label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" name="show_religion" defaultChecked={showReligion}/> Show religion when published</label>}
    {permitsDenomination(choice)&&<>
      <div className={label}><span>Denomination or tradition</span><SelectMenu fullWidth label="Denomination or tradition" name="denomination_option" value={denom}
        options={[{value:"",label:"Prefer not to say"},...choices.map(value=>({value,label:value})),{value:"Other",label:"Other"}]}
        onChange={setDenom}/></div>
      {denom==="Other"&&<label className={label}>Your denomination or tradition<input name="denomination_other" className={field} maxLength={100} required defaultValue={choice===preset&&initialDenomination==="Other"?denomination:""}/></label>}
      {denom&&<label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" name="show_denomination" defaultChecked={showDenomination}/> Show denomination when published</label>}
    </>}
  </>;
}
