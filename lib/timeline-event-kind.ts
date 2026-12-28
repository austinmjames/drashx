import type {TimelineTag} from "./event-inventory";
/** Presentation-only event categories. Match explicit words in the reviewed
 * event title; do not infer a birth, death, historical certainty, or religious
 * role from someone's identity or from unrelated description words. Unknown
 * and ambiguous titles retain a neutral event marker. */
export type TimelineEventKind = "birth"|"death"|"revolt"|"conflict"|"destruction"|"ruler"|"prophet"|"law"|"writing"|"council"|"journey"|"building"|"political"|"trade"|"science"|"religious"|"crisis"|"culture"|"event";
export const timelineEventKindLabels:Record<TimelineEventKind,string>={
 birth:"Birth",death:"Death",revolt:"Revolt or uprising",conflict:"Battle or conflict",destruction:"Destruction",ruler:"Ruler or reign",prophet:"Prophet or prophecy",law:"Law or decree",writing:"Writing or publication",council:"Council or assembly",journey:"Journey or migration",building:"Building or restoration",political:"Political",trade:"Economic or trade",science:"Science or technology",religious:"Religious",crisis:"Disaster or crisis",culture:"Cultural or social",event:"Event",
};
export function timelineEventKind(title:string,tags:readonly TimelineTag[]=[]):TimelineEventKind{
 // When the source has a specific reviewed category, prefer it.
 if(tags.includes("birth"))return "birth";
 if(tags.includes("death"))return "death";
 if(tags.includes("law"))return "law";
 const s=title.normalize("NFKC").toLowerCase();
 const rules:readonly [TimelineEventKind,RegExp][]=[
   ["birth",/^birth of\b|\bis born\b/],
   ["death",/^death of\b|\b(?:dies|is killed|is executed|is martyred|is put to death)\b/],
   ["revolt",/\b(?:revolt|rebellion|uprising|revolution)\b/],
   ["destruction",/^destruction of\b|\b(?:is |are )?destroyed\b|^fall of jerusalem and the first temple$/],
   ["conflict",/^battle of\b|\bsiege of\b/],
   ["ruler",/^reign of\b|^accession of\b|^coronation of\b|\b(?:becomes|is made|is named|is crowned) (?:[a-z]+ ){0,4}(?:king|queen|ruler|emperor|empress|caliph)\b|\bnames (?:[a-z]+ ){1,4}(?:king|queen|ruler|emperor|empress|caliph)\b/],
   ["prophet",/^prophecy of\b|\b(?:prophet|prophesies|prophecy)\b/],
   ["law",/\b(?:law|laws|commandments|decree|edict|constitution)\b/],
   ["writing",/\b(?:is published|is written|is printed|publishes|translation completed|publication of)\b/],
   ["council",/^council of\b|\bcouncil (?:meets|opens|convenes)\b/],
   ["journey",/\b(?:migration|journey|exodus|emigration)\b/],
   ["building",/\b(?:is built|is rebuilt|is rededicated|is restored|temple built|temple rededicated)\b/],
 ];
 const named=rules.find(([,pattern])=>pattern.test(s))?.[0];if(named)return named;
 const tagged:readonly [TimelineTag,TimelineEventKind][]=[["military & conflict","conflict"],["political","political"],["economic & trade","trade"],["science & tech","science"],["disasters & crisis","crisis"],["religious","religious"],["theology","religious"],["cultural & social","culture"]];
 return tagged.find(([tag])=>tags.includes(tag))?.[1]??"event";
}
