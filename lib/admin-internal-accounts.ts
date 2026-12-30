import {usernameShape} from "./username-status";
export type InternalAccounts={handles:string[];withoutHandle:number};
export function decodeInternalAccounts(raw:unknown):InternalAccounts|null{
 if(!raw||typeof raw!=="object"||Array.isArray(raw))return null;
 const {handles,withoutHandle}=raw as Record<string,unknown>;
 if(!Array.isArray(handles)||handles.some(h=>typeof h!=="string"||!usernameShape.test(h))||new Set(handles).size!==handles.length||
 typeof withoutHandle!=="number"||!Number.isSafeInteger(withoutHandle)||withoutHandle<0)return null;
 return {handles,withoutHandle};
}
