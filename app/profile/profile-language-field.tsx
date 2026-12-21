"use client";
import {useState} from "react";
import {SelectMenu} from "@/app/components/select-menu";
import {profileLanguages} from "@/lib/profile-options";

export function ProfileLanguageField({initial}:{initial:string}){
  const [value,setValue]=useState(initial);
  return <div className="grid min-w-0 content-start gap-1 text-sm font-medium">
    <span>Primary language</span>
    <SelectMenu fullWidth label="Primary language" name="primary_language" value={value}
      options={[{value:"",label:"Prefer not to say"},...profileLanguages.map(([code,label])=>({value:code,label}))]}
      onChange={setValue}/>
  </div>;
}
