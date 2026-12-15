import { deepEqual, equal } from "node:assert/strict";
import { commentaryDocument } from "../lib/commentary-document";

const doc = commentaryDocument("**Bold**, *italic*, __underline__ plus {{fn:2}}\n- First\n- Second");
equal(doc.type, "doc");
deepEqual(doc.content?.map((node) => node.type), ["paragraph", "bulletList"]);
deepEqual(doc.content?.[0].content?.filter((node) => node.marks).map((node) => node.marks?.[0].type), ["bold", "italic", "underline"]);
equal(doc.content?.[0].content?.at(-1)?.text, " plus {{fn:2}}");
equal(doc.content?.[1].content?.length, 2);
equal(commentaryDocument("<script>").content?.[0].content?.[0].text, "<script>");
console.log("Commentary document formatting and marker checks passed.");
