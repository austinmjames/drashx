// The real commentary card beside every card that must match it. Synthetic text; not part of the app.
import { createRoot } from "react-dom/client";
import { MessageCircle, ChevronDown } from "lucide-react";
import { AudienceProof } from "../../app/for/audience-proof";
import { commentaryAuthorClass } from "../../app/components/commentary-card-frame";
import { PreviewWork } from "../../app/components/preview-work";
import { ProfileAvatar } from "../../app/components/profile-avatar";
import { CommentaryBody } from "../../app/projects/[slug]/commentary/[book]/[chapter]/commentary-body";
import { CommentaryCard } from "../../app/projects/[slug]/commentary/[book]/[chapter]/commentary-card";
import { CommentaryOrder } from "../../app/projects/[slug]/commentary/[book]/[chapter]/commentary-order";

const text = "This synthetic note is long enough to fold after eight lines on a phone, so the View more control appears. ".repeat(8).trim();
const card = (id: number) => ({ id, content: <CommentaryCard id={`c${id}`} orderId={id} avatar={<div className={commentaryAuthorClass}><ProfileAvatar style={null} /><span>Synthetic author</span></div>} heading={<h3 className="font-semibold">A Deeper Look</h3>} publication={{href:"#",load:async()=>({ok:true,label:"Publish"})}}
  body={<CommentaryBody excerpt={text}><p>{text}</p></CommentaryBody>}
  replies={<details className="border-t border-border-subtle pt-0.5"><summary className="flex min-h-11 list-none items-center gap-1.5 px-2 text-sm text-fg-secondary-elevated"><MessageCircle className="size-4" />Reply<ChevronDown className="ms-auto size-4" /></summary></details>} /> });
const order = { items: [card(1), card(2)], verse: 1, canEdit: true, canAdd: false } as unknown as React.ComponentProps<typeof CommentaryOrder>;
createRoot(document.getElementById("root")!).render(<main className="mx-auto grid w-full min-w-0 max-w-3xl grid-cols-[minmax(0,1fr)] gap-6 px-3 py-4">
  <CommentaryOrder {...order} />
  <AudienceProof audience="authors" reference="Genesis 1:3" href="#" hebrew edition="JPS 1917" original="וַיֹּ֥אמֶר אֱלֹהִ֖ים יְהִ֣י א֑וֹר" english="And God said: ‘Let there be light.’" />
  <PreviewWork works={["a", "b"].map(id => ({ id, kind: "commentary", title: "A Deeper Look", reference: "Mark 1:12", byline: "Synthetic author", publishedAt: "2026-12-20", opening: text, long: true }))} />
</main>);
