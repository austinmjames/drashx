import "server-only";
import hebrew from "@/data/strongs-search-he.json";
import greek from "@/data/strongs-search-grc.json";
import hebrewForms from "@/data/strongs-search-forms-he.json";
import greekForms from "@/data/strongs-search-forms-grc.json";
import {createStrongLexiconSearch} from "./strongs-lexical-ranking";
import type {StrongLexicalRecord,StrongLexicalForm} from "./strongs-search-normalization";

export const searchStrongLexicon=createStrongLexiconSearch(
 {he:hebrew as unknown as StrongLexicalRecord[],grc:greek as unknown as StrongLexicalRecord[]},
 {he:hebrewForms as unknown as StrongLexicalForm[],grc:greekForms as unknown as StrongLexicalForm[]},
);
