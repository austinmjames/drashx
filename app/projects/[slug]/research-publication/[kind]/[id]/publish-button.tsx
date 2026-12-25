"use client";
import { ButtonProgress } from "@/app/components/button-progress";
import {useFormStatus} from "react-dom";
export function ResearchPublishButton({mode,label}:{mode:"publish"|"withdraw";label:string}){
 const {pending}=useFormStatus();
 return <button type="submit" name="mode" value={mode} disabled={pending} aria-busy={pending} className={`min-h-11 w-fit rounded-full px-5 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-focus-ring disabled:opacity-60 ${mode==="publish"?"bg-md-primary text-md-on-primary":"bg-md-secondary-container text-md-on-secondary-container"}`}><ButtonProgress pending={pending}>{label}</ButtonProgress></button>;
}
