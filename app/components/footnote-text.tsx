import { Fragment } from "react";
import { footnoteRuns } from "@/lib/footnote-format";

export function FootnoteText({body}:{body:string}) {
  return <>{footnoteRuns(body).map((run,index)=>run.italic
    ? <em key={index}>{run.text}</em> : <Fragment key={index}>{run.text}</Fragment>)}</>;
}
