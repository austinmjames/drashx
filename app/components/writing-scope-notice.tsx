/** Distinguish membership visibility, manuscript export, and deliberate online sharing.
 * Neither a discussion reply nor an article discussion note is an author-only notebook. */
export const writingScopeCopy={
 manuscript:"Visible to project members. May appear in selected book exports. Saving does not publish it online.",
 discussion:"Visible to project members. Never included in book exports or public shares.",
 suggestion:"The author can accept or decline it. Your reason is visible to project members.",
 translationSuggestion:"Someone who can edit the translation accepts or declines it. Only they see your reason.",
 articleSuggestion:"A project editor can accept or decline it. Your reason is visible to project members.",
 export:"Selected commentary and articles can appear in the book. Project discussion notes and replies are excluded from PDF, Word and EPUB.",
} as const;

export function WritingScopeNotice({kind,id,className=""}:{kind:keyof typeof writingScopeCopy;id?:string;className?:string}){
 return <p id={id} data-writing-scope={kind} className={`min-w-0 text-xs leading-5 text-fg-secondary wrap-anywhere ${className}`}>{writingScopeCopy[kind]}</p>;
}
