import { previewLiteralMatches, MAX_QUERY_LENGTH } from './literal-match-preview';

export type ReplaceOptions = { matchCase: boolean; wholeWord: boolean; preserveCase: boolean };
export const DEFAULT_REPLACE_OPTIONS: ReplaceOptions = { matchCase: false, wholeWord: true, preserveCase: true };
export type ReplaceMatch = { start: number; end: number; before: string; after: string };
const words = /[\p{L}\p{M}\p{N}\p{Pc}]/u;
const protectedPattern = /\{\{[^{}]*\}\}|(?:https?:\/\/|mailto:|www\.)[^\s<>]+|\[[^\]]*\]\([^)]*\)/giu;
const boundaries = new Intl.Segmenter('und', { granularity: 'grapheme' });
// A case-insensitive search uses escaped literals and Unicode simple folding,
// never interprets user-supplied regular-expression syntax or normalizes text.
function insensitiveRanges(text: string, query: string) {
  const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const candidates = [...text.matchAll(new RegExp(escaped, 'giu'))];
  if (!candidates.length) return [];
  const points = new Set<number>([text.length]);
  for (const part of boundaries.segment(text)) points.add(part.index);
  return candidates.filter(m => points.has(m.index) && points.has(m.index+m[0].length)).map(m=>({start:m.index,end:m.index+m[0].length}));
}
function capitalization(before:string, replacement:string) {
  const lower=before.toLowerCase(), upper=before.toUpperCase();
  if (lower===upper) return replacement;
  if (before===lower) return replacement.toLowerCase();
  if (before===upper) return replacement.toUpperCase();
  const first=[...before][0];
  if (first===first.toUpperCase() && before.slice(first.length)===lower.slice(first.length)) {
    const next=[...replacement][0];
    return next ? next.toUpperCase()+replacement.slice(next.length).toLowerCase() : '';
  }
  // Mixed-case words have no predictable casing. Use exact supplied spelling
  // and show it in the reviewed preview instead of guessing.
  return replacement;
}
export function findReplacements(text:string,query:string,replacement:string,options:ReplaceOptions):ReplaceMatch[] {
  if (!query || query.length>MAX_QUERY_LENGTH || /[\ud800-\udfff]/u.test(query+replacement) || replacement.length>500 || /[\r\n{}]/u.test(replacement)) return [];
  const exact=options.matchCase?previewLiteralMatches([{id:'text',text}],query,{maxMatches:10_000}):null;
  if(exact?.truncated)throw Error('Too many matches in one passage. Narrow the search.');
  const ranges=exact?exact.matches:insensitiveRanges(text,query);
  const protectedRanges=[...text.matchAll(protectedPattern)];
  return ranges.flatMap(({start,end})=>{
    if (protectedRanges.some(m=>start<m.index+m[0].length && end>m.index)) return [];
    if(options.wholeWord&&((start>0&&words.test([...text.slice(Math.max(0,start-2),start)].at(-1)??''))||(end<text.length&&words.test([...text.slice(end,end+2)][0]??''))))return [];
    const before=text.slice(start,end), after=options.preserveCase?capitalization(before,replacement):replacement;
    return before===after?[]:[{start,end,before,after}];
  });
}
export function applyReplacements(text:string,matches:readonly ReplaceMatch[]) {
  let result=text, end=text.length;
  for(const match of [...matches].sort((a,b)=>b.start-a.start)) {
    if(match.start<0||match.end>end||match.end<=match.start||text.slice(match.start,match.end)!==match.before)throw Error('Stale or overlapping matches');
    result=result.slice(0,match.start)+match.after+result.slice(match.end);end=match.start;
  }
  return result;
}
