import { Fragment, type ReactNode } from "react";
import { introDocumentText, type IntroNode } from "@/lib/chapter-intro-document";
import Link from "next/link";
import { parseArticleReference, projectArticleReferenceHref } from "@/lib/article-reference";
import { nodeDirection, nodeTableDirection } from "@/lib/prose-direction";

const articleCellClass="h-10 min-w-28 border border-border-control px-3 py-2 text-start align-top [&_p+p]:mt-2";

export const articleFootnoteId=(number:number)=>`article-footnote-${number}`;

/** `project` turns article references into links; without it they are plain words. `notes` links footnote numbers to `ArticleFootnotes`. */
export function ArticleProse({ node, project, notes = false }: { node:IntroNode; project?:string; notes?:boolean }) {
  const children=node.content?.map((item,index)=><ArticleProse key={index} node={item} project={project} notes={notes}/>);
  switch(node.type) {
    case "text":return (node.marks??[]).reduce<ReactNode>((n,m)=>m.type==="bold"?<strong>{n}</strong>:
      m.type==="italic"?<em>{n}</em>:m.type==="underline"?<u>{n}</u>:n,node.text??"");
    case "hardBreak":return <br/>;
    case "articleReference":{
      const reference=parseArticleReference(node.attrs);
      if(!reference)return null;
      return project?<Link href={projectArticleReferenceHref(project,reference.articleId)} prefetch={false} className="font-medium text-md-primary underline decoration-1 underline-offset-4 focus-visible:outline-2 focus-visible:outline-focus-ring">{reference.label}</Link>:reference.label;
    }
    case "footnoteReference":{
      const number=node.attrs?.number;
      if(!number)return null;
      return <sup className="px-0.5 font-medium">{notes?<a id={`${articleFootnoteId(number)}-text`} href={`#${articleFootnoteId(number)}`} aria-label={`Footnote ${number}`} className="scroll-mt-24 text-md-primary underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-focus-ring">{`{${number}}`}</a>:`{${number}}`}</sup>;
    }
    case "paragraph":return <p dir={nodeDirection(node)}>{children}</p>;
    case "heading":return node.attrs?.level===3?<h3 dir={nodeDirection(node)} className="text-xl font-semibold">{children}</h3>:<h2 dir={nodeDirection(node)} className="text-2xl font-semibold">{children}</h2>;
    case "bulletList":return <ul dir={nodeDirection(node)} className="list-disc ps-7">{children}</ul>;
    case "orderedList":return <ol dir={nodeDirection(node)} className="ps-7" style={{listStyleType:node.attrs?.listStyle==="lower-alpha"||node.attrs?.listStyle==="upper-alpha"?node.attrs.listStyle:"decimal"}} start={node.attrs?.start}>{children}</ol>;
    case "listItem":return <li>{children}</li>;
    case "table":{
      const headed=node.content?.[0]?.content?.[0]?.type==="tableHeader";
      return <div dir={nodeTableDirection(node)} role="group" aria-label="Table" tabIndex={0} className="dx-scroll my-3 w-full overflow-x-auto [contain:inline-size] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"><table className="w-full border-collapse">
        {headed&&<thead>{children?.[0]}</thead>}<tbody>{headed?children?.slice(1):children}</tbody></table></div>;
    }
    case "tableRow":return <tr>{children}</tr>;
    // An empty heading names nothing, so it is read as a plain cell.
    case "tableHeader":return !introDocumentText(node).trim()?<td className={`${articleCellClass} bg-surface-elevated`}>{children}</td>:<th scope="col" className={`${articleCellClass} bg-surface-elevated font-semibold`}>{children}</th>;
    case "tableCell":return <td className={articleCellClass}>{children}</td>;
    default:return <Fragment>{children}</Fragment>;
  }
}
