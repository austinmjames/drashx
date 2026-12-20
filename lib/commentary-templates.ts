import type { CommentaryNode } from "./commentary-document";

export const commentaryTemplates = [
  { id:"passage-study", title:"Passage study", summary:"Move from what the passage says to what it means.", sections:["Observation","Context","Interpretation","Application"] },
  { id:"word-study", title:"Word study", summary:"Record a term, compare its usage, and explain why it matters here.", sections:["Word or phrase","Usage in context","Other passages","Translation note"] },
  { id:"source-comparison", title:"Source comparison", summary:"Compare two readings before stating your own conclusion.", sections:["Question","First source","Second source","Conclusion"] },
] as const;

export function commentaryTemplateBlocks(id: string): CommentaryNode[] | null {
  const template = commentaryTemplates.find(item => item.id === id);
  if (!template) return null;
  return template.sections.flatMap(text => [
    {type:"paragraph",content:[{type:"text",text,marks:[{type:"bold"}]}]},
    {type:"paragraph"},
  ]);
}
