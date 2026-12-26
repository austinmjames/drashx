import { pageFrame } from "@/app/components/page-frame";
import {Skeleton} from "@/app/components/skeleton";
export default function Loading(){return <main aria-busy="true" className={pageFrame()}><Skeleton className="h-10 w-48"/><Skeleton className="h-12 w-full"/>{[1,2,3,4].map(i=><Skeleton key={i} className="h-20 w-full"/>)}</main>;}
