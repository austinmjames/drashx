import { Fragment, type ReactNode } from "react";
import type { IntroNode } from "@/lib/chapter-intro-document";
import { nodeDirection } from "@/lib/prose-direction";

export function ArticleProse({ node }: { node:IntroNode }) {
  const children=node.content?.map((item,index)=><ArticleProse key={index} node={item}/>);
  switch(node.type) {
    case "text":return (node.marks??[]).reduce<ReactNode>((n,m)=>m.type==="bold"?<strong>{n}</strong>:
      m.type==="italic"?<em>{n}</em>:m.type==="underline"?<u>{n}</u>:n,node.text??"");
    case "hardBreak":return <br/>;
    case "footnoteReference":return node.attrs?.number ? <sup className="px-0.5 font-medium">{`{${node.attrs.number}}`}</sup> : null;
    case "paragraph":return <p dir={nodeDirection(node)}>{children}</p>;
    case "heading":return node.attrs?.level===3?<h3 dir={nodeDirection(node)} className="text-xl font-semibold">{children}</h3>:<h2 dir={nodeDirection(node)} className="text-2xl font-semibold">{children}</h2>;
    case "bulletList":return <ul dir={nodeDirection(node)} className="list-disc ps-7">{children}</ul>;
    case "orderedList":return <ol dir={nodeDirection(node)} className="ps-7" style={{listStyleType:node.attrs?.listStyle==="lower-alpha"||node.attrs?.listStyle==="upper-alpha"?node.attrs.listStyle:"decimal"}} start={node.attrs?.start}>{children}</ol>;
    case "listItem":return <li>{children}</li>;
    default:return <Fragment>{children}</Fragment>;
  }
}
