export function ProfileVisibilitySwitch({name,label,checked,grouped=false}:{name:string;label:string;checked:boolean;grouped?:boolean}){
 return <label className={`flex min-h-11 min-w-0 items-center justify-between gap-3 text-sm ${grouped?"rounded-xl px-2 py-1 hover:bg-md-surface-high":"font-medium"}`}>
  <span className="min-w-0">{label}</span>
  <span className="relative inline-flex h-6 w-10 shrink-0 items-center">
   <input name={name} type="checkbox" role="switch" defaultChecked={checked} className="peer absolute inset-0 z-10 m-0 size-full cursor-pointer opacity-0"/>
   <span aria-hidden="true" className="absolute inset-0 rounded-full border border-border-control bg-md-surface-high peer-checked:border-md-primary peer-checked:bg-md-primary peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-focus-ring"/>
   <span aria-hidden="true" className="pointer-events-none absolute start-1 size-4 rounded-full bg-fg-secondary transition-transform peer-checked:translate-x-4 peer-checked:bg-md-on-primary rtl:peer-checked:-translate-x-4 motion-reduce:transition-none"/>
  </span>
 </label>;
}
