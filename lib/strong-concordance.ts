import type {WordReference} from "./word-references";
import type {ConcordanceLanguage,ConcordanceMatchReason} from "./strong-concordance-search";
export type ConcordanceForm={lemma:string|null;root:string|null;gloss:string|null};
export type StrongConcordancePage={id:string;language:"he"|"grc";indexed:boolean;forms:ConcordanceForm[];matches:WordReference[];next:number|null;dictionary?:ConcordanceDictionaryEntry[]};

export type ConcordanceDictionaryEntry={id:string;language:ConcordanceLanguage;lemma:string;transliteration:string|null;gloss:string|null;definition:string|null};
export type ConcordanceLexicalResult=Omit<ConcordanceDictionaryEntry,"definition">&{reason:ConcordanceMatchReason};
export type ConcordanceLexicalResponse={query:string;matches:ConcordanceLexicalResult[]};
