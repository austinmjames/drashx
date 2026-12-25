// Compares a chapter's translation with the project's glossary and style guide (#183, #184, #188).
// Advice only: it lists verses to look at and never changes or suggests text.
import { consistencyKey } from "./translation-consistency";

export type TermRule = { term: string; rendering: string; language: string; exact?: boolean };
export type TermVerse = { ref: string; language: string; original: string; lemmas: readonly string[]; translation: string };
export type TermFinding = { term: string; language: string; renderings: string[]; refs: string[] };

const spaced = (text: string) => ` ${text} `;
// Long verses exceed the helper's single-term limit, so fold them a word at a time.
const fold = (text: string) => text.split(/\s+/u).map(word => consistencyKey(word)).filter(Boolean).join(" ");
const has = (text: string, key: string) => spaced(text).includes(spaced(key));

/** Alternatives are separated by semicolons. Any one of them is accepted. */
export const acceptedRenderings = (text: string) => text.split(";").map(part => part.trim()).filter(Boolean);

export function checkTerms(rules: readonly TermRule[], verses: readonly TermVerse[]): TermFinding[] {
  const groups = new Map<string, { term: string; key: string; language: string; accepted: { text: string; exact: boolean }[] }>();
  for (const rule of rules) {
    const key = fold(rule.term);
    if (!key) continue;
    const id = `${rule.language}|${key}`, group = groups.get(id) ?? { term: rule.term, key, language: rule.language, accepted: [] };
    group.accepted.push(...acceptedRenderings(rule.rendering).map(text => ({ text, exact: rule.exact === true })));
    groups.set(id, group);
  }
  const prepared = verses.map(verse => ({ verse, original: fold(verse.original), lemmas: new Set(verse.lemmas.map(fold)), translation: fold(verse.translation) }));
  return [...groups.values()].flatMap(group => {
    const refs = prepared.filter(({ verse, original, lemmas, translation }) =>
      verse.translation.trim() && (group.language === "und" || verse.language === group.language) && (lemmas.has(group.key) || has(original, group.key)) &&
      // A plural or possessive ending still counts: "sign" accepts "signs".
      !group.accepted.some(({ text, exact }) => exact ? verse.translation.normalize("NFC").includes(text.normalize("NFC")) : fold(text) !== "" && spaced(translation).includes(` ${fold(text)}`)),
    ).map(({ verse }) => verse.ref);
    return refs.length ? [{ term: group.term, language: group.language, renderings: [...new Set(group.accepted.map(item => item.text))], refs }] : [];
  });
}
