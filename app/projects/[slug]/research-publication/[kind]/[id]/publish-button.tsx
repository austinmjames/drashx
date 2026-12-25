"use client";
import { ButtonProgress } from "@/app/components/button-progress";
import { actionButtonClass } from "@/app/components/action-button";
import {useFormStatus} from "react-dom";
export function ResearchPublishButton({mode,label}:{mode:"publish"|"withdraw";label:string}){
 const {pending}=useFormStatus();
 return <button type="submit" name="mode" value={mode} disabled={pending} aria-busy={pending} className={`${actionButtonClass(mode==="publish"?"primary":"tonal")} w-fit`}><ButtonProgress pending={pending}>{label}</ButtonProgress></button>;
}
