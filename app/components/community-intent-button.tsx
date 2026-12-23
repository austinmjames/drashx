import {beginCommunityIntent} from "@/app/actions/community-intent";
import type {ReactNode} from "react";
export function CommunityIntentButton({publicId,action,post,parent,children,className,label}:{publicId:string;action:"follow"|"like"|"comment"|"reply";post?:string;parent?:string;children:ReactNode;className:string;label?:string}){
 return <form action={beginCommunityIntent}><input type="hidden" name="project" value={publicId}/><input type="hidden" name="intent" value={action}/>{post&&<input type="hidden" name="post" value={post}/>}
 {parent&&<input type="hidden" name="parent" value={parent}/>}<button type="submit" className={className} aria-label={label}>{children}</button></form>;
}
