import type {WordReference} from "./word-references";
export type ConcordanceForm={lemma:string|null;root:string|null;gloss:string|null};
export type StrongConcordancePage={id:string;language:"he"|"grc";indexed:boolean;forms:ConcordanceForm[];matches:WordReference[];next:number|null};

export type StrongLexicalMatch={id:string;language:"he"|"grc";lemma:string;gloss:string;transliteration:string;details:string;matchedBy:"lemma"|"form"|"transliteration"|"definition"};
export type StrongLexicalSearchResult={query:string;matches:StrongLexicalMatch[];total:number};
