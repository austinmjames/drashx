import { BookOpen, Feather, Flame, Leaf, ScrollText, Shield, Sparkles, Star, UserRound } from "lucide-react";
import { parseAvatarSelection, isCustomAvatar, type AvatarSelection } from "@/lib/avatar-selection";
import { GeminiAvatarArt } from "./gemini-avatar-art";

const icons={user:UserRound,book:BookOpen,scroll:ScrollText,leaf:Leaf,star:Star,flame:Flame,sparkles:Sparkles,feather:Feather,shield:Shield};
export function ProfileAvatar({style,className="size-8",fallback}:{style:AvatarSelection|null|undefined;className?:string;fallback?:string}){
 const avatar=parseAvatarSelection(style);
 if(isCustomAvatar(avatar))return <GeminiAvatarArt recipe={avatar} className={className}/>;
 if(!avatar)return <span aria-hidden="true" className={`inline-flex shrink-0 items-center justify-center rounded-full bg-md-secondary-container font-semibold text-md-on-secondary-container ${className}`}>{fallback||<UserRound className="size-1/2"/>}</span>;
 const Icon=avatar.icon==="letter"?null:icons[avatar.icon];
 return <span aria-hidden="true" data-avatar-background={avatar.background} data-avatar-foreground={avatar.foreground} className={`dx-profile-avatar inline-flex shrink-0 items-center justify-center rounded-full font-semibold ${className}`}>
  {Icon?<Icon className="size-1/2"/>:<span dir="auto" className="leading-none">{avatar.letter}</span>}
 </span>;
}
