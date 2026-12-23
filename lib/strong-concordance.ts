import type {WordReference} from "./word-references";
export type ConcordanceForm={lemma:string|null;root:string|null;gloss:string|null};
export type StrongConcordancePage={id:string;language:"he"|"grc";indexed:boolean;forms:ConcordanceForm[];matches:WordReference[];next:number|null};
