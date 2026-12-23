import {Skeleton} from "@/app/components/skeleton";
export default function Loading(){return <main aria-busy="true" className="mx-auto grid w-full max-w-4xl gap-3 p-4"><Skeleton className="h-10 w-48"/><Skeleton className="h-12 w-full"/>{[1,2,3,4].map(i=><Skeleton key={i} className="h-20 w-full"/>)}</main>;}
